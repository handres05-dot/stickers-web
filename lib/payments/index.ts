import { PasarelaSimulada } from "./simulacion";
import { PasarelaStripe, configStripe } from "./stripe";
import type { PasarelaDePago } from "./pasarela";

export * from "./pasarela";
export { avisoSimulado } from "./simulacion";

/**
 * Cobrar de mentira a propósito, con las claves de Stripe puestas.
 *
 * Sin esto, la única forma de volver a la simulación era vaciar las claves
 * del `.env` y volver a pegarlas después. Esa maniobra es justo la que
 * acaba con una tienda publicada que no puede cobrar, así que mejor un
 * interruptor con nombre que decirlo borrando secretos.
 *
 * **En producción se ignora.** No hay valor de esta variable que haga que
 * una tienda publicada dé por pagado un pedido que nadie ha pagado.
 */
export function simulacionForzada(): boolean {
  if (process.env.NODE_ENV === "production") return false;

  const valor = process.env.PAGO_SIMULADO?.trim().toLowerCase();
  return valor === "si" || valor === "sí" || valor === "1" || valor === "true";
}

/**
 * La pasarela que toca: Stripe si está configurada, y si no, la simulación
 * de desarrollo.
 *
 * **En producción no hay red de seguridad.** Si la tienda está publicada y
 * faltan las claves de Stripe, esto revienta a propósito en vez de caer en
 * la simulación: una tienda que se cree los pagos sin cobrarlos regala el
 * trabajo, y es la clase de fallo que no se nota hasta fin de mes.
 */
export function pasarela(): PasarelaDePago {
  if (simulacionForzada()) return new PasarelaSimulada();

  const config = configStripe();
  if (config) return new PasarelaStripe(config);

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Faltan STRIPE_CLAVE_SECRETA y STRIPE_SECRETO_WEBHOOK: no se puede cobrar",
    );
  }

  return new PasarelaSimulada();
}

/** Para decirle al dueño, sin rodeos, que todavía no está cobrando. */
export function cobroConfigurado(): boolean {
  if (simulacionForzada()) return false;
  return configStripe() !== null;
}

/**
 * Si la tienda está en modo de pruebas.
 *
 * Es el candado de todo lo que completa pedidos sin cobrarlos. Exige las
 * dos cosas a la vez —no estar en producción **y** no estar cobrando de
 * verdad—, porque cualquiera de las dos por separado se puede dar en una
 * tienda de verdad.
 */
export function modoDePruebas(): boolean {
  return process.env.NODE_ENV !== "production" && !cobroConfigurado();
}

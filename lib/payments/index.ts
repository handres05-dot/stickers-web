import { PasarelaSimulada } from "./simulacion";
import { PasarelaStripe, configStripe, esClaveDePruebas } from "./stripe";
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
 * Si la tienda está cobrando dinero de verdad.
 *
 * No basta con que Stripe esté puesto: hasta ahora lo está con las claves
 * del sandbox, y con esas se cobra de mentira. Lo que separa una cosa de la
 * otra es el prefijo de la clave, así que es lo que se mira.
 *
 * Esto es lo que decide si el panel esconde los carritos sin pagar: el día
 * que se cambien las claves por las de verdad, el panel se ajusta solo, sin
 * tocar nada más (`ocultarSinPagar`, 30-11-2026).
 */
export function cobroEnModoReal(): boolean {
  if (simulacionForzada()) return false;

  const config = configStripe();
  if (!config) return false;

  return !esClaveDePruebas(config.claveSecreta);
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

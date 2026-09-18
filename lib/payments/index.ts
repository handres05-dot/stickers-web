import { PasarelaSimulada } from "./simulacion";
import { PasarelaStripe, configStripe } from "./stripe";
import type { PasarelaDePago } from "./pasarela";

export * from "./pasarela";
export { avisoSimulado } from "./simulacion";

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
  return configStripe() !== null;
}

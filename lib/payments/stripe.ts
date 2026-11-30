import Stripe from "stripe";
import type {
  CobroIniciado,
  PagoConfirmado,
  PasarelaDePago,
  PeticionDeCobro,
  PeticionDeReembolso,
  ReembolsoHecho,
} from "./pasarela";

/**
 * Cobro con Stripe (ADR-005).
 *
 * El cliente escribe su tarjeta en la página de Stripe, no en la nuestra:
 * aquí solo se abre la sesión y se manda al cliente allí. Ningún dato de
 * tarjeta toca este servidor ni aparece en ningún registro (principio V).
 *
 * El pedido pasa a pagado **solo** cuando llega un aviso firmado de Stripe
 * y la firma cuadra. La vuelta del navegador no vale: cualquiera puede
 * escribir esa dirección a mano.
 */

export type ConfigStripe = { claveSecreta: string; secretoWebhook: string };

export function configStripe(): ConfigStripe | null {
  const claveSecreta = process.env.STRIPE_CLAVE_SECRETA?.trim();
  const secretoWebhook = process.env.STRIPE_SECRETO_WEBHOOK?.trim();

  if (!claveSecreta || !secretoWebhook) return null;
  return { claveSecreta, secretoWebhook };
}

/**
 * Si estas claves son de la cuenta de pruebas de Stripe.
 *
 * Stripe lo dice en el propio prefijo: `sk_test_` (o `rk_test_` si es una
 * clave restringida) es la cuenta de pruebas, donde se cobra de mentira y
 * no se mueve un euro. El dinero de verdad solo entra con `sk_live_`.
 *
 * Una clave que no se reconoce se da por real a proposito: equivocarse
 * hacia "esto cobra de verdad" es inofensivo, y al contrario no.
 */
export function esClaveDePruebas(claveSecreta: string): boolean {
  return /^[a-z]+_test_/.test(claveSecreta.trim());
}

export class PasarelaStripe implements PasarelaDePago {
  readonly nombre = "Stripe";
  readonly esReal = true;

  private readonly stripe: Stripe;
  private readonly secretoWebhook: string;

  constructor(config: ConfigStripe) {
    this.stripe = new Stripe(config.claveSecreta);
    this.secretoWebhook = config.secretoWebhook;
  }

  async iniciar(peticion: PeticionDeCobro): Promise<CobroIniciado> {
    const sesion = await this.stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: peticion.email,
        line_items: peticion.conceptos.map((concepto) => ({
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: concepto.importeCents,
            product_data: { name: concepto.descripcion },
          },
        })),
        // El código viaja con el pago y vuelve en el aviso: es lo que
        // permite saber qué pedido se ha cobrado.
        client_reference_id: peticion.codigo,
        metadata: { codigo: peticion.codigo },
        success_url: peticion.urlVuelta,
        cancel_url: peticion.urlCancelacion,
      },
      {
        // Principio VI: si esta llamada se repite por un reintento de red,
        // Stripe devuelve la misma sesión en vez de cobrar dos veces.
        idempotencyKey: `pedido-${peticion.codigo}`,
      },
    );

    if (!sesion.url) throw new Error("Stripe no devolvió una URL de pago");

    return { referencia: sesion.id, url: sesion.url };
  }

  async verificarAviso(cuerpo: string, firma: string | null): Promise<PagoConfirmado | null> {
    if (!firma) throw new Error("Aviso de pago sin firma");

    // Si la firma no cuadra, esto lanza. Es justo lo que tiene que pasar:
    // un aviso sin firma válida no es de Stripe.
    const evento = this.stripe.webhooks.constructEvent(cuerpo, firma, this.secretoWebhook);

    if (evento.type !== "checkout.session.completed") return null;

    const sesion = evento.data.object as Stripe.Checkout.Session;
    if (sesion.payment_status !== "paid") return null;

    const codigo = sesion.metadata?.codigo ?? sesion.client_reference_id;
    if (!codigo) throw new Error("Aviso de pago sin código de pedido");

    return {
      referencia: sesion.id,
      codigo,
      importeCents: sesion.amount_total ?? 0,
    };
  }

  async reembolsar(peticion: PeticionDeReembolso): Promise<ReembolsoHecho> {
    // Lo que se guarda al cobrar es la sesión de Checkout; el reembolso se
    // hace sobre su pago, que hay que ir a buscar.
    const sesion = await this.stripe.checkout.sessions.retrieve(peticion.referenciaPago);
    const pago = typeof sesion.payment_intent === "string" ? sesion.payment_intent : sesion.payment_intent?.id;
    if (!pago) throw new Error("Stripe no tiene ningún pago para esta sesión");

    const reembolso = await this.stripe.refunds.create(
      { payment_intent: pago, amount: peticion.importeCents },
      { idempotencyKey: peticion.idempotencia },
    );
    if (reembolso.status === "failed" || reembolso.status === "canceled") {
      throw new Error(`Stripe ha rechazado la devolución (${reembolso.status})`);
    }
    return { referencia: reembolso.id };
  }
}

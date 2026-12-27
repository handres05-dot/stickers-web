import { createHash } from "node:crypto";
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

/**
 * La versión de la API de Stripe con la que está escrito esto.
 *
 * Es la que trae hoy el paquete `stripe` (22.6). Se escribe aquí para que
 * actualizarlo no cambie el comportamiento del cobro por su cuenta: subir
 * de versión pasa a ser una decisión, con sus pruebas, y no un efecto
 * secundario de un `npm update`.
 */
const VERSION_API = "2026-08-26.dahlia" as const;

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

/**
 * La clave que hace que un reintento de red no abra dos sesiones de pago.
 *
 * Lleva el código del pedido y un resumen de lo que se pide (importe y
 * conceptos): dos intentos idénticos comparten clave y Stripe devuelve la
 * misma sesión, y un intento con otro importe estrena clave en vez de
 * chocar con la anterior.
 */
function claveDeIntento(peticion: PeticionDeCobro): string {
  const huella = createHash("sha256")
    .update(
      JSON.stringify([
        peticion.importeCents,
        peticion.conceptos.map((c) => [c.descripcion, c.importeCents]),
      ]),
    )
    .digest("hex")
    .slice(0, 16);

  return `pedido-${peticion.codigo}-${huella}`;
}

export class PasarelaStripe implements PasarelaDePago {
  readonly nombre = "Stripe";
  readonly esReal = true;

  private readonly stripe: Stripe;
  private readonly secretoWebhook: string;

  constructor(config: ConfigStripe) {
    // La versión de la API va escrita a mano: si se deja al azar de la que
    // traiga el paquete, una actualización de rutina puede cambiar el
    // comportamiento del cobro sin que nadie haya tocado los pagos.
    this.stripe = new Stripe(config.claveSecreta, { apiVersion: VERSION_API });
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
        //
        // La clave lleva dentro lo que se está pidiendo, no solo el código
        // del pedido: Stripe rechaza una clave repetida con parámetros
        // distintos, así que una clave fija dejaba al cliente sin poder
        // pagar en cuanto editaba el pedido.
        idempotencyKey: claveDeIntento(peticion),
      },
    );

    if (!sesion.url) throw new Error("Stripe no devolvió una URL de pago");

    return { referencia: sesion.id, url: sesion.url };
  }

  /** Cierra una sesión de pago que quedó abierta y nadie llegó a pagar. */
  async cancelar(referencia: string): Promise<void> {
    await this.stripe.checkout.sessions.expire(referencia);
  }

  async verificarAviso(cuerpo: string, firma: string | null): Promise<PagoConfirmado | null> {
    if (!firma) throw new Error("Aviso de pago sin firma");

    // Si la firma no cuadra, esto lanza. Es justo lo que tiene que pasar:
    // un aviso sin firma válida no es de Stripe.
    const evento = this.stripe.webhooks.constructEvent(cuerpo, firma, this.secretoWebhook);

    // También el pago diferido: con tarjeta el cobro se confirma en el
    // acto, pero métodos como SEPA o Bizum se activan desde el panel de
    // Stripe, sin tocar este código, y avisan después con otro evento. Sin
    // escucharlo, esos pedidos se quedarían pagados y sin confirmar.
    if (
      evento.type !== "checkout.session.completed" &&
      evento.type !== "checkout.session.async_payment_succeeded"
    ) {
      return null;
    }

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

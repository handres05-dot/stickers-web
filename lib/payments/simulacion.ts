import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type {
  CobroIniciado,
  PagoConfirmado,
  PasarelaDePago,
  PeticionDeCobro,
  PeticionDeReembolso,
  ReembolsoHecho,
} from "./pasarela";

/**
 * Cobro de mentira, para poder probar el paso 4 sin cuenta de Stripe.
 *
 * **Solo existe en desarrollo.** `lib/payments/index.ts` se niega a usarla
 * si la tienda corre en producción: una tienda publicada que se cree los
 * pagos sin cobrarlos regala el trabajo.
 *
 * Aun siendo de mentira, imita lo que importa del flujo de verdad: el aviso
 * va firmado y se comprueba la firma, para que el camino que confirma un
 * pedido sea exactamente el mismo con Stripe y sin él.
 */

/**
 * El secreto con el que se firma el aviso simulado.
 *
 * Sale de la variable `PAGO_SIMULADO_SECRETO` cuando está puesta, y si no,
 * de un valor al azar que vive lo que viva el proceso. Con el valor al azar
 * la firma deja de cuadrar al reiniciar el servidor o si hay más de una
 * instancia, y el pedido de prueba se queda a medias; con la variable
 * puesta, la prueba aguanta los reinicios. En producción no se usa ninguno
 * de los dos: ahí la simulación no existe.
 */
const SECRETO = process.env.PAGO_SIMULADO_SECRETO?.trim() || randomBytes(32).toString("hex");

export class PasarelaSimulada implements PasarelaDePago {
  readonly nombre = "Simulación de desarrollo";
  readonly esReal = false;

  async iniciar(peticion: PeticionDeCobro): Promise<CobroIniciado> {
    const referencia = `sim_${randomBytes(8).toString("hex")}`;

    // No hay página de proveedor a la que ir: se vuelve directamente a la
    // pantalla de espera, que es la que dispara el aviso simulado.
    //
    // La dirección puede venir relativa (cuando la usa el atajo de
    // pruebas), así que se le pone una base cualquiera para poder
    // manipularla y se devuelve como vino.
    const relativa = !/^https?:\/\//i.test(peticion.urlVuelta);
    const url = new URL(peticion.urlVuelta, "http://localhost");
    url.searchParams.set("simulado", referencia);

    return {
      referencia,
      url: relativa ? `${url.pathname}${url.search}` : url.toString(),
    };
  }

  async verificarAviso(cuerpo: string, firma: string | null): Promise<PagoConfirmado | null> {
    if (!firma) throw new Error("Aviso de pago sin firma");

    const esperada = firmar(cuerpo);
    if (
      firma.length !== esperada.length ||
      !timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))
    ) {
      throw new Error("La firma del aviso no cuadra");
    }

    const datos = JSON.parse(cuerpo) as {
      referencia?: string;
      codigo?: string;
      importeCents?: number;
    };
    if (!datos.referencia || !datos.codigo) {
      throw new Error("Aviso de pago incompleto");
    }

    return {
      referencia: datos.referencia,
      codigo: datos.codigo,
      importeCents: datos.importeCents ?? 0,
    };
  }

  /** No mueve dinero: solo devuelve una referencia, igual que haría Stripe. */
  async reembolsar(peticion: PeticionDeReembolso): Promise<ReembolsoHecho> {
    if (peticion.importeCents <= 0) throw new Error("Importe de devolución no válido");
    return { referencia: `simre_${randomBytes(8).toString("hex")}` };
  }
}

/** Arma el aviso firmado que la simulación manda al webhook. */
export function avisoSimulado(datos: {
  referencia: string;
  codigo: string;
  importeCents: number;
}): { cuerpo: string; firma: string } {
  const cuerpo = JSON.stringify(datos);
  return { cuerpo, firma: firmar(cuerpo) };
}

function firmar(cuerpo: string): string {
  return createHmac("sha256", SECRETO).update(cuerpo).digest("hex");
}

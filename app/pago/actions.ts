"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { estadoDelPago, prepararPago, procesarAviso } from "@/lib/orders/pago";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { mensajeParaCliente } from "@/lib/errores";
import { enSuIdioma } from "@/lib/idioma/respuesta";
import { idiomaActual } from "@/lib/idioma/servidor";
import { guardarIdioma } from "@/lib/orders";
import { avisoSimulado, cobroConfigurado } from "@/lib/payments";
import { cabeOtra } from "@/lib/freno";

export type EstadoPago = { error: string } | null;

/**
 * Abre la sesión de pago y manda al cliente a pagar (HU-7).
 *
 * De aquí no sale ningún dato de tarjeta ni entra ninguno: lo único que se
 * hace es decirle al navegador a qué página del proveedor tiene que ir.
 */
export async function irAPagar(_previo: EstadoPago, formulario: FormData): Promise<EstadoPago> {
  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { error: await enSuIdioma("Tu pedido ya no está disponible en este navegador.") };
  }

  let destino: string;

  try {
    const origen = await origenDeLaPeticion();
    // Los correos del pedido salen en el idioma en que se compró.
    await guardarIdioma(sesion, await idiomaActual());
    const pago = await prepararPago(
      sesion,
      {
        condiciones: formulario.get("condiciones") === "on",
        sinDesistimiento: formulario.get("sinDesistimiento") === "on",
      },
      {
        urlVuelta: `${origen}/pago/vuelta?pedido={codigo}`,
        urlCancelacion: `${origen}/pago`,
      },
    );
    destino = pago.url;
  } catch (error) {
    console.error("[pago] no se pudo preparar el cobro:", error);
    return {
      error: await enSuIdioma(mensajeParaCliente(error, "No hemos podido abrir el pago. Inténtalo otra vez.")),
    };
  }

  redirect(destino);
}

/**
 * Cierra el círculo de la simulación de desarrollo.
 *
 * Arma el aviso firmado que mandaría el proveedor y lo mete por el mismo
 * sitio por el que entra el de verdad, para que el camino que se prueba en
 * local sea exactamente el que va a correr en producción. No hace nada si
 * hay un proveedor de pago configurado.
 */
export async function confirmarSimulado(
  referencia: string,
  codigo: string,
  importeCents: number,
): Promise<{ ok: boolean }> {
  if (cobroConfigurado() || process.env.NODE_ENV === "production") {
    return { ok: false };
  }

  const aviso = avisoSimulado({ referencia, codigo, importeCents });
  const resultado = await procesarAviso(aviso.cuerpo, aviso.firma);

  revalidatePath("/pago/vuelta");
  return { ok: resultado !== null };
}

/**
 * Si ya ha llegado la confirmación del proveedor.
 *
 * La pantalla de vuelta pregunta esto cada pocos segundos. No marca nada:
 * solo mira. Lo que cambia el estado es el aviso firmado (principio V).
 */
export async function consultarPago(
  codigo: string,
): Promise<{ pagado: boolean; cobradoCents: number | null } | null> {
  if (typeof codigo !== "string" || codigo.length > 20) return null;

  // Con freno: la pantalla de vuelta pregunta cada pocos segundos, pero
  // esta dirección es pública y adivinar códigos a ciegas no tiene por qué
  // salir gratis. 120 consultas por hora dan para una espera larguísima.
  if (!(await cabeConsultar())) return null;

  return estadoDelPago(codigo);
}

async function cabeConsultar(): Promise<boolean> {
  const cabeceras = await headers();
  const red =
    cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    cabeceras.get("x-real-ip")?.trim() ||
    "desconocida";

  return cabeOtra(`consulta-pago:${red}`, { veces: 120, ventanaMs: 60 * 60 * 1000 });
}

/** El origen desde el que se ha pedido la página, para las URL de vuelta. */
async function origenDeLaPeticion(): Promise<string> {
  const cabeceras = await headers();
  const host = cabeceras.get("host") ?? "localhost:3000";
  const protocolo = cabeceras.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  return `${protocolo}://${host}`;
}

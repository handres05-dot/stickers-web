"use server";

import { revalidatePath } from "next/cache";
import { haySesionAdmin } from "@/lib/admin/acceso";
import { guardarMetodoEnvio, type Respuesta } from "@/lib/admin/envio";
import { borrarPuntoDeRecogida, guardarPuntoDeRecogida } from "@/lib/admin/puntos";

/**
 * Las acciones de la ventana de Envío.
 *
 * Cáscara fina a propósito: aquí solo se comprueba la sesión y se avisa a las
 * páginas que tienen que refrescarse. La lógica y las validaciones viven en
 * `lib/admin/envio.ts` y `lib/admin/puntos.ts`, donde las pruebas pueden
 * alcanzarlas — la configuración de Vitest solo mira dentro de `lib/`.
 *
 * La sesión se comprueba en **cada** acción, no solo en la página: una Server
 * Action es una dirección pública a la que se puede llamar sin haber pasado
 * nunca por el panel.
 */

const SIN_SESION: Respuesta = {
  ok: false,
  error: "Se ha cerrado tu sesión. Vuelve a entrar.",
};

async function conSesion(operacion: () => Promise<Respuesta>): Promise<Respuesta> {
  if (!(await haySesionAdmin())) return SIN_SESION;

  try {
    const resultado = await operacion();
    if (resultado.ok) refrescar();
    return resultado;
  } catch (error) {
    console.error("[envio]", error);
    return { ok: false, error: "No se ha podido guardar. Vuelve a probar." };
  }
}

/**
 * Lo que hay que volver a pintar después de tocar una tarifa o un punto.
 *
 * El paso 3 del pedido enseña las formas de envío y los puntos de recogida:
 * si se quedaran en caché, el cliente seguiría viendo un locker ya retirado.
 */
function refrescar(): void {
  revalidatePath("/envio");
  revalidatePath("/admin/envio");
}

export async function accionGuardarEnvio(entrada: unknown): Promise<Respuesta> {
  return conSesion(() => guardarMetodoEnvio(entrada));
}

export async function accionGuardarPunto(entrada: unknown): Promise<Respuesta> {
  return conSesion(() => guardarPuntoDeRecogida(entrada));
}

export async function accionBorrarPunto(puntoId: string): Promise<Respuesta> {
  return conSesion(() => borrarPuntoDeRecogida(puntoId));
}

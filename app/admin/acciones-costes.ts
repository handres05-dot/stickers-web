"use server";

import { revalidatePath } from "next/cache";
import { haySesionAdmin } from "@/lib/admin/acceso";
import {
  archivarMaterial,
  borrarMaterial,
  guardarMaterial,
  guardarTaller,
  type Respuesta,
} from "@/lib/admin/costes";
import { guardarCantidad } from "@/lib/admin/cantidad";

/**
 * Las acciones de la ventana de Costes.
 *
 * Cáscara fina a propósito: aquí solo se comprueba la sesión y se avisa a las
 * páginas que tienen que refrescarse. La lógica y las validaciones viven en
 * `lib/admin/costes.ts`, donde las pruebas pueden alcanzarlas — la
 * configuración de Vitest solo mira dentro de `lib/`.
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
    console.error("[costes]", error);
    return { ok: false, error: "No se ha podido guardar. Vuelve a probar." };
  }
}

/**
 * Lo que hay que volver a pintar después de tocar un coste o un precio.
 *
 * El catálogo y el editor enseñan importes, así que si se quedaran en caché
 * el cliente seguiría viendo el precio viejo después de haberlo cambiado.
 */
function refrescar(): void {
  revalidatePath("/");
  revalidatePath("/acabados");
  revalidatePath("/editor");
  revalidatePath("/pedido");
  revalidatePath("/cantidad");
  revalidatePath("/admin/precios");
}

export async function accionGuardarMaterial(entrada: unknown): Promise<Respuesta> {
  return conSesion(() => guardarMaterial(entrada));
}

export async function accionGuardarTaller(entrada: unknown): Promise<Respuesta> {
  return conSesion(() => guardarTaller(entrada));
}

export async function accionArchivarMaterial(acabadoId: string): Promise<Respuesta> {
  return conSesion(() => archivarMaterial(acabadoId));
}

export async function accionBorrarMaterial(acabadoId: string): Promise<Respuesta> {
  return conSesion(() => borrarMaterial(acabadoId));
}

export async function accionGuardarCantidad(entrada: unknown): Promise<Respuesta> {
  return conSesion(() => guardarCantidad(entrada));
}

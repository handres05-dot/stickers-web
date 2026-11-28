"use server";

import { revalidatePath } from "next/cache";
import { eliminarPliego, guardarNota, LARGO_MAXIMO_NOTA } from "@/lib/orders";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { mensajeParaCliente } from "@/lib/errores";
import { enSuIdioma } from "@/lib/idioma/respuesta";

export type RespuestaQuitar = { ok: true } | { ok: false; error: string };

/** FR-013: quitar un pliego del pedido antes de pagar. */
export async function quitarPliego(pliegoId: string): Promise<RespuestaQuitar> {
  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { ok: false, error: await enSuIdioma("Tu pedido ya no está disponible en este navegador.") };
  }

  try {
    await eliminarPliego(sesion, pliegoId);
  } catch (error) {
    console.error("[pedido] no se pudo quitar el pliego:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(error, "No hemos podido quitar ese pliego. Prueba otra vez.")),
    };
  }

  revalidatePath("/pedido");
  return { ok: true };
}

export type RespuestaNota = { ok: true } | { ok: false; error: string };

/** FR-044: la aclaración que el cliente escribe para un pliego. */
export async function guardarNotaDelPliego(
  pliegoId: string,
  nota: string,
): Promise<RespuestaNota> {
  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { ok: false, error: await enSuIdioma("Tu pedido ya no está disponible en este navegador.") };
  }

  if (typeof nota !== "string" || nota.length > LARGO_MAXIMO_NOTA * 2) {
    return { ok: false, error: await enSuIdioma("Esa nota es demasiado larga.") };
  }

  try {
    await guardarNota(sesion, pliegoId, nota);
  } catch (error) {
    console.error("[pedido] no se pudo guardar la nota:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(error, "No hemos podido guardar tu nota. Prueba otra vez.")),
    };
  }

  revalidatePath("/pedido");
  return { ok: true };
}

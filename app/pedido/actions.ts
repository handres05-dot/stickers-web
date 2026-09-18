"use server";

import { revalidatePath } from "next/cache";
import { eliminarPliego } from "@/lib/orders";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { mensajeParaCliente } from "@/lib/errores";

export type RespuestaQuitar = { ok: true } | { ok: false; error: string };

/** FR-013: quitar un pliego del pedido antes de pagar. */
export async function quitarPliego(pliegoId: string): Promise<RespuestaQuitar> {
  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { ok: false, error: "Tu pedido ya no está disponible en este navegador." };
  }

  try {
    await eliminarPliego(sesion, pliegoId);
  } catch (error) {
    console.error("[pedido] no se pudo quitar el pliego:", error);
    return {
      ok: false,
      error: mensajeParaCliente(error, "No hemos podido quitar ese pliego. Prueba otra vez."),
    };
  }

  revalidatePath("/pedido");
  return { ok: true };
}

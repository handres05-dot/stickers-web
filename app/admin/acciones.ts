"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { entrarComoAdmin, haySesionAdmin, salirDelPanel } from "@/lib/admin/acceso";
import { cambiarEstado, esEstado } from "@/lib/admin/pedidos";

export type EstadoEntrada = { error: string } | null;

export async function entrar(
  _previo: EstadoEntrada,
  formulario: FormData,
): Promise<EstadoEntrada> {
  const clave = formulario.get("clave");
  if (typeof clave !== "string" || clave.length === 0) {
    return { error: "Escribe la contraseña." };
  }

  const resultado = await entrarComoAdmin(clave);
  if (!resultado.ok) return { error: resultado.error };

  redirect("/admin");
}

export async function salir(): Promise<void> {
  await salirDelPanel();
  redirect("/admin/entrar");
}

/**
 * Cambia el estado de un pedido (FR-026).
 *
 * Comprueba la sesión aquí mismo: una Server Action es una dirección
 * pública a la que se puede llamar sin pasar por la pantalla del panel, así
 * que no vale con que la página esté protegida.
 */
export async function marcarEstado(codigo: string, estado: string): Promise<void> {
  if (!(await haySesionAdmin())) throw new Error("Sin sesión de administrador");
  if (!esEstado(estado)) throw new Error(`Estado no válido: ${estado}`);

  await cambiarEstado(codigo, estado);

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${codigo}`);
}

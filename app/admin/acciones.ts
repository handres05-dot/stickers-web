"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  entrarComoAdmin,
  haySesionAdmin,
  panelSinClave,
  salirDelPanel,
} from "@/lib/admin/acceso";
import {
  borrarDefinitivamente,
  cambiarEstado,
  esEstado,
  moverAPapelera,
  restaurarDePapelera,
} from "@/lib/admin/pedidos";
import { devolverDinero } from "@/lib/admin/reembolsos";
import { limpiar } from "@/lib/limpieza";
import { formatearEuros, parsearEurosACents } from "@/lib/money";

export type EstadoEntrada = { error: string } | null;

export async function entrar(
  _previo: EstadoEntrada,
  formulario: FormData,
): Promise<EstadoEntrada> {
  /**
   * Antes que nada: si el panel ya no pide contraseña, adentro.
   *
   * La pantalla de entrada desaparece al cargarla, pero una que se quedó
   * abierta en un móvil sigue ahí, con su formulario, hasta que alguien la
   * recarga. Sin esto, ese botón manda a comprobar una contraseña que ya no
   * existe y responde «Contraseña incorrecta» pase lo que pase: la puerta
   * está quitada y la pantalla sigue diciendo que no pasas.
   */
  if (panelSinClave()) redirect("/admin");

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
export async function marcarEstado(
  codigo: string,
  estado: string,
  numeroSeguimiento?: string,
): Promise<void> {
  if (!(await haySesionAdmin())) throw new Error("Sin sesión de administrador");
  if (!esEstado(estado)) throw new Error(`Estado no válido: ${estado}`);
  if (numeroSeguimiento !== undefined && typeof numeroSeguimiento !== "string") {
    throw new Error("Número de seguimiento no válido");
  }

  await cambiarEstado(codigo, estado, { numeroSeguimiento });

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${codigo}`);
}

export type RespuestaPapelera = { ok: true } | { ok: false; error: string };

/**
 * Las tres operaciones de la papelera (FR-046).
 *
 * Cada una comprueba la sesión por su cuenta: son direcciones públicas a
 * las que se puede llamar sin pasar por la pantalla del panel.
 */
export async function mandarAPapelera(codigo: string): Promise<RespuestaPapelera> {
  return conSesion(async () => {
    await moverAPapelera(codigo);
    refrescarPanel(codigo);
  });
}

export async function sacarDePapelera(codigo: string): Promise<RespuestaPapelera> {
  return conSesion(async () => {
    await restaurarDePapelera(codigo);
    refrescarPanel(codigo);
  });
}

export async function destruirPedido(codigo: string): Promise<RespuestaPapelera> {
  return conSesion(async () => {
    await borrarDefinitivamente(codigo);
    refrescarPanel(codigo);
  });
}

async function conSesion(operacion: () => Promise<void>): Promise<RespuestaPapelera> {
  if (!(await haySesionAdmin())) {
    return { ok: false, error: "Se ha cerrado tu sesión. Vuelve a entrar." };
  }

  try {
    await operacion();
    return { ok: true };
  } catch (error) {
    console.error("[papelera]", error);
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se ha podido completar. Vuelve a probar.",
    };
  }
}

function refrescarPanel(codigo: string): void {
  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/papelera");
  revalidatePath(`/admin/pedidos/${codigo}`);
}

export type RespuestaDevolucion = { ok: true; mensaje: string } | { ok: false; error: string };

/**
 * Devuelve dinero al cliente y, si se pide, cancela el pedido. Igual que
 * las demás acciones, comprueba aquí la sesión: es una dirección pública.
 */
export async function devolverDineroDelPedido(
  codigo: string,
  datos: { importe: string; motivo: string; cancelar: boolean },
): Promise<RespuestaDevolucion> {
  if (!(await haySesionAdmin())) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar." };

  const importeCents = parsearEurosACents(datos.importe);
  if (importeCents === null) return { ok: false, error: "Escribe el importe en euros, por ejemplo 12,50." };

  const resultado = await devolverDinero(codigo, {
    importeCents,
    motivo: String(datos.motivo ?? ""),
    cancelar: datos.cancelar === true,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${codigo}`);

  if (!resultado.ok) return resultado;
  const que = resultado.cancelado ? "Pedido cancelado y devueltos" : "Devueltos";
  const correo =
    resultado.correo === "enviado"
      ? "El cliente tiene un correo avisándole."
      : resultado.correo === "fallo"
        ? "El correo al cliente no ha salido: avísale tú."
        : "Este pedido no tiene correo del cliente.";
  return { ok: true, mensaje: `${que} ${formatearEuros(resultado.importeCents)}. ${correo}` };
}

/** Limpieza a mano desde la papelera: la misma que la programada. */
export async function limpiarAhora(): Promise<RespuestaDevolucion> {
  if (!(await haySesionAdmin())) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar." };
  try {
    const r = await limpiar();
    revalidatePath("/admin/papelera");
    const imagenes =
      r.imagenesRevisadas === null
        ? "Cloudinary no está configurado, así que no se han revisado las imágenes."
        : `${r.imagenesBorradas} ${r.imagenesBorradas === 1 ? "imagen sin usar borrada" : "imágenes sin usar borradas"}.`;
    return {
      ok: true,
      mensaje: `${r.pedidosBorrados} ${r.pedidosBorrados === 1 ? "carrito abandonado borrado" : "carritos abandonados borrados"}. ${imagenes}`,
    };
  } catch (error) {
    console.error("[limpieza] ha fallado:", error);
    return { ok: false, error: "La limpieza ha fallado a medias. Vuelve a probar; lo que ya se borró no vuelve." };
  }
}

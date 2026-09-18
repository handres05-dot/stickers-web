"use server";

import { revalidatePath } from "next/cache";
import { guardarEnvio } from "@/lib/orders";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { mensajeParaCliente } from "@/lib/errores";
import { municipiosDeCodigoPostal, type Municipio } from "@/lib/shipping";

export type EstadoEnvio = { ok: true } | { ok: false; error: string } | null;

/**
 * Guarda la dirección y la forma de envío (HU-6, FR-016).
 *
 * Del formulario solo salen datos. El precio del envío lo calcula el
 * servidor con el método elegido y las hojas del pedido: aquí no se acepta
 * ningún importe (constitución, principio IV).
 */
export async function guardarDireccion(
  _previo: EstadoEnvio,
  formulario: FormData,
): Promise<EstadoEnvio> {
  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { ok: false, error: "Tu pedido ya no está disponible en este navegador." };
  }

  try {
    await guardarEnvio(sesion, {
      nombre: texto(formulario, "nombre"),
      email: texto(formulario, "email"),
      telefono: texto(formulario, "telefono"),
      calle: texto(formulario, "calle"),
      detalle: texto(formulario, "detalle"),
      codigoPostal: texto(formulario, "codigoPostal"),
      ciudad: texto(formulario, "ciudad"),
      metodoId: texto(formulario, "metodoId"),
    });
  } catch (error) {
    console.error("[envio] no se pudieron guardar los datos:", error);
    return {
      ok: false,
      error: mensajeParaCliente(
        error,
        "Revisa los datos: hay algo que no hemos podido guardar.",
      ),
    };
  }

  revalidatePath("/envio");
  revalidatePath("/pedido");
  return { ok: true };
}

function texto(formulario: FormData, campo: string): string {
  const valor = formulario.get(campo);
  return typeof valor === "string" ? valor : "";
}

/**
 * Los municipios de un código postal (FR-016c).
 *
 * Se consulta desde el formulario en cuanto el cliente termina de escribir
 * los cinco dígitos. La lista del INE son casi catorce mil filas y se queda
 * en el servidor: al navegador solo bajan los dos o tres que le tocan.
 */
export async function buscarMunicipios(codigoPostal: string): Promise<Municipio[]> {
  if (typeof codigoPostal !== "string") return [];
  return municipiosDeCodigoPostal(codigoPostal);
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { guardarEnvio } from "@/lib/orders";
import { completarSinPagar } from "@/lib/orders/pago";
import { modoDePruebas } from "@/lib/payments";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { mensajeParaCliente } from "@/lib/errores";
import { enSuIdioma } from "@/lib/idioma/respuesta";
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
    return { ok: false, error: await enSuIdioma("Tu pedido ya no está disponible en este navegador.") };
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
      // Solo viene relleno cuando el método elegido es de recogida; el
      // servidor decide cuál de los dos destinos vale (FR-018a).
      puntoId: texto(formulario, "puntoId"),
    });
  } catch (error) {
    console.error("[envio] no se pudieron guardar los datos:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "Revisa los datos: hay algo que no hemos podido guardar.",
      )),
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

export type RespuestaAtajo = { ok: false; error: string };

/**
 * Completa el pedido sin pasar por el pago (solo en pruebas).
 *
 * El candado se comprueba **aquí también**, no solo al pintar el botón: una
 * Server Action es una dirección pública y se puede llamar sin haber visto
 * la pantalla. `completarSinPagar` lo vuelve a comprobar por su cuenta.
 */
export async function completarParaPruebas(): Promise<RespuestaAtajo> {
  if (!modoDePruebas()) {
    return { ok: false, error: await enSuIdioma("Esto solo funciona mientras no haya cobro configurado.") };
  }

  const sesion = await leerTokenDeSesion();
  if (!sesion) {
    return { ok: false, error: await enSuIdioma("Tu pedido ya no está disponible en este navegador.") };
  }

  let codigo: string;
  try {
    const pedido = await completarSinPagar(sesion);
    codigo = pedido.codigo;
  } catch (error) {
    console.error("[pruebas] no se pudo completar el pedido:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "No se ha podido completar. Comprueba que la dirección está guardada.",
      )),
    };
  }

  revalidatePath("/pedido");
  redirect(`/pago/vuelta?pedido=${codigo}`);
}

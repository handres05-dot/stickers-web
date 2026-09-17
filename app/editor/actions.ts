"use server";

import { subirImagen, validarArchivo } from "@/lib/images/upload";
import { urlVistaPrevia } from "@/lib/images/resolution";
import { mensajeParaCliente } from "@/lib/errores";

// Server Actions del editor. Todo lo que toca credenciales o cuesta dinero
// pasa por aquí: el navegador nunca habla con Cloudinary directamente.

export type RespuestaSubida =
  | { ok: true; publicId: string; url: string }
  | { ok: false; error: string };

export async function subirDiseno(formulario: FormData): Promise<RespuestaSubida> {
  const archivo = formulario.get("archivo");

  if (!(archivo instanceof File)) {
    return { ok: false, error: "No se recibió ninguna imagen." };
  }

  try {
    // Principio IX: se revalida en el servidor lo que el navegador ya
    // comprobó, porque la comprobación del navegador es una cortesía.
    validarArchivo(archivo);
    const subida = await subirImagen(archivo);

    return {
      ok: true,
      publicId: subida.publicId,
      url: urlVistaPrevia(subida.publicId, { sinFondo: false, sinMargenes: false }),
    };
  } catch (error) {
    // El detalle técnico se queda en el servidor (principio XI); al cliente
    // solo le llega lo que puede entender y corregir.
    console.error("[subida] fallo al subir un diseño:", error);
    return {
      ok: false,
      error: mensajeParaCliente(
        error,
        "No hemos podido subir tu imagen. Inténtalo otra vez en un momento.",
      ),
    };
  }
}

export type OpcionesVista = { sinFondo: boolean; sinMargenes: boolean };

export type RespuestaVista = { ok: true; url: string } | { ok: false; error: string };

/**
 * Genera una versión de la imagen con las herramientas aplicadas y espera a
 * que Cloudinary la tenga lista. Cada combinación se pide una sola vez: el
 * navegador guarda la URL y no vuelve a pedirla, porque quitar el fondo
 * cuesta cuota cada vez que se genera algo nuevo.
 *
 * FR-002: solo corre cuando el cliente pulsa una herramienta.
 * FR-003: si falla, quien llama se queda con lo que ya tenía.
 */
export async function generarVista(
  publicId: string,
  opciones: OpcionesVista,
): Promise<RespuestaVista> {
  const url = urlVistaPrevia(publicId, opciones);

  try {
    const respuesta = await fetch(url, {
      method: "GET",
      // NFR-01: el 95 % debe responder en menos de 8 s; se corta a los 20.
      signal: AbortSignal.timeout(20_000),
    });

    if (!respuesta.ok) {
      throw new Error(`Cloudinary respondió ${respuesta.status}`);
    }

    return { ok: true, url };
  } catch (error) {
    console.error(`[vista] publicId=${publicId}`, opciones, error);
    return {
      ok: false,
      error: "No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está.",
    };
  }
}

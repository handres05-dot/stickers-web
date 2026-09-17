"use server";

import { subirImagen, validarArchivo } from "@/lib/images/upload";
import { quitarFondo } from "@/lib/images/cutout";
import { urlVistaPrevia } from "@/lib/images/resolution";
import { mensajeParaCliente } from "@/lib/errores";

// Server Actions del editor. Todo lo que toca credenciales o cuesta dinero
// pasa por aquí: el navegador nunca habla con Cloudinary directamente.

export type RespuestaSubida =
  | { ok: true; publicId: string; urlOriginal: string }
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
      urlOriginal: urlVistaPrevia(subida.publicId, false),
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

export type RespuestaRecorte =
  | { ok: true; urlSinFondo: string }
  | { ok: false; error: string };

// FR-002: solo se ejecuta cuando el cliente pulsa el botón.
// FR-003: si falla, quien llama se queda con la imagen original.
export async function recortarDiseno(publicId: string): Promise<RespuestaRecorte> {
  const resultado = await quitarFondo(publicId);

  if (!resultado.ok) {
    console.error(`[recorte] publicId=${publicId} motivo=${resultado.motivo}`);
    return {
      ok: false,
      error: "No pudimos quitar el fondo de esta imagen. Puedes seguir con la original.",
    };
  }

  return { ok: true, urlSinFondo: urlVistaPrevia(publicId, true) };
}

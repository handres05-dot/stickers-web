import { configCloudinary, firmar } from "./cloudinary";
import { ErrorDeCliente } from "@/lib/errores";

// FR-001: una o varias imágenes, JPG/PNG/WEBP, hasta 10 MB cada una.
//
// El tope no lo ponemos nosotros: Cloudinary rechaza con "File size too
// large. Got X. Maximum is 10485760" cualquier imagen de más de 10 MB en el
// plan actual. Se comprueba aquí para decírselo al cliente antes de que
// espere una subida que iba a fallar igual.
// Constitución, principio IX: el límite se comprueba en el navegador por
// cortesía, y se vuelve a comprobar aquí porque es donde de verdad cuenta.

export const FORMATOS_ACEPTADOS = ["image/jpeg", "image/png", "image/webp"] as const;
export const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024;

export type ImagenSubida = {
  publicId: string;
  url: string;
  anchoPx: number;
  altoPx: number;
};

/**
 * Dónde vive cada imagen en Cloudinary.
 *
 * Los retoques hechos a mano van aparte (FR-031) para poder distinguir de
 * un vistazo lo que subió el cliente de lo que salió de la goma. Es una
 * Los recortes hechos por la IA en el navegador del cliente van a
 * "recortes": ya vienen sin fondo, y la carpeta es lo que le dice a
 * `urlPieza` que no vuelva a pedírselo a Cloudinary.
 *
 * Es una lista cerrada y no un texto libre: la carpeta viaja firmada hasta
 * Cloudinary y no tiene por qué poder decidirla nadie desde fuera.
 */
export type Carpeta = "disenos" | "retoques" | "recortes";

export function validarArchivo(archivo: { type: string; size: number }): void {
  if (!FORMATOS_ACEPTADOS.includes(archivo.type as (typeof FORMATOS_ACEPTADOS)[number])) {
    throw new ErrorDeCliente("Ese formato no vale. Sube una imagen JPG, PNG o WEBP.");
  }
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    throw new ErrorDeCliente("La imagen pesa más de 10 MB. Prueba con una más ligera.");
  }
  if (archivo.size === 0) {
    throw new ErrorDeCliente("El archivo está vacío.");
  }
}

export async function subirImagen(
  archivo: File,
  carpeta: Carpeta = "disenos",
): Promise<ImagenSubida> {
  validarArchivo(archivo);

  const { cloudName, apiKey, apiSecret } = configCloudinary();
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const firmados = { folder: carpeta, timestamp };
  const formulario = new FormData();
  formulario.append("file", archivo);
  formulario.append("folder", carpeta);
  formulario.append("timestamp", timestamp);
  formulario.append("api_key", apiKey);
  formulario.append("signature", firmar(firmados, apiSecret));

  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: "POST", body: formulario },
  );

  if (!respuesta.ok) {
    // El motivo de Cloudinary se queda en el registro del servidor: sin él,
    // "falló la subida" no se puede diagnosticar. Al cliente le llega el
    // mensaje genérico de siempre (principio XI).
    throw new Error(
      `Cloudinary rechazó la subida (${respuesta.status}): ${await motivoDelError(respuesta)}`,
    );
  }

  const datos = (await respuesta.json()) as {
    public_id: string;
    secure_url: string;
    width: number;
    height: number;
  };

  return {
    publicId: datos.public_id,
    url: datos.secure_url,
    anchoPx: datos.width,
    altoPx: datos.height,
  };
}

async function motivoDelError(respuesta: Response): Promise<string> {
  try {
    const cuerpo = (await respuesta.json()) as { error?: { message?: string } };
    return cuerpo.error?.message ?? "sin detalle";
  } catch {
    return "respuesta ilegible";
  }
}

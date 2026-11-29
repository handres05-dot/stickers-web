import { pedirCuandoEsteLista } from "./esperar";
import { configCloudinary, urlEntrega } from "./cloudinary";

// FR-002: el fondo se quita solo cuando el cliente lo pide, nunca al subir.
// FR-003: si falla, se sigue con la imagen original — nunca se bloquea la
// compra por esto (NFR-04).

/** URL de la imagen con el fondo quitado. No dispara nada por sí sola. */
export function urlSinFondo(publicId: string): string {
  const { cloudName } = configCloudinary();
  // fineedges_y conserva pelo y bordes difusos, que es donde se nota la
  // diferencia en fotos reales.
  return urlEntrega(cloudName, ["e_background_removal:fineedges_y"], publicId);
}

export type ResultadoRecorte =
  | { ok: true; url: string }
  | { ok: false; motivo: string };

/**
 * Pide el recorte y espera a que Cloudinary lo genere. La primera petición
 * de una imagen es la que hace el trabajo; las siguientes ya vienen de su
 * CDN. Si no sale bien, se devuelve el motivo y quien llama se queda con la
 * imagen original (FR-003).
 */
export async function quitarFondo(
  publicId: string,
  opciones: { timeoutMs?: number } = {},
): Promise<ResultadoRecorte> {
  const url = urlSinFondo(publicId);
  // NFR-01: el 95 % de los recortes debe responder en menos de 8 s.
  const timeoutMs = opciones.timeoutMs ?? 20_000;

  try {
    const respuesta = await pedirCuandoEsteLista(url, { plazoMs: timeoutMs });

    if (!respuesta.ok) {
      return { ok: false, motivo: `Cloudinary respondió ${respuesta.status}` };
    }

    return { ok: true, url };
  } catch (error) {
    const motivo = error instanceof Error ? error.message : "error desconocido";
    return { ok: false, motivo };
  }
}

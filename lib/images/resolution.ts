import { configCloudinary } from "./cloudinary";
import { urlPieza, LADO_TRABAJO_PX, PPP_PRODUCCION, pixelesParaMm } from "./urls";

// Envoltorio de servidor sobre lib/images/urls.ts: añade el nombre de la
// nube desde la configuración. Los constructores de URL en sí son puros y
// viven allí, para poder usarlos también en el navegador.

export { LADO_TRABAJO_PX, PPP_PRODUCCION, pixelesParaMm };

/** Pieza a tamaño de impresión (FR-001a, FR-027, SDD §5: 300 ppp). */
export function urlParaPieza(
  publicId: string,
  opciones: { anchoMm: number; altoMm: number; sinFondo: boolean; bordeMm?: number },
): string {
  const { cloudName } = configCloudinary();
  return urlPieza(cloudName, publicId, opciones);
}

/**
 * Versión ligera para el editor. Se pide siempre al mismo tamaño y sin
 * borde: el borde blanco de la vista previa se dibuja con CSS, para no
 * generar una imagen nueva en Cloudinary cada vez que el cliente mueve un
 * control (el recorte con IA cuesta 75 unidades de cuota por render).
 */
export function urlVistaPrevia(
  publicId: string,
  opciones: { sinFondo: boolean; sinMargenes: boolean },
  ladoPx = LADO_TRABAJO_PX,
): string {
  const { cloudName } = configCloudinary();
  return urlPieza(cloudName, publicId, {
    anchoMm: 100,
    altoMm: 100,
    sinFondo: opciones.sinFondo,
    sinMargenes: opciones.sinMargenes,
    ladoPx,
  });
}

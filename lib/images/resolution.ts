import { configCloudinary, urlEntrega } from "./cloudinary";

// FR-001a: el cliente no piensa en píxeles ni en DPI. Se pide a Cloudinary
// exactamente la resolución que necesita el tamaño físico de la pieza, y se
// deja que ajuste la calidad.

/** Resolución de producción (FR-027). */
export const PPP_PRODUCCION = 250;

const MM_POR_PULGADA = 25.4;

export function pixelesParaMm(mm: number, ppp = PPP_PRODUCCION): number {
  return Math.ceil((mm / MM_POR_PULGADA) * ppp);
}

/**
 * URL de una pieza al tamaño físico pedido. `c_limit` nunca amplía una
 * imagen por encima de su resolución original: si el cliente sube una foto
 * pequeña, se entrega tal cual en vez de inventar píxeles.
 */
export function urlParaPieza(
  publicId: string,
  opciones: { anchoMm: number; altoMm: number; sinFondo: boolean; ppp?: number },
): string {
  const { cloudName } = configCloudinary();
  const ppp = opciones.ppp ?? PPP_PRODUCCION;

  const transformaciones = [
    opciones.sinFondo ? "e_background_removal:fineedges_y" : "",
    `w_${pixelesParaMm(opciones.anchoMm, ppp)},h_${pixelesParaMm(opciones.altoMm, ppp)},c_limit`,
    "q_auto",
  ];

  return urlEntrega(cloudName, transformaciones, publicId);
}

/** Versión ligera para la vista previa del editor, no para imprimir. */
export function urlVistaPrevia(publicId: string, sinFondo: boolean, ladoPx = 400): string {
  const { cloudName } = configCloudinary();
  return urlEntrega(
    cloudName,
    [
      sinFondo ? "e_background_removal:fineedges_y" : "",
      `w_${ladoPx},h_${ladoPx},c_limit`,
      "q_auto",
      "f_auto",
    ],
    publicId,
  );
}

import type { CSSProperties } from "react";

export type DisenoEditor = {
  id: string;
  publicId: string;
  urlOriginal: string;
  urlSinFondo: string | null;
  sinFondo: boolean;
  /** Grosor del borde blanco en mm (FR-029). 0 = sin borde. */
  bordeMm: number;
  /** Giro en grados (FR-035): 0, 90, 180 o 270. */
  giro: number;
  anchoMm: number;
  altoMm: number;
  copias: number;
  /** false mientras está en la mesa de trabajo sin añadirse aún (FR-034). */
  enPliego: boolean;
  estado: "listo" | "subiendo" | "recortando";
  aviso: string | null;
};

export const BORDE_MAX_MM = 3;

/**
 * Borde blanco de la vista previa, dibujado con sombras apiladas en las
 * cuatro direcciones. Es una aproximación: el borde exacto lo genera
 * Cloudinary en el archivo de impresión (FR-029). Se hace así para no
 * pedir una imagen nueva cada vez que se mueve el control — cada render
 * con recorte cuesta 75 unidades de cuota.
 */
export function bordeComoFiltro(
  bordeMm: number,
  anchoMm: number,
  ladoRenderPx: number,
): CSSProperties {
  if (bordeMm <= 0) return {};

  const px = Math.max(1, Math.round((bordeMm / anchoMm) * ladoRenderPx));
  const sombras = [
    `drop-shadow(${px}px 0 0 #fff)`,
    `drop-shadow(-${px}px 0 0 #fff)`,
    `drop-shadow(0 ${px}px 0 #fff)`,
    `drop-shadow(0 -${px}px 0 #fff)`,
  ].join(" ");

  return { filter: sombras };
}

/** Siguiente giro al pulsar una de las flechas (FR-035). */
export function girar(actual: number, sentido: -90 | 90): number {
  return (actual + sentido + 360) % 360;
}

/**
 * Estilo de la pieza: giro y borde juntos. El giro va en `rotate` y no en
 * `transform` para no pisar otras transformaciones del contenedor.
 */
export function estiloDiseno(
  diseno: Pick<DisenoEditor, "giro" | "bordeMm" | "anchoMm">,
  ladoRenderPx: number,
): CSSProperties {
  return {
    ...bordeComoFiltro(diseno.bordeMm, diseno.anchoMm, ladoRenderPx),
    rotate: diseno.giro ? `${diseno.giro}deg` : undefined,
  };
}

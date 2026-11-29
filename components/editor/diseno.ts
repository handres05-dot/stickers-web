import type { CSSProperties } from "react";
import {
  COLOR_BORDE_INICIAL,
  hexDeColorBorde,
  type ColorBorde,
} from "@/lib/piezas/limites";

export type DisenoEditor = {
  id: string;
  publicId: string;
  /**
   * La imagen de la que salió esta, si el cliente la retocó a mano
   * (FR-031). Es lo que hace posible el botón de volver al original: la
   * goma es destructiva y sube una imagen nueva.
   */
  publicIdOriginal: string | null;
  /** Vista previa local, válida solo hasta que termina la subida. */
  urlLocal: string;
  /**
   * URLs ya generadas, por combinación de herramientas. Se guardan para no
   * volver a pedirle a Cloudinary algo que ya hizo: cada generación con
   * recorte de fondo cuesta cuota.
   */
  variantes: Record<string, string>;
  /** Fondo quitado (FR-002). */
  sinFondo: boolean;
  /** Margen vacío alrededor del dibujo recortado (FR-037). */
  sinMargenes: boolean;
  /** Grosor del borde blanco en mm (FR-029). 0 = sin borde. Sale de
   *  `bordeNivel` y de las medidas: no se toca a mano. */
  bordeMm: number;
  /** Fino (0), medio (1) o grueso (2); null = sin borde. */
  bordeNivel: number | null;
  /** Clave de color del borde (COLORES_BORDE). */
  bordeColor: ColorBorde;
  /**
   * Proporción ancho/alto del dibujo, medida de la imagen que se está
   * mostrando (FR-007). Cambia al quitar el fondo o los márgenes, porque
   * esas herramientas cambian la silueta.
   */
  proporcion: number;
  anchoMm: number;
  altoMm: number;
  copias: number;
  /**
   * Píxeles de la imagen subida. Viajan con el pliego para poder avisar en
   * el paso 2 si no dan para el tamaño pedido (FR-039).
   */
  anchoPx: number;
  altoPx: number;
  /** false mientras está en la mesa de trabajo sin añadirse aún (FR-034). */
  enPliego: boolean;
  estado: "listo" | "subiendo" | "procesando";
  aviso: string | null;
};

// Los límites y la geometría de la medida viven en lib/piezas: el servidor
// los vuelve a comprobar y tienen que ser exactamente los mismos números.
export {
  BORDE_MIN_MM,
  BORDE_MAX_MM,
  NIVEL_BORDE_INICIAL,
  COLORES_BORDE,
  bordeParaNivel,
  nivelDeBorde,
  encajarMedida,
  ladosDesde,
  rangoLado,
  type ColorBorde,
} from "@/lib/piezas/limites";

export function claveVariante(sinFondo: boolean, sinMargenes: boolean): string {
  return `${sinFondo ? "sinFondo" : "conFondo"}-${sinMargenes ? "sinMargenes" : "conMargenes"}`;
}

/** La imagen que toca mostrar según las herramientas puestas. */
export function urlVisible(diseno: DisenoEditor): string {
  return (
    diseno.variantes[claveVariante(diseno.sinFondo, diseno.sinMargenes)] ??
    diseno.variantes[claveVariante(false, false)] ??
    diseno.urlLocal
  );
}

/**
 * Borde blanco de la vista previa, dibujado con sombras apiladas en las
 * cuatro direcciones. Es una aproximación: el borde exacto lo genera
 * Cloudinary en el archivo de impresión (FR-029). Se hace así para no
 * pedir una imagen nueva cada vez que se mueve el control.
 */
export function bordeComoFiltro(
  bordeMm: number,
  anchoMm: number,
  ladoRenderPx: number,
  color: ColorBorde = COLOR_BORDE_INICIAL,
): CSSProperties {
  if (bordeMm <= 0 || ladoRenderPx <= 0) return {};

  const px = Math.max(1, Math.round((bordeMm / anchoMm) * ladoRenderPx));
  const hex = `#${hexDeColorBorde(color)}`;
  const sombras = [
    `drop-shadow(${px}px 0 0 ${hex})`,
    `drop-shadow(-${px}px 0 0 ${hex})`,
    `drop-shadow(0 ${px}px 0 ${hex})`,
    `drop-shadow(0 -${px}px 0 ${hex})`,
  ].join(" ");

  return { filter: sombras };
}

/** Estilo visual de la pieza. Punto único por donde pasan las herramientas
 *  que se dibujan en pantalla. */
export function estiloDiseno(
  diseno: Pick<DisenoEditor, "bordeMm" | "anchoMm" | "bordeColor">,
  ladoRenderPx: number,
): CSSProperties {
  return bordeComoFiltro(diseno.bordeMm, diseno.anchoMm, ladoRenderPx, diseno.bordeColor);
}

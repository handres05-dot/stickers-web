import type { CSSProperties } from "react";
import { LADO_MIN_MM, LADO_MAX_MM } from "@/lib/piezas/limites";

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
  /** Grosor del borde blanco en mm (FR-029). 0 = sin borde. */
  bordeMm: number;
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

// Los límites viven en lib/piezas: el servidor los vuelve a comprobar y
// tienen que ser exactamente los mismos números.
export {
  BORDE_MIN_MM,
  BORDE_MAX_MM,
  LADO_MIN_MM,
  LADO_MAX_MM,
} from "@/lib/piezas/limites";

/**
 * Hasta dónde puede llegar un lado conservando la proporción (FR-007).
 *
 * Quien manda es el lado más largo: es el que debe quedar entre 20 y 60 mm.
 * El corto sale de la proporción y puede bajar de 20 mm — en un dibujo muy
 * alargado, exigirle 20 mm al lado corto obligaría al largo a pasarse de
 * 60 y no habría ningún tamaño posible.
 */
export function rangoLado(
  proporcion: number,
  eje: "ancho" | "alto",
): { min: number; max: number } {
  const factor = eje === "ancho" ? Math.min(1, proporcion) : Math.min(1, 1 / proporcion);
  return {
    min: Math.max(1, Math.round(LADO_MIN_MM * factor)),
    max: Math.round(LADO_MAX_MM * factor),
  };
}

/** Los dos lados a partir de uno, conservando la proporción. */
export function ladosDesde(
  valor: number,
  eje: "ancho" | "alto",
  proporcion: number,
): { anchoMm: number; altoMm: number } {
  return eje === "ancho"
    ? { anchoMm: valor, altoMm: Math.max(1, Math.round(valor / proporcion)) }
    : { anchoMm: Math.max(1, Math.round(valor * proporcion)), altoMm: valor };
}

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

/** Estilo visual de la pieza. Punto único por donde pasan las herramientas
 *  que se dibujan en pantalla. */
export function estiloDiseno(
  diseno: Pick<DisenoEditor, "bordeMm" | "anchoMm">,
  ladoRenderPx: number,
): CSSProperties {
  return bordeComoFiltro(diseno.bordeMm, diseno.anchoMm, ladoRenderPx);
}

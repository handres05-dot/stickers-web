/**
 * Marcas de registro de la Cameo Pro MK II (SDD §5, FR-043).
 *
 * Van en las cuatro esquinas del SRA3, fuera del área de stickers, y son
 * **las mismas** en el archivo imprimible y en el de corte: es lo que le
 * permite a la Cameo leer la hoja impresa y cortar exactamente encima.
 *
 * Coordenadas en milímetros desde la esquina de arriba a la izquierda,
 * como el archivo de corte. El PDF les da la vuelta al dibujarlas.
 *
 * [PENDIENTE: medir en la primera prueba de corte. Silhouette Studio
 * permite elegir tamaño y distancia al borde de las marcas: se ponen aquí
 * los mismos números que allí y los dos archivos se mueven a la vez.]
 */

import { HOJA_SRA3, MARGENES_MM, AREA_UTIL } from "@/lib/packing";

/** Lado de cada marca. */
export const MARCA_MM = 5;
/** Distancia de la marca al borde del papel. */
export const MARCA_DESDE_BORDE_MM = 5;

export type Rectangulo = { x: number; y: number; ancho: number; alto: number };

export function marcasDeRegistro(
  pagina: { anchoMm: number; altoMm: number } = HOJA_SRA3,
): Rectangulo[] {
  const d = MARCA_DESDE_BORDE_MM;
  const l = MARCA_MM;
  return [
    { x: d, y: d, ancho: l, alto: l },
    { x: pagina.anchoMm - d - l, y: d, ancho: l, alto: l },
    { x: d, y: pagina.altoMm - d - l, ancho: l, alto: l },
    { x: pagina.anchoMm - d - l, y: pagina.altoMm - d - l, ancho: l, alto: l },
  ];
}

/** El área de stickers, en las mismas coordenadas que las marcas. */
export function areaDeStickers(): Rectangulo {
  return {
    x: MARGENES_MM.izquierda,
    y: MARGENES_MM.arriba,
    ancho: AREA_UTIL.anchoMm,
    alto: AREA_UTIL.altoMm,
  };
}

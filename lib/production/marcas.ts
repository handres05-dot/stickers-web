/**
 * Marcas de registro de la Cameo Pro MK II (SDD §5, FR-043).
 *
 * Son las que dibuja Silhouette Studio 5 con la máquina "CAMEO Pro Mark 2" y
 * una página de 320 × 450 mm, medidas en el Studio del taller el 2026-11-28
 * (Ver › Marcas de registro, valores por defecto, orientación "Por defecto"):
 *
 *   - una L en cada una de las cuatro esquinas, con el vértice hacia la
 *     esquina del papel;
 *   - 20 mm de largo cada brazo, 0,5 mm de grosor;
 *   - a 15,88 mm de cada borde.
 *
 * Solo van en el archivo **imprimible**. En el de corte no: allí las pone
 * Studio al activar las marcas con estos mismos números, y si fueran
 * dibujadas en el archivo las cortaría como un sticker más.
 *
 * Si algún día se cambian en Studio, se cambian aquí y en ningún otro sitio.
 *
 * Coordenadas en milímetros desde la esquina de arriba a la izquierda. El
 * PDF les da la vuelta al dibujarlas.
 */

import { HOJA_SRA3, MARGENES_MM, AREA_UTIL } from "@/lib/packing";

/** "Longitud" en Studio: lo que mide cada brazo de la L. */
export const MARCA_LARGO_MM = 20;
/** "Grosor" en Studio. */
export const MARCA_GROSOR_MM = 0.5;
/** "Inserción" en Studio: del borde del papel al vértice de la L. */
export const MARCA_INSERCION_MM = 15.88;

/**
 * Hasta dónde llega, desde cada borde, el cuadrado rayado que Studio
 * reserva alrededor de cada marca: ahí no puede ir nada impreso, o el
 * sensor lo confunde con la marca. Se deja 1 mm más de holgura.
 */
export const ESQUINA_RESERVADA_MM = MARCA_INSERCION_MM + MARCA_LARGO_MM + 1;

export type Rectangulo = { x: number; y: number; ancho: number; alto: number };

/** Cada L son dos rectángulos: el brazo horizontal y el vertical. */
export function marcasDeRegistro(
  pagina: { anchoMm: number; altoMm: number } = HOJA_SRA3,
): Rectangulo[] {
  const d = MARCA_INSERCION_MM;
  const l = MARCA_LARGO_MM;
  const g = MARCA_GROSOR_MM;
  const derecha = pagina.anchoMm - d;
  const abajo = pagina.altoMm - d;

  return [
    // Arriba a la izquierda: ⌜
    { x: d, y: d, ancho: l, alto: g },
    { x: d, y: d, ancho: g, alto: l },
    // Arriba a la derecha: ⌝
    { x: derecha - l, y: d, ancho: l, alto: g },
    { x: derecha - g, y: d, ancho: g, alto: l },
    // Abajo a la izquierda: ⌞
    { x: d, y: abajo - g, ancho: l, alto: g },
    { x: d, y: abajo - l, ancho: g, alto: l },
    // Abajo a la derecha: ⌟
    { x: derecha - l, y: abajo - g, ancho: l, alto: g },
    { x: derecha - g, y: abajo - l, ancho: g, alto: l },
  ];
}

/** Los cuatro cuadrados que Studio reserva alrededor de las marcas. */
export function esquinasReservadas(
  pagina: { anchoMm: number; altoMm: number } = HOJA_SRA3,
): Rectangulo[] {
  const r = ESQUINA_RESERVADA_MM;
  return [
    { x: 0, y: 0, ancho: r, alto: r },
    { x: pagina.anchoMm - r, y: 0, ancho: r, alto: r },
    { x: 0, y: pagina.altoMm - r, ancho: r, alto: r },
    { x: pagina.anchoMm - r, y: pagina.altoMm - r, ancho: r, alto: r },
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

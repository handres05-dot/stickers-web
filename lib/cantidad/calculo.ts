import { AREA_UTIL, SEPARACION_MM, empaquetar } from "@/lib/packing";

/**
 * Cuántas piezas caben y qué cantidades se ofrecen (17-12-2026).
 *
 * El producto "por cantidad" es un diseño repetido. Las cantidades que se
 * le ofrecen al cliente son siempre **hojas llenas**: si en una hoja caben
 * 30 piezas, se venden 30, 60, 120... y nunca 50, porque media hoja se
 * imprime, se corta y se paga igual que una entera.
 *
 * El número de piezas por hoja no se escribe a mano en ninguna parte: sale
 * del mismo acomodo que usa el editor (`lib/packing`), así que si algún día
 * cambian los márgenes o la separación, las cantidades cambian solas.
 */

/** Las hojas llenas que se ofrecen, de menos a más. */
export const HOJAS_OFRECIDAS = [1, 2, 4, 8, 16, 25] as const;

/** Cuántas piezas cuadradas de este lado caben en una hoja. */
export function piezasPorHoja(ladoMm: number): number {
  return piezasPorHojaDe(ladoMm, ladoMm);
}

/** Lo mismo para una pieza que no es cuadrada. */
export function piezasPorHojaDe(anchoMm: number, altoMm: number): number {
  if (!(anchoMm > 0) || !(altoMm > 0)) return 0;
  if (anchoMm > AREA_UTIL.anchoMm || altoMm > AREA_UTIL.altoMm) return 0;

  // Cota de arriba por filas y columnas; el acomodo real nunca pasa de ahí.
  const porFilas =
    Math.floor((AREA_UTIL.anchoMm + SEPARACION_MM) / (anchoMm + SEPARACION_MM)) *
    Math.floor((AREA_UTIL.altoMm + SEPARACION_MM) / (altoMm + SEPARACION_MM));
  if (porFilas < 1) return 0;

  const { colocadas } = empaquetar(
    [{ id: "pieza", anchoMm, altoMm, copias: porFilas }],
    {
      anchoHojaMm: AREA_UTIL.anchoMm,
      altoHojaMm: AREA_UTIL.altoMm,
      separacionMm: SEPARACION_MM,
    },
  );
  return colocadas.length;
}

export type OpcionCantidad = {
  hojas: number;
  unidades: number;
};

/**
 * Las cantidades que se le enseñan al cliente para un tamaño dado.
 * `minimoHojas` deja fuera las que no llegan al mínimo del pedido.
 */
export function cantidadesOfrecidas(
  ladoMm: number,
  minimoHojas = 1,
): OpcionCantidad[] {
  return opcionesDeHojas(piezasPorHoja(ladoMm), minimoHojas);
}

/** Lo mismo, cuando ya se sabe cuántas piezas entran en una hoja. */
export function opcionesDeHojas(
  piezasPorHoja: number,
  minimoHojas = 1,
): OpcionCantidad[] {
  if (piezasPorHoja < 1) return [];
  const minimo = Math.max(1, Math.round(minimoHojas));

  return HOJAS_OFRECIDAS.filter((hojas) => hojas >= minimo).map((hojas) => ({
    hojas,
    unidades: hojas * piezasPorHoja,
  }));
}

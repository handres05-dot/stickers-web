/**
 * El descuento por volumen (17-12-2026).
 *
 * Un pedido de veinte hojas no vale veinte veces una hoja suelta: el trabajo
 * de preparar la máquina se reparte, y el que encarga mucho compara precios.
 * Por eso cada hoja del pliego se cobra con el descuento del tramo que le
 * corresponde según cuántas hojas lleve el pliego entero.
 *
 * El descuento va en por mil (240 = 24 %) para no arrastrar decimales, y se
 * aplica al precio de cada hoja, no al total: así el importe por hoja que
 * enseña el panel y el que se cobra son el mismo número.
 */

export type TramoVolumen = {
  /** A partir de cuántas hojas del pliego se aplica. */
  desdeHojas: number;
  /** Cuánto se descuenta, en por mil del precio de la hoja. */
  descuentoPorMil: number;
};

export const SIN_DESCUENTO: TramoVolumen[] = [];

/**
 * El descuento que toca para un pliego de tantas hojas. Manda el tramo más
 * alto que se alcance, estén los tramos ordenados o no.
 */
export function descuentoPorVolumen(hojas: number, tramos: TramoVolumen[]): number {
  let descuento = 0;
  for (const tramo of tramos) {
    if (tramo.desdeHojas <= hojas && tramo.descuentoPorMil > descuento) {
      descuento = tramo.descuentoPorMil;
    }
  }
  return Math.min(Math.max(descuento, 0), 1000);
}

/** Lo que queda de un precio tras aplicarle un descuento en por mil. */
export function conDescuento(precioCents: number, descuentoPorMil: number): number {
  if (descuentoPorMil <= 0) return precioCents;
  return Math.round((precioCents * (1000 - descuentoPorMil)) / 1000);
}

/** Los cuatro tramos tal y como se guardan en la base. */
export type TramosVolumenGuardados = {
  volumenTramo1Desde: number;
  volumenTramo1PorMil: number;
  volumenTramo2Desde: number;
  volumenTramo2PorMil: number;
  volumenTramo3Desde: number;
  volumenTramo3PorMil: number;
  volumenTramo4Desde: number;
  volumenTramo4PorMil: number;
};

export function tramosDeVolumen(guardados: TramosVolumenGuardados): TramoVolumen[] {
  return [1, 2, 3, 4]
    .map((n) => ({
      desdeHojas: guardados[`volumenTramo${n}Desde` as keyof TramosVolumenGuardados],
      descuentoPorMil: guardados[`volumenTramo${n}PorMil` as keyof TramosVolumenGuardados],
    }))
    .filter((tramo) => tramo.descuentoPorMil > 0);
}

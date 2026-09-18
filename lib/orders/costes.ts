/**
 * Lo que le cuesta al taller producir un pedido (FR-040).
 *
 * Función pura y en céntimos enteros, como todo lo que es dinero. Sirve
 * para una sola cosa: que el dueño pueda ver, pedido a pedido, si los
 * tramos de precio que ha puesto le dejan ganar algo. Hoy no tiene forma
 * de saberlo.
 *
 * Los cuatro costes son configurables desde el panel, ninguno está fijo en
 * el código: el papel sube, el tóner cambia de precio y el embalaje
 * también.
 */

export type CostesPliego = {
  /** Hojas que ocupa un juego del pliego. */
  hojasPorJuego: number;
  /** Stickers de un juego: la manipulación (pelado) escala con ellos. */
  stickersPorJuego: number;
  copiasCompletas: number;
  /** Lo que cuesta una hoja de ese material. */
  costeHojaCents: number;
  /** Tóner o tinta por hoja. */
  costeImpresionCents: number;
};

export type Tarifas = {
  costeManipulacionStickerCents: number;
  /** Embalaje y etiqueta: se paga una vez por pedido, no por pliego. */
  costeFijoPedidoCents: number;
};

export function costePliegoCents(pliego: CostesPliego, tarifas: Tarifas): number {
  const porHoja = pliego.costeHojaCents + pliego.costeImpresionCents;
  const porJuego =
    pliego.hojasPorJuego * porHoja +
    pliego.stickersPorJuego * tarifas.costeManipulacionStickerCents;

  return porJuego * pliego.copiasCompletas;
}

export function costePedidoCents(pliegos: CostesPliego[], tarifas: Tarifas): number {
  const pliegosCents = pliegos.reduce(
    (total, pliego) => total + costePliegoCents(pliego, tarifas),
    0,
  );

  return pliegosCents + tarifas.costeFijoPedidoCents;
}

/**
 * Lo cobrado menos lo que cuesta. Puede salir negativo, y entonces se
 * enseña negativo: esconderlo sería quitarle al panel su única razón de
 * ser.
 */
export function margenCents(cobradoCents: number, costeCents: number): number {
  return cobradoCents - costeCents;
}

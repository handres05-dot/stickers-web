/**
 * Lo que le cuesta al taller un pedido entero (FR-040).
 *
 * El coste de cada pliego lo calcula `calcularPliego`, que es quien sabe cómo
 * han quedado acomodadas las piezas y cuánto perímetro hay que cortar. Aquí
 * solo queda sumarlo y añadir lo que se paga una vez por pedido.
 *
 * Sirve para una sola cosa: que el dueño pueda ver, pedido a pedido, si lo que
 * cobra le deja ganar algo.
 */

/** Suma lo que cuestan los pliegos y añade el fijo del pedido. */
export function costePedidoCents(
  costesDePliegosCents: number[],
  costeFijoPedidoCents: number,
): number {
  const pliegos = costesDePliegosCents.reduce((total, coste) => total + coste, 0);
  return pliegos + costeFijoPedidoCents;
}

/**
 * Lo cobrado menos lo que cuesta. Puede salir negativo, y entonces se
 * enseña negativo: esconderlo sería quitarle al panel su única razón de ser.
 */
export function margenCents(cobradoCents: number, costeCents: number): number {
  return cobradoCents - costeCents;
}

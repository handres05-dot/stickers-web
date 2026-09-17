// Cálculo de precio (FR-015). Constitución, principio IV: esto solo corre en
// el servidor y nunca recibe un importe propuesto por el cliente — recibe
// cantidades y el precio del catálogo, y calcula.
//
// Todo en céntimos enteros: con decimales, redondear tres veces en sitios
// distintos acaba cobrando un céntimo de más o de menos.

/** Escalón de precio por cantidad de stickers en la hoja (FR-015). */
export type Tramo = {
  desdeStickers: number;
  precioPorCopiaCents: number;
};

/**
 * Precio por copia que le toca a una hoja según cuántos stickers lleve.
 *
 * Se aplica el tramo de mayor `desdeStickers` que no supere la cantidad.
 * Un catálogo sin tramo inicial es un error de configuración, y es mejor
 * que reviente aquí a que la tienda se invente un precio.
 */
export function precioPorCopiaSegunTramos(tramos: Tramo[], stickers: number): number {
  const aplicables = tramos
    .filter((tramo) => tramo.desdeStickers <= Math.max(1, stickers))
    .sort((a, b) => b.desdeStickers - a.desdeStickers);

  const tramo = aplicables[0];
  if (!tramo) {
    throw new Error(
      `Acabado sin tramo de precio aplicable a ${stickers} stickers: falta el tramo que empieza en 1`,
    );
  }

  enteroNoNegativo(tramo.precioPorCopiaCents, "precioPorCopiaCents");
  return tramo.precioPorCopiaCents;
}

export type LineaPliego = {
  /** Precio por copia del acabado elegido, leído del catálogo. */
  precioPorCopiaCents: number;
  /** Piezas realmente acomodadas en la hoja: se cobra lo que cabe, no lo que se pidió. */
  copiasColocadas: number;
  /** Veces que se repite la hoja entera (FR-011). */
  copiasCompletas: number;
};

export function precioPliegoCents(linea: LineaPliego): number {
  enteroNoNegativo(linea.precioPorCopiaCents, "precioPorCopiaCents");
  enteroNoNegativo(linea.copiasColocadas, "copiasColocadas");
  enteroPositivo(linea.copiasCompletas, "copiasCompletas");

  return linea.precioPorCopiaCents * linea.copiasColocadas * linea.copiasCompletas;
}

export function precioPedidoCents(lineas: LineaPliego[]): number {
  return lineas.reduce((total, linea) => total + precioPliegoCents(linea), 0);
}

function enteroNoNegativo(valor: number, campo: string): void {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new Error(`${campo} debe ser un entero no negativo, recibido: ${valor}`);
  }
}

function enteroPositivo(valor: number, campo: string): void {
  if (!Number.isInteger(valor) || valor < 1) {
    throw new Error(`${campo} debe ser un entero mayor que cero, recibido: ${valor}`);
  }
}

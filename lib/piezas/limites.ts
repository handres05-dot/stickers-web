// Límites de una pieza y de un pliego. Están aquí, en un solo sitio, porque
// los usan tres capas distintas: el editor para no dejar pasarse al
// cliente, el servidor para volver a comprobarlo (constitución IX) y la
// base de datos para no guardar un disparate.

/**
 * Medidas de una pieza (SDD: de 3 cm hasta A4). julio lo concretó el 28 de
 * noviembre de 2026:
 *   - el lado largo, de 3 cm a 29,7 cm;
 *   - como mucho un A4 de pie: 21 cm de ancho y 29,7 de alto;
 *   - ningún lado por debajo de 1 cm, porque el perforado va 1,5 mm por
 *     fuera de la silueta y en algo más fino no se puede despegar.
 *
 * El lado corto sale de la proporción del dibujo. Solo en un dibujo
 * larguísimo (más de 21 veces más ancho que alto) no hay medida que cumpla
 * las dos cosas; ahí gana el tope y el corto puede bajar de 1 cm.
 */
export const LADO_LARGO_MIN_MM = 30;
export const LADO_CORTO_MIN_MM = 10;
export const ANCHO_MAX_MM = 210;
export const ALTO_MAX_MM = 297;
/** El lado más largo que puede llegar a tener una pieza. */
export const LADO_MAX_MM = Math.max(ANCHO_MAX_MM, ALTO_MAX_MM);

/**
 * Hasta dónde puede llegar un lado conservando la proporción (ancho / alto)
 * del dibujo. Es lo que acota los controles de ancho y alto del editor.
 */
export function rangoLado(
  proporcion: number,
  eje: "ancho" | "alto",
): { min: number; max: number } {
  const p = proporcion > 0 && Number.isFinite(proporcion) ? proporcion : 1;

  // Todo se calcula sobre el ancho; el alto es el ancho entre la proporción.
  const maxAncho = Math.min(ANCHO_MAX_MM, ALTO_MAX_MM * p);
  const minAncho = Math.min(
    maxAncho,
    Math.max(LADO_LARGO_MIN_MM * Math.min(1, p), LADO_CORTO_MIN_MM * Math.max(1, p)),
  );

  const [min, max] = eje === "ancho" ? [minAncho, maxAncho] : [minAncho / p, maxAncho / p];
  const maxEntero = Math.max(1, Math.floor(max + 1e-9));
  return { min: Math.min(maxEntero, Math.max(1, Math.ceil(min - 1e-9))), max: maxEntero };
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

/**
 * La medida más parecida a la que se pide que cumple los límites. Se usa
 * cuando cambia la forma del dibujo (al quitar el fondo o los márgenes): se
 * intenta conservar el lado largo y, si ya no cabe, se lleva al tope.
 */
export function encajarMedida(
  ladoLargoMm: number,
  proporcion: number,
): { anchoMm: number; altoMm: number } {
  const eje = proporcion >= 1 ? "ancho" : "alto";
  const { min, max } = rangoLado(proporcion, eje);
  const valor = Math.min(max, Math.max(min, Math.round(ladoLargoMm)));
  return ladosDesde(valor, eje, proporcion);
}

/**
 * Lo que vuelve a comprobar el servidor. Es más suelto que el editor en el
 * lado corto, a propósito: el editor redondea al milímetro y un dibujo muy
 * alargado puede quedarse justo por debajo sin que el cliente haya hecho
 * nada raro.
 */
export function medidaPermitida(anchoMm: number, altoMm: number): boolean {
  return (
    Number.isInteger(anchoMm) &&
    Number.isInteger(altoMm) &&
    anchoMm >= 1 &&
    altoMm >= 1 &&
    anchoMm <= ANCHO_MAX_MM &&
    altoMm <= ALTO_MAX_MM &&
    Math.max(anchoMm, altoMm) >= LADO_LARGO_MIN_MM
  );
}

/**
 * FR-029: grosor del borde blanco.
 *
 * El cliente no elige milímetros sino un nivel (fino, medio, grueso), y el
 * grosor sale proporcional al lado largo de la pieza. Un borde fijo de
 * 1,5 mm era fino en un sticker de A4 y exagerado en uno de 4 cm (Julio,
 * 29-11-2026: «un borde proporcional a la figura siempre»).
 */
export const PROPORCION_BORDE = [0.0125, 0.02, 0.03] as const;
/** Nivel que se pone al pulsar "Borde": el medio. */
export const NIVEL_BORDE_INICIAL = 1;
export const BORDE_MIN_MM = 0.3;
export const BORDE_MAX_MM = 6;

/**
 * Colores del borde (FR-029). Pocos y de tinta plena: un color suelto
 * elegido con un selector libre casi nunca sale igual impreso.
 * La clave es lo que se guarda; el valor, el color en hexadecimal.
 */
export const COLORES_BORDE = {
  blanco: "ffffff",
  negro: "111111",
  rojo: "e3242b",
  amarillo: "ffd200",
  azul: "2f5bff",
  rosa: "ff4fa3",
} as const;
export type ColorBorde = keyof typeof COLORES_BORDE;
export const COLOR_BORDE_INICIAL: ColorBorde = "blanco";
export const CLAVES_COLOR_BORDE = Object.keys(COLORES_BORDE) as [ColorBorde, ...ColorBorde[]];

/** El color guardado, o blanco si no es uno conocido (pedidos antiguos). */
export function colorDeBorde(color: string | null | undefined): ColorBorde {
  return color && color in COLORES_BORDE ? (color as ColorBorde) : COLOR_BORDE_INICIAL;
}

/** El color guardado en hexadecimal, sin "#". */
export function hexDeColorBorde(color: string | null | undefined): string {
  return COLORES_BORDE[colorDeBorde(color)];
}

/** Milímetros de borde para un nivel (0, 1, 2) y unas medidas. */
export function bordeParaNivel(nivel: number, anchoMm: number, altoMm: number): number {
  const proporcion = PROPORCION_BORDE[nivel];
  if (proporcion === undefined) return 0;
  const mm = Math.round(proporcion * Math.max(anchoMm, altoMm) * 10) / 10;
  return Math.min(BORDE_MAX_MM, Math.max(BORDE_MIN_MM, mm));
}

/** El nivel más parecido a un borde ya guardado (para reabrir un diseño). */
export function nivelDeBorde(bordeMm: number, anchoMm: number, altoMm: number): number | null {
  if (bordeMm <= 0) return null;
  const proporcion = bordeMm / Math.max(anchoMm, altoMm);
  let mejor = 0;
  for (let n = 1; n < PROPORCION_BORDE.length; n++) {
    if (Math.abs(PROPORCION_BORDE[n] - proporcion) < Math.abs(PROPORCION_BORDE[mejor] - proporcion)) {
      mejor = n;
    }
  }
  return mejor;
}

/**
 * Topes de cantidad. No son caprichos: una petición con cien mil copias
 * tarda una eternidad en acomodarse y deja el servidor ocupado, así que se
 * corta en la puerta.
 */
export const MAX_COPIAS_DISENO = 500;
export const MAX_DISENOS_PLIEGO = 30;
export const MAX_COPIAS_COMPLETAS = 99;

/**
 * Lo que cabe en una aclaración (FR-044). Es una nota, no una carta: da de
 * sobra para decir lo que haga falta de un pliego, y evita que alguien
 * pegue un libro entero en el campo.
 */
export const LARGO_MAXIMO_NOTA = 500;

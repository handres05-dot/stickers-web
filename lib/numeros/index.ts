// Lo que se escribe en una casilla de número, leído y ajustado a su rango.
// Lo usa el editor; está aquí, sin React, para poder probarlo.

export function acotarNumero(n: number, min: number, max: number, decimales = 0): number {
  return Number(Math.max(min, Math.min(max, n)).toFixed(decimales));
}

/** Lo escrito, leído como número; null si no es un número completo. */
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "" || limpio === "-" || limpio.endsWith(".")) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

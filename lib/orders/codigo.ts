import { randomBytes } from "node:crypto";

/**
 * Código de pedido (FR-023, FR-023a). Es la referencia que usan el cliente
 * y el taller para hablar del mismo pedido, así que está pensado para
 * leerse en un correo, dictarse por teléfono y teclearse sin equivocarse.
 *
 * Fuera van los caracteres que se confunden: 0 con O, 1 con I y con L.
 * Quedan 32 símbolos y ocho posiciones, que son 1,1 billones de códigos
 * posibles: tocaría repetido con una probabilidad ridícula, y aun así la
 * base de datos tiene el código marcado como único y se reintenta.
 */
export const ALFABETO_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const LARGO = 8;

export function generarCodigo(): string {
  // 31 símbolos no dividen a 256, así que se descartan los bytes del
  // sobrante en vez de usar el resto a secas: si no, las primeras letras
  // del alfabeto saldrían más veces que las últimas.
  const limite = Math.floor(256 / ALFABETO_CODIGO.length) * ALFABETO_CODIGO.length;
  let codigo = "";

  while (codigo.length < LARGO) {
    for (const byte of randomBytes(LARGO)) {
      if (byte >= limite) continue;
      codigo += ALFABETO_CODIGO[byte % ALFABETO_CODIGO.length];
      if (codigo.length === LARGO) break;
    }
  }

  return `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}

export function esCodigoValido(texto: string): boolean {
  return normalizarCodigo(texto) !== null;
}

/**
 * Convierte lo que el cliente haya escrito en el código tal y como está
 * guardado, o devuelve null si no puede ser un código. Acepta minúsculas,
 * espacios y el guion puesto o quitado: nadie debería perder su pedido por
 * escribirlo de otra manera.
 */
export function normalizarCodigo(texto: string): string | null {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (limpio.length !== LARGO) return null;

  for (const caracter of limpio) {
    if (!ALFABETO_CODIGO.includes(caracter)) return null;
  }

  return `${limpio.slice(0, 4)}-${limpio.slice(4)}`;
}

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { promisify } from "node:util";

/**
 * Contraseña del administrador (ADR-004, enmienda de 2026-09-18).
 *
 * La contraseña no se guarda: se guarda su huella. Una huella es el
 * resultado de pasar la contraseña por una cuenta que solo va en un
 * sentido — de la contraseña sale la huella, pero de la huella no se puede
 * volver a la contraseña. Al entrar, se repite la cuenta con lo que se ha
 * escrito y se comparan las dos huellas.
 *
 * Se usa scrypt, que viene con Node y está pensado para ser lento y para
 * comer memoria: quien robe la huella no puede probar millones de
 * contraseñas por segundo. Cada huella lleva su propia sal (unos bytes al
 * azar), así que dos huellas de la misma contraseña salen distintas.
 */

// `promisify` no conserva la versión de scrypt que acepta opciones, así
// que se le pone el tipo a mano.
const scryptAsync = promisify(scrypt) as (
  clave: string,
  sal: Buffer,
  largo: number,
  opciones: ScryptOptions,
) => Promise<Buffer>;

// Coste de la cuenta. Más alto = más lento de romper, y también más lento
// de comprobar. 16384 tarda del orden de 100 ms, que para entrar al panel
// no se nota y para quien ataca a ciegas es una eternidad.
const COSTE = 16_384;
const BLOQUE = 8;
const PARALELO = 1;
const LARGO_HUELLA = 32;
const LARGO_SAL = 16;
const MEMORIA_MAX = 64 * 1024 * 1024;

/**
 * Separador entre las partes de la huella.
 *
 * Es un punto y no el `$` de costumbre a propósito: la huella se guarda en
 * `.env`, y el cargador de variables de Next trata cada `$` como el
 * principio de otra variable y se come lo que va detrás. Con `$`, una
 * huella de 83 caracteres llegaba al programa convertida en 28, y la
 * contraseña correcta se rechazaba sin que nada dijera por qué. El punto no
 * aparece en base64url, así que no hay forma de confundirlo con los datos.
 */
const SEPARADOR = ".";

/**
 * Lo mínimo que puede medir la contraseña del panel.
 *
 * Vivía solo en `scripts/clave-admin.ts`, así que una huella de una sola
 * letra se podía generar a mano y el servidor la aceptaba tan contento:
 * todo el trabajo de scrypt no sirve de nada si el primer intento acierta.
 * Ahora no hay forma de crear una huella corta.
 */
export const LARGO_MINIMO_CLAVE = 12;

export async function crearHuella(clave: string): Promise<string> {
  if (normalizar(clave).length < LARGO_MINIMO_CLAVE) {
    throw new Error(
      `La contraseña del panel tiene que medir al menos ${LARGO_MINIMO_CLAVE} caracteres.`,
    );
  }

  const sal = randomBytes(LARGO_SAL);
  const huella = await scryptAsync(normalizar(clave), sal, LARGO_HUELLA, {
    N: COSTE,
    r: BLOQUE,
    p: PARALELO,
    maxmem: MEMORIA_MAX,
  });

  // El coste va dentro de la huella: si mañana se sube, las huellas viejas
  // se siguen pudiendo comprobar con el coste con el que se crearon.
  return [
    "scrypt",
    COSTE,
    BLOQUE,
    PARALELO,
    sal.toString("base64url"),
    huella.toString("base64url"),
  ].join(SEPARADOR);
}

export async function verificarClave(clave: string, huella: string): Promise<boolean> {
  try {
    const partes = huella.split(SEPARADOR);
    if (partes.length !== 6 || partes[0] !== "scrypt") {
      return malFormada(huella);
    }

    const [, coste, bloque, paralelo, salTexto, esperadoTexto] = partes;
    const N = entero(coste, 2, 1 << 20);
    const r = entero(bloque, 1, 64);
    const p = entero(paralelo, 1, 16);
    if (N === null || r === null || p === null) return malFormada(huella);

    const sal = Buffer.from(salTexto, "base64url");
    const esperado = Buffer.from(esperadoTexto, "base64url");
    if (sal.length < 8 || esperado.length < 16) return malFormada(huella);

    const calculada = await scryptAsync(normalizar(clave), sal, esperado.length, {
      N,
      r,
      p,
      maxmem: MEMORIA_MAX,
    });

    // Comparación de tiempo constante: una comparación normal tarda menos
    // cuando falla en la primera letra, y midiendo esos tiempos se puede
    // ir adivinando la huella letra a letra.
    return timingSafeEqual(calculada, esperado);
  } catch {
    // Una huella mal escrita en la configuración es un problema que hay que
    // arreglar, pero nunca una razón para dejar pasar a alguien.
    return false;
  }
}

/**
 * Misma contraseña escrita igual = mismos bytes. Sin esto, una tilde
 * tecleada de dos maneras distintas (que se ven idénticas en pantalla)
 * daría huellas distintas y la contraseña "dejaría de funcionar" sin
 * explicación.
 */
function normalizar(clave: string): string {
  return clave.normalize("NFKC");
}

/**
 * Una huella con mala forma no es una contraseña equivocada: es la
 * configuración rota. Se deja dicho en el registro del servidor, porque si
 * no, el síntoma es "la contraseña correcta no funciona" y no hay por dónde
 * empezar a mirar. No se escribe la huella entera, solo su medida.
 */
function malFormada(huella: string): false {
  console.error(
    `[admin] ADMIN_CLAVE_HUELLA no tiene la forma esperada (${huella.length} caracteres). ` +
      "Vuelve a generarla con «npm run admin:clave» y pégala entera en .env.",
  );
  return false;
}

function entero(texto: string, min: number, max: number): number | null {
  const valor = Number(texto);
  if (!Number.isInteger(valor) || valor < min || valor > max) return null;
  return valor;
}

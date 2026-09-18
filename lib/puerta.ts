/**
 * La puerta de la tienda mientras no está abierta al público.
 *
 * Es andamiaje, no una función del producto: existe porque la tienda ya
 * está en internet pero todavía no puede vender (faltan los datos fiscales
 * del aviso legal y el alta). El día que abra de verdad, se borra este
 * archivo, el `middleware.ts` y la variable de entorno, y no queda rastro.
 *
 * Deliberadamente **no** protege el aviso de pago. Ese lo llama Stripe, no
 * una persona, y ya trae su propia firma, que se comprueba antes de tocar
 * ningún pedido. Taparlo aquí dejaría los pedidos pagados sin confirmar.
 */

/** Lo que Stripe llama. Va firmado; no necesita esta puerta ni puede pasarla. */
const SIN_PUERTA = ["/api/pagos/aviso"];

/** Lo que pide el navegador solo para pintar: sin esto, ni la pantalla de
 * la contraseña se ve bien. No revelan nada. */
const SIN_PUERTA_PREFIJOS = ["/_next/static", "/_next/image", "/favicon"];

export function necesitaPuerta(ruta: string): boolean {
  if (SIN_PUERTA.includes(ruta)) return false;
  return !SIN_PUERTA_PREFIJOS.some((prefijo) => ruta.startsWith(prefijo));
}

/**
 * La clave de visita, o null si no hay puerta.
 *
 * En un ordenador de desarrollo la variable no existe y la tienda se abre
 * como siempre: la puerta solo aparece donde se configura.
 */
export function claveDeVisita(): string | null {
  const clave = process.env.TIENDA_CLAVE_VISITA?.trim();
  return clave ? clave : null;
}

/**
 * Lee la contraseña de una cabecera `Authorization: Basic ...`.
 *
 * Se usa autenticación básica porque el navegador ya trae la ventanita
 * hecha: no hay que escribir una pantalla de login, ni guardar sesiones,
 * ni acordarse de borrarlas cuando esto desaparezca.
 */
export function claveDeLaCabecera(cabecera: string | null): string | null {
  if (!cabecera) return null;

  const [tipo, codificada] = cabecera.split(" ");
  if (tipo?.toLowerCase() !== "basic" || !codificada) return null;

  let descodificada: string;
  try {
    descodificada = atob(codificada);
  } catch {
    return null;
  }

  // El formato es "usuario:contraseña". El usuario da igual; puede escribir
  // lo que quiera. Y la contraseña puede llevar dos puntos dentro, así que
  // se parte solo por el primero.
  const separador = descodificada.indexOf(":");
  if (separador === -1) return null;

  return descodificada.slice(separador + 1);
}

/**
 * Compara dos claves sin que el tiempo que tarda diga nada.
 *
 * Comparar textos con `===` va delatando cuántas letras coinciden: para en
 * la primera diferencia, y midiendo esa diferencia se puede sacar la clave
 * letra a letra. Comparando los resúmenes se compara siempre la misma
 * cantidad de datos, y un resumen no se puede deshacer.
 */
export async function claveCorrecta(
  recibida: string | null,
  esperada: string,
): Promise<boolean> {
  if (!recibida) return false;

  const [a, b] = await Promise.all([resumen(recibida), resumen(esperada)]);
  return a === b;
}

async function resumen(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const digerido = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(digerido))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * La puerta de la tienda mientras no está abierta al público.
 *
 * La contraseña de visita es andamiaje, no una función del producto:
 * existe porque la tienda ya está en internet pero todavía no puede vender
 * (faltan los datos fiscales del aviso legal y el alta). El día que abra de
 * verdad se puede tirar, junto con su variable de entorno.
 *
 * `tiendaAbierta()` es otra cosa y esa se queda: de ella cuelgan el
 * `robots.txt` y la cerradura del panel de administración, que vuelve a
 * pedir contraseña justo cuando esto diga que sí. Si algún día se borra
 * este archivo, esa función tiene que sobrevivir en otro sitio.
 *
 * Deliberadamente **no** protege el aviso de pago. Ese lo llama Stripe, no
 * una persona, y ya trae su propia firma, que se comprueba antes de tocar
 * ningún pedido. Taparlo aquí dejaría los pedidos pagados sin confirmar.
 */

/**
 * Lo que llaman máquinas, no personas: el aviso de Stripe (va firmado) y la
 * limpieza programada (va con su propio secreto). No necesitan esta puerta
 * ni pueden pasarla.
 */
const SIN_PUERTA = ["/api/pagos/aviso", "/api/limpieza"];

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
 * Si la tienda ya puede vender de verdad.
 *
 * Es cosa aparte de la contraseña. Se puede quitar la contraseña para que
 * cualquiera con el enlace vea la tienda, y seguir sin estar abierta: sin
 * alta, sin datos fiscales en el aviso legal y con Stripe en pruebas, lo
 * que no puede pasar es que Google la liste como una tienda más. Salir de
 * un buscador cuesta semanas; entrar, un día.
 *
 * Cerrada mientras no se diga lo contrario: es el lado seguro por el que
 * equivocarse.
 */
export function tiendaAbierta(): boolean {
  const valor = process.env.TIENDA_ABIERTA?.trim().toLowerCase();
  return valor === "si" || valor === "sí";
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

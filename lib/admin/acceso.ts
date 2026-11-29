import { cookies } from "next/headers";
import { tiendaAbierta } from "../puerta";
import { verificarClave } from "./clave";
import { crearFicha, verificarFicha } from "./sesion";

/**
 * Puerta del panel de administración (FR-025, FR-026).
 *
 * Solo corre en el servidor. Junta las tres piezas: la contraseña
 * (`clave.ts`), la ficha de sesión (`sesion.ts`) y la cookie que la lleva
 * de una página a otra.
 */

const NOMBRE_COOKIE = "admin_sesion";
const DURACION_SEGUNDOS = 8 * 60 * 60;
const LARGO_MINIMO_SECRETO = 32;

/** Freno a la fuerza bruta: probar contraseñas a ciegas no debe salir gratis. */
const MAX_INTENTOS = 5;
const ESPERA_BASE_MS = 60_000;
const ESPERA_MAXIMA_MS = 15 * 60_000;

// Vive en memoria, así que se reinicia con el servidor. Para un panel de
// una sola persona es suficiente; si algún día hay varios servidores,
// tendrá que pasar a la base de datos.
let fallosSeguidos = 0;
let bloqueadoHasta = 0;

export type ConfigAdmin = { huella: string; secreto: string };

/** null cuando el panel todavía no se ha configurado (falta el `.env`). */
export function configuracionAdmin(): ConfigAdmin | null {
  const huella = process.env.ADMIN_CLAVE_HUELLA?.trim();
  const secreto = process.env.ADMIN_SESION_SECRETO?.trim();

  if (!huella || !secreto) return null;
  if (secreto.length < LARGO_MINIMO_SECRETO) return null;

  return { huella, secreto };
}

/**
 * Si el panel se abre sin pedir nada.
 *
 * Son dos motivos distintos, y conviene no confundirlos:
 *
 * 1. **Mientras la tienda no pueda vender.** Detrás del panel no hay
 *    pedidos de verdad, solo los datos de relleno del `seed`: teclear una
 *    contraseña para verlos es estorbo sin nada a cambio.
 * 2. **Porque el dueño lo ha pedido así**, con `ADMIN_SIN_CLAVE`. Decisión
 *    suya, tomada sabiendo lo que hay: con la tienda vendiendo, esto deja
 *    los correos y las direcciones de sus clientes a la vista de cualquiera
 *    que escriba la dirección del panel. La variable existe para que eso
 *    sea una elección visible y se pueda deshacer sin tocar el código, no
 *    para esconderlo.
 *
 * Sin esa variable, el panel se cierra solo el día que se ponga
 * `TIENDA_ABIERTA`, sin que nadie tenga que acordarse.
 */
export function panelSinClave(): boolean {
  // En la tienda publicada el panel pide siempre la contraseña, digan lo
  // que digan las variables. Detrás están el botón de devolver dinero y
  // los datos de los clientes: un panel abierto en internet no es un
  // atajo cómodo, es una puerta abierta (revisión del 29-11-2026, cuando
  // producción tenía ADMIN_SIN_CLAVE=si). Lo de abajo solo vale en el
  // ordenador de desarrollo.
  if (process.env.NODE_ENV === "production") return false;
  if (dijoQueSi(process.env.ADMIN_SIN_CLAVE)) return true;
  return !tiendaAbierta();
}

/**
 * La misma vara de medir que usa `TIENDA_ABIERTA`: solo un «sí» claro
 * cuenta. Cualquier otra cosa —vacío, «no», «true», un espacio— deja las
 * cosas como estaban, que es el lado por el que conviene equivocarse.
 */
function dijoQueSi(valor: string | undefined): boolean {
  const limpio = valor?.trim().toLowerCase();
  return limpio === "si" || limpio === "sí";
}

export async function haySesionAdmin(): Promise<boolean> {
  if (panelSinClave()) return true;

  const config = configuracionAdmin();
  if (!config) return false;

  const ficha = (await cookies()).get(NOMBRE_COOKIE)?.value;
  return ficha ? verificarFicha(ficha, config.secreto) : false;
}

export type ResultadoEntrada = { ok: true } | { ok: false; error: string };

export async function entrarComoAdmin(clave: string): Promise<ResultadoEntrada> {
  // Sin cerradura no hay nada que comprobar, y decir «contraseña
  // incorrecta» sería mentir: no hay contraseña correcta posible. Quien
  // llega aquí es alguien con una pantalla de entrada vieja delante.
  if (panelSinClave()) return { ok: true };

  const config = configuracionAdmin();
  if (!config) {
    return {
      ok: false,
      error:
        "El panel todavía no tiene contraseña. Ejecuta «npm run admin:clave» y pega las dos líneas en el archivo .env.",
    };
  }

  const espera = bloqueadoHasta - Date.now();
  if (espera > 0) {
    return {
      ok: false,
      error: `Demasiados intentos fallidos. Vuelve a probar en ${Math.ceil(espera / 1000)} segundos.`,
    };
  }

  if (!(await verificarClave(clave, config.huella))) {
    fallosSeguidos++;
    if (fallosSeguidos >= MAX_INTENTOS) {
      // Cada tanda de fallos dobla la espera: el primer despiste cuesta un
      // minuto, insistir cuesta cada vez más.
      const tandas = fallosSeguidos - MAX_INTENTOS;
      bloqueadoHasta =
        Date.now() + Math.min(ESPERA_BASE_MS * 2 ** tandas, ESPERA_MAXIMA_MS);
    }
    // No se dice si falló la contraseña o cualquier otra cosa: cuanto menos
    // sepa quien está probando, mejor.
    return { ok: false, error: "Contraseña incorrecta." };
  }

  fallosSeguidos = 0;
  bloqueadoHasta = 0;

  (await cookies()).set(NOMBRE_COOKIE, crearFicha(config.secreto, DURACION_SEGUNDOS), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_SEGUNDOS,
  });

  return { ok: true };
}

export async function salirDelPanel(): Promise<void> {
  (await cookies()).delete(NOMBRE_COOKIE);
}

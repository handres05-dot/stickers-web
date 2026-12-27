import { cookies, headers } from "next/headers";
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
//
// Se cuenta **por dirección de red**, no en un único contador: con uno
// global, cualquiera que fallara cinco veces dejaba al dueño sin poder
// entrar durante quince minutos, y repitiéndolo lo dejaba fuera para
// siempre (revisión del 27-12-2026).
type Intentos = { fallos: number; bloqueadoHasta: number; visto: number };
const intentosPorRed = new Map<string, Intentos>();

/** Una hora sin fallar y la red vuelve a empezar de cero. */
const OLVIDO_MS = 60 * 60_000;

function intentosDe(red: string): Intentos {
  const ahora = Date.now();
  if (intentosPorRed.size > 1000) {
    for (const [clave, fila] of intentosPorRed) {
      if (ahora - fila.visto > OLVIDO_MS) intentosPorRed.delete(clave);
    }
  }

  const fila = intentosPorRed.get(red);
  if (fila && ahora - fila.visto <= OLVIDO_MS) {
    fila.visto = ahora;
    return fila;
  }

  const nueva = { fallos: 0, bloqueadoHasta: 0, visto: ahora };
  intentosPorRed.set(red, nueva);
  return nueva;
}

/** Para las pruebas: deja la puerta como recién arrancada. */
export function olvidarIntentos(): void {
  intentosPorRed.clear();
}

/**
 * Los intentos se atienden de uno en uno.
 *
 * Comprobar la contraseña cuesta ~100 ms de scrypt con 64 MB de memoria.
 * Sin esta cola, mil peticiones lanzadas a la vez pasaban todas el control
 * de intentos antes de que ninguna llegara a sumar un fallo —el tope de
 * cinco solo frenaba a quien probaba de uno en uno— y de paso tumbaban el
 * servidor a base de scrypt simultáneos.
 */
let cola: Promise<unknown> = Promise.resolve();

function enLaCola<T>(tarea: () => Promise<T>): Promise<T> {
  const turno = cola.then(tarea, tarea);
  cola = turno.catch(() => {});
  return turno;
}

/** De qué dirección viene quien intenta entrar. */
async function redDeLaPeticion(): Promise<string> {
  const cabeceras = await headers();
  const reenviada = cabeceras.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0]!.trim();
  return cabeceras.get("x-real-ip")?.trim() || "desconocida";
}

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
  // Y si hay contraseña configurada, se pide: que el panel se abra solo
  // porque `NODE_ENV` no dice "production" convertía cualquier despliegue
  // fuera del Dockerfile —un `node server.js` a mano, un `next dev` en un
  // servidor— en un panel abierto de par en par.
  if (process.env.ADMIN_CLAVE_HUELLA?.trim()) return false;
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

  const intentos = intentosDe(await redDeLaPeticion());

  const espera = intentos.bloqueadoHasta - Date.now();
  if (espera > 0) {
    return {
      ok: false,
      error: `Demasiados intentos fallidos. Vuelve a probar en ${Math.ceil(espera / 1000)} segundos.`,
    };
  }

  // El fallo se apunta **antes** de comprobar nada, y se borra al acertar.
  // Al revés, los cien milisegundos que tarda el scrypt eran una ventana
  // por la que cabían todos los intentos que quisiera quien los lanzara a
  // la vez.
  intentos.fallos++;
  if (intentos.fallos >= MAX_INTENTOS) {
    // Cada tanda de fallos dobla la espera: el primer despiste cuesta un
    // minuto, insistir cuesta cada vez más.
    const tandas = intentos.fallos - MAX_INTENTOS;
    intentos.bloqueadoHasta =
      Date.now() + Math.min(ESPERA_BASE_MS * 2 ** tandas, ESPERA_MAXIMA_MS);
  }

  // En cola: un scrypt cada vez, no mil a la vez.
  if (!(await enLaCola(() => verificarClave(clave, config.huella)))) {
    // No se dice si falló la contraseña o cualquier otra cosa: cuanto menos
    // sepa quien está probando, mejor.
    return { ok: false, error: "Contraseña incorrecta." };
  }

  intentos.fallos = 0;
  intentos.bloqueadoHasta = 0;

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

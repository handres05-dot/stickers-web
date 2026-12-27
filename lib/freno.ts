import { headers } from "next/headers";
import { ErrorDeCliente } from "@/lib/errores";

/**
 * Un freno para las acciones que cuestan dinero (subidas y recortes con IA).
 *
 * Una Server Action es una dirección pública: cualquiera puede llamarla en
 * bucle sin pasar por el editor. Las subidas van a Cloudinary y cada
 * recorte con IA gasta cuota, así que sin un tope la factura la escribe
 * quien quiera.
 *
 * **Es un freno, no una puerta.** El contador vive en la memoria del
 * proceso, así que cada instancia de Cloud Run tiene el suyo y un arranque
 * en frío lo pone a cero. Para lo que hace falta —que un bucle se pare
 * enseguida— sobra; si algún día hay que aguantar algo serio, esto se
 * cambia por un contador en la base de datos sin tocar a quien lo llama.
 */

export type Limite = {
  /** Cuántas veces se puede hacer dentro de la ventana. */
  veces: number;
  ventanaMs: number;
};

type Marca = { contador: number; desde: number };

const contadores = new Map<string, Marca>();

/** Para las pruebas: deja los contadores como recién arrancados. */
export function olvidarFrenos(): void {
  contadores.clear();
}

/**
 * Apunta un uso y dice si todavía cabe. `false` quiere decir «ya se ha
 * pasado»: quien llama decide qué contarle al cliente.
 */
export function cabeOtra(clave: string, limite: Limite, ahora = Date.now()): boolean {
  limpiarViejos(ahora);

  const marca = contadores.get(clave);
  if (!marca || ahora - marca.desde >= limite.ventanaMs) {
    contadores.set(clave, { contador: 1, desde: ahora });
    return true;
  }

  marca.contador += 1;
  return marca.contador <= limite.veces;
}

/**
 * El freno de una acción del editor: cuenta por sesión **y** por dirección
 * de red.
 *
 * Hacen falta las dos. La sesión sola no vale, porque quien no manda la
 * cookie estrena sesión en cada llamada; la dirección sola tampoco, porque
 * detrás de una hay oficinas enteras.
 */
export async function frenarAccion(
  accion: string,
  sesion: string,
  limitePorSesion: Limite,
  limitePorRed: Limite,
): Promise<void> {
  const ip = await direccionDeRed();

  const cabe =
    cabeOtra(`${accion}:sesion:${sesion}`, limitePorSesion) &&
    cabeOtra(`${accion}:red:${ip}`, limitePorRed);

  if (!cabe) {
    console.warn(`[freno] ${accion} cortada (sesión ${sesion.slice(0, 8)}…, red ${ip})`);
    throw new ErrorDeCliente(
      "Has hecho muchos cambios seguidos. Espera un momento y vuelve a probar.",
    );
  }
}

/** De quién viene la petición, según lo que diga el proxy de delante. */
async function direccionDeRed(): Promise<string> {
  const cabeceras = await headers();
  const reenviada = cabeceras.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0]!.trim();

  return cabeceras.get("x-real-ip")?.trim() || "desconocida";
}

/**
 * Tira las marcas que ya no cuentan, para que el mapa no crezca sin fin.
 *
 * Se hace de vez en cuando y no en cada llamada: recorrer el mapa entero
 * por cada subida sería pagar el problema que se intenta evitar.
 */
let ultimaLimpieza = 0;
const CADA_MS = 5 * 60 * 1000;
const VIDA_MS = 60 * 60 * 1000;

function limpiarViejos(ahora: number): void {
  if (ahora - ultimaLimpieza < CADA_MS) return;
  ultimaLimpieza = ahora;

  for (const [clave, marca] of contadores) {
    if (ahora - marca.desde > VIDA_MS) contadores.delete(clave);
  }
}

"use client";

// Quitafondos en el navegador: lo que usa el editor (SDD §4 y §7).
//
// Nunca lanza: si algo falla, si el equipo no tiene tarjeta gráfica o si la
// web no tiene configurado dónde está el modelo, devuelve `null` y el
// editor sigue con el recorte del servidor como hasta ahora (FR-003).

import type { MensajeAlWorker, RespuestaDelWorker } from "./protocolo";

/** Archivos del motor, de la misma versión que el paquete instalado. */
const MOTOR_POR_DEFECTO = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";

/**
 * Dónde está el modelo ISNet en media precisión (ver scripts/modelo-fondo)
 * y de dónde se baja el motor.
 *
 * Antes salían solo de NEXT_PUBLIC_URL_MODELO_FONDO, que Next escribe
 * dentro del código **al construir**. El Dockerfile no la recibe, así que
 * en Cloud Run llegaba vacía y el quitafondos del navegador no se encendía
 * nunca, ni en ordenador (revisión del 29-11-2026). Ahora el servidor la
 * lee al servir la página (URL_MODELO_FONDO, que se pone en Cloud Run sin
 * reconstruir) y se la pasa al navegador con `configurarQuitafondos`.
 */
let URL_MODELO = process.env.NEXT_PUBLIC_URL_MODELO_FONDO ?? "";
let URL_MOTOR = process.env.NEXT_PUBLIC_URL_MOTOR_FONDO || MOTOR_POR_DEFECTO;

/** Lo llama la página del editor con lo que dice el servidor. */
export function configurarQuitafondos(config: { urlModelo?: string; urlMotor?: string }) {
  const modelo = config.urlModelo?.trim() ?? "";
  const motor = config.urlMotor?.trim() || MOTOR_POR_DEFECTO;
  if (modelo === URL_MODELO && motor === URL_MOTOR) return;
  URL_MODELO = modelo || URL_MODELO;
  URL_MOTOR = motor;
  // Lo que se decidió con la configuración anterior ya no vale.
  soportado = null;
  precarga = null;
}

/** Lado largo máximo del PNG recortado: por debajo del límite de subida. */
export const LADO_MAX_RECORTE_PX = 2048;
/** Si la IA deja menos de esto como dibujo, es que no encontró nada. */
const DIBUJO_MINIMO = 0.01;
/** Más que esto y se pasa al recorte del servidor. */
const ESPERA_MAXIMA_MS = 20_000;

export type RecorteLocal = { png: File; ancho: number; alto: number; ms: number };

let worker: Worker | null = null;
let siguienteId = 1;
const pendientes = new Map<number, (r: RespuestaDelWorker) => void>();
let soportado: Promise<boolean> | null = null;
let precarga: Promise<boolean> | null = null;

/** ¿Puede este equipo quitar el fondo sin ir al servidor? */
export function quitafondosLocalSoportado(): Promise<boolean> {
  if (!soportado) {
    soportado = (async () => {
      if (typeof window === "undefined" || !URL_MODELO) return false;
      if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return false;
      // En móviles y tabletas el modelo no cabe en la memoria que el
      // navegador le deja a una página: en un iPhone la pestaña se cerró
      // sola (prueba del 28-11-2026). Ahí recorta el servidor.
      if (esMovil()) return false;
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      if (!gpu) return false;
      try {
        return (await gpu.requestAdapter()) != null;
      } catch {
        return false;
      }
    })();
  }
  return soportado;
}

type SinRutas<T> = T extends unknown ? Omit<T, "id" | "urlModelo" | "urlMotor"> : never;

/** Móvil o tableta, iPad incluido aunque se haga pasar por un Mac. */
export function esMovil(
  nav: { userAgent: string; maxTouchPoints?: number; userAgentData?: { mobile?: boolean } } = navigator,
): boolean {
  if (nav.userAgentData?.mobile) return true;
  const ua = nav.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  return /Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1;
}

function hablar(mensaje: SinRutas<MensajeAlWorker>, esperaMs: number) {
  if (!worker) {
    worker = new Worker(new URL("./fondo.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<RespuestaDelWorker>) => {
      pendientes.get(e.data.id)?.(e.data);
      pendientes.delete(e.data.id);
    };
    worker.onerror = () => {
      for (const [id, resolver] of pendientes) resolver({ tipo: "error", id, motivo: "worker" });
      pendientes.clear();
      worker?.terminate();
      worker = null;
      precarga = null;
    };
  }
  const id = siguienteId++;
  return new Promise<RespuestaDelWorker>((resolver) => {
    const plazo = setTimeout(() => {
      pendientes.delete(id);
      resolver({ tipo: "error", id, motivo: "tiempo agotado" });
    }, esperaMs);
    pendientes.set(id, (r) => {
      clearTimeout(plazo);
      resolver(r);
    });
    worker!.postMessage({ ...mensaje, id, urlModelo: URL_MODELO, urlMotor: URL_MOTOR } as MensajeAlWorker);
  });
}

/**
 * Descarga y prepara el modelo sin que nadie lo pida, para que el primer
 * recorte no espere a la descarga. Se llama al abrir el editor.
 */
export function precargarQuitafondos(): Promise<boolean> {
  if (!precarga) {
    precarga = (async () => {
      if (!(await quitafondosLocalSoportado())) return false;
      const r = await hablar({ tipo: "precargar" }, 120_000);
      if (r.tipo !== "listo") {
        console.warn("[fondo] no se pudo preparar la IA:", r.tipo === "error" ? r.motivo : r);
        precarga = null;
        return false;
      }
      return true;
    })();
  }
  return precarga;
}

/**
 * Quita el fondo en el propio equipo. Devuelve un PNG transparente al
 * tamaño de la imagen (con tope de LADO_MAX_RECORTE_PX) o `null` si no
 * se puede, y entonces toca el recorte del servidor.
 */
export async function quitarFondoLocal(imagen: Blob): Promise<RecorteLocal | null> {
  try {
    if (!(await precargarQuitafondos())) return null;
    const r = await hablar({ tipo: "recortar", imagen, ladoMax: LADO_MAX_RECORTE_PX }, ESPERA_MAXIMA_MS);
    if (r.tipo !== "recorte") {
      console.warn("[fondo] recorte local fallido:", r.tipo === "error" ? r.motivo : r);
      return null;
    }
    if (r.dibujo < DIBUJO_MINIMO) return null;
    return {
      png: new File([r.png], "recorte.png", { type: "image/png" }),
      ancho: r.ancho,
      alto: r.alto,
      ms: r.ms,
    };
  } catch (error) {
    console.warn("[fondo] recorte local fallido:", error);
    return null;
  }
}

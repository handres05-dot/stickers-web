/**
 * Avisar al cliente cuando su retoque va a estropear el troquel (FR-031,
 * FR-048).
 *
 * El plóter no corta por donde el cliente cree: corta siguiendo la
 * transparencia de la imagen, engordada un milímetro. Si al borrar deja el
 * dibujo en dos trozos sueltos, producción se rinde y corta el rectángulo
 * —vale más un sticker cuadrado que uno partido por la mitad—, y hasta hoy
 * eso pasaba sin que nadie se enterara hasta abrir el paquete.
 *
 * Esto rehace exactamente la misma cuenta que `siluetaDeCorte` en
 * `lib/production/pdf.ts`, con las mismas funciones, para poder decirlo
 * mientras el cliente borra y no después de cobrarle.
 */

import {
  SANGRE_DE_CORTE_MM,
  contornoExterior,
  dilatar,
  mascaraDeAlfa,
  rellenar,
  trozosSueltos,
} from "@/lib/production/silueta";

/**
 * Lado al que conviene reducir la imagen antes de preguntar.
 *
 * El aviso solo necesita saber si el dibujo está de una pieza, no trazar
 * el contorno bueno. A 400 px la cuenta tarda una fracción de lo que
 * tardaría a 1500 y la única diferencia son detalles más finos que una
 * décima de milímetro, que el plóter no sabe cortar de todas formas (su
 * desviación es de hasta 0,3 mm).
 */
export const LADO_AVISO_PX = 400;

export type AvisoTroquel = {
  clase: "vacio" | "partido" | "sin-contorno";
  /** Cuántos trozos sueltos han quedado. */
  trozos: number;
  /** Lo que se le enseña al cliente, ya redactado. */
  mensaje: string;
};

/**
 * Qué le pasa al troquel con la imagen tal y como está ahora.
 *
 * Devuelve null cuando todo va bien, que es el caso normal: así quien
 * llama solo tiene que pintar lo que reciba.
 */
export function avisoDeTroquel(
  rgba: Uint8Array | Uint8ClampedArray,
  ancho: number,
  alto: number,
  anchoMm: number,
  altoMm: number,
): AvisoTroquel | null {
  if (ancho <= 0 || alto <= 0 || anchoMm <= 0 || altoMm <= 0) return null;

  // Cada eje con su escala, y el radio de la mayor: así la separación es
  // de al menos un milímetro también por el lado más apretado. Igual que
  // en producción.
  const pxPorMm = Math.max(ancho / anchoMm, alto / altoMm);
  const radio = Math.max(1, Math.round(SANGRE_DE_CORTE_MM * pxPorMm));

  const conSitio = rellenar(mascaraDeAlfa(rgba, ancho, alto), radio);
  const engordada = dilatar(conSitio, radio);

  const trozos = trozosSueltos(engordada, 3);

  if (trozos === 0) {
    return {
      clase: "vacio",
      trozos: 0,
      mensaje: "No queda nada del dibujo. Recupera alguna parte o vuelve al original.",
    };
  }

  if (trozos > 1) {
    return {
      clase: "partido",
      trozos,
      mensaje:
        `Has dejado el dibujo en ${trozos} trozos sueltos. Así el sticker saldrá ` +
        "cuadrado en vez de recortado por su silueta. Únelos o borra los que sobren.",
    };
  }

  // Un contorno demasiado corto significa que lo que queda es tan pequeño
  // que no se puede rodear. También acaba en rectángulo.
  const contorno = contornoExterior(engordada);
  if (!contorno || contorno.length < 8) {
    return {
      clase: "sin-contorno",
      trozos,
      mensaje:
        "Lo que queda es demasiado pequeño para recortarlo por su silueta: " +
        "el sticker saldrá cuadrado.",
    };
  }

  return null;
}

/**
 * La geometría de la goma de borrar (FR-031).
 *
 * El recorte automático falla a veces, y el cliente necesita poder
 * arreglarlo a mano. Todo lo que aquí se calcula es aritmética pura: dónde
 * cae el dedo, cuánto abarca la goma y a qué tamaño se trabaja. El pintado
 * en sí lo hace el navegador con un `<canvas>`, que para eso está.
 *
 * Está separado del componente porque es justo lo que se puede equivocar
 * sin que se note: una goma desplazada medio centímetro respecto al dedo
 * parece un fallo del navegador y no lo es.
 */

import { LADO_TRABAJO_PX } from "@/lib/images/urls";

export type Punto = { x: number; y: number };
export type Medida = { ancho: number; alto: number };
export type Recuadro = { izquierda: number; arriba: number; ancho: number; alto: number };

export type Modo = "borrar" | "recuperar";

/** Una pasada de la goma, en píxeles del lienzo de trabajo. */
export type Trazo = {
  puntos: Punto[];
  radio: number;
  modo: Modo;
};

/**
 * Algo que el cliente ha hecho sobre la imagen: una pasada de la goma o
 * un toque de la varita.
 *
 * Se guardan en una lista y la máscara se rehace desde cero con ella, que
 * es lo que hace que deshacer salga exacto sin guardar píxeles de nada.
 */
export type Accion =
  | ({ tipo: "goma" } & Trazo)
  | { tipo: "varita"; punto: Punto; tolerancia: number };

/**
 * Lado máximo del lienzo donde se borra.
 *
 * Es el mismo al que se sirve la vista previa, y eso es lo que hace que
 * la goma abra al instante después de quitar el fondo: la imagen ya está
 * en el navegador y Cloudinary no tiene que recortar nada otra vez.
 */
export { LADO_TRABAJO_PX };

/** Grueso del trazo de la goma, medido en el sticker impreso. */
export const GOMA_MIN_MM = 0.5;
export const GOMA_MAX_MM = 10;
export const GOMA_INICIAL_MM = 3;

/**
 * Peso máximo del PNG que se manda a guardar.
 *
 * Va por debajo del tope real de Cloudinary (10 MB) para no apurar. Si el
 * retoque se pasa, se rehace más pequeño antes de subirlo: fallar al final,
 * después de que el cliente haya borrado con cuidado, es lo peor que puede
 * pasar aquí.
 */
export const PESO_MAXIMO_RETOQUE = 8 * 1024 * 1024;

/** A qué tamaño se trabaja una imagen. Nunca se amplía: no añadiría detalle. */
export function medidaDeTrabajo(
  anchoPx: number,
  altoPx: number,
  ladoMaximo = LADO_TRABAJO_PX,
): Medida {
  const escala = Math.min(1, ladoMaximo / Math.max(anchoPx, altoPx));

  return {
    ancho: Math.max(1, Math.round(anchoPx * escala)),
    alto: Math.max(1, Math.round(altoPx * escala)),
  };
}

/**
 * Dónde queda una imagen dibujada con `object-fit: contain`.
 *
 * Se escala hasta tocar el lado que antes se quede corto y queda centrada,
 * dejando barras vacías por el otro. Hace falta saberlo con exactitud: sin
 * esto, el dedo y la goma no coinciden en cuanto la imagen no es cuadrada.
 */
export function recuadroContenido(caja: Medida, natural: Medida): Recuadro | null {
  if (caja.ancho <= 0 || caja.alto <= 0 || natural.ancho <= 0 || natural.alto <= 0) {
    return null;
  }

  const escala = Math.min(caja.ancho / natural.ancho, caja.alto / natural.alto);
  const ancho = natural.ancho * escala;
  const alto = natural.alto * escala;

  return {
    izquierda: (caja.ancho - ancho) / 2,
    arriba: (caja.alto - alto) / 2,
    ancho,
    alto,
  };
}

/** Margen de error al comparar contra el borde, por el redondeo decimal. */
const PELO = 1e-9;

/**
 * Del punto donde está el dedo al píxel de la imagen que hay debajo.
 *
 * Devuelve null si el dedo cae en las barras vacías: ahí no hay dibujo que
 * borrar, y dar por bueno el píxel más cercano dejaría un manchón en el
 * borde cada vez que alguien roza fuera.
 */
export function puntoEnLienzo(
  pantalla: Punto,
  recuadro: Recuadro,
  medida: Medida,
): Punto | null {
  const fx = (pantalla.x - recuadro.izquierda) / recuadro.ancho;
  const fy = (pantalla.y - recuadro.arriba) / recuadro.alto;

  if (fx < -PELO || fx > 1 + PELO || fy < -PELO || fy > 1 + PELO) return null;

  return {
    x: Math.min(medida.ancho, Math.max(0, fx * medida.ancho)),
    y: Math.min(medida.alto, Math.max(0, fy * medida.alto)),
  };
}

/**
 * Radio de la goma en píxeles del lienzo, a partir de su grueso impreso.
 *
 * La goma se mide en milímetros del sticker y no en píxeles de pantalla
 * (constitución XIV: lo que manda es la hoja impresa). Así una goma de
 * 2 mm borra 2 mm tanto si el cliente trabaja en un móvil como en una
 * pantalla grande, y tanto si el sticker mide 20 mm como si mide 60.
 */
export function radioEnPixeles(gomaMm: number, ladoMm: number, ladoPx: number): number {
  const pxPorMm = ladoPx / ladoMm;

  // Por debajo de un píxel la goma no borraría nada y parecería rota.
  return Math.max(1, Math.round((gomaMm * pxPorMm) / 2));
}

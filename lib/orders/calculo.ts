import { AREA_UTIL, SEPARACION_MM, empaquetarEnHojas, type Hoja } from "@/lib/packing";
import {
  precioDeHoja,
  precioPliegoCents,
  type Consumibles,
  type TramoVolumen,
  type Taller,
  type Venta,
} from "@/lib/pricing";
import { PPP_PRODUCCION } from "@/lib/images/urls";

/**
 * Lo que vale un pliego y cómo queda acomodado.
 *
 * Es una función pura, sin base de datos ni red, y por eso la usan los dos
 * lados: el editor para enseñar el precio mientras el cliente trabaja, y el
 * servidor para cobrar. Que sea la misma cuenta es lo que evita que el
 * cliente vea un importe y se le cobre otro.
 *
 * El que manda sigue siendo el servidor (constitución, principio IV): del
 * navegador solo se aceptan medidas y cantidades, nunca un importe.
 */

export type DisenoCalculable = {
  id: string;
  anchoMm: number;
  altoMm: number;
  copias: number;
  /** Píxeles de la imagen subida; sirven para el aviso de resolución. */
  anchoPx?: number;
  altoPx?: number;
};

export type OpcionesCalculo = {
  /** Lo que consume una hoja de este material. */
  consumibles: Consumibles;
  /** Lo que pone el taller, igual para todos los materiales. */
  taller: Taller;
  /** Cómo se pasa del coste al precio de este material. */
  venta: Venta;
  copiasCompletas: number;
  /** Escalera de descuento por hojas del pliego. Vacía, no descuenta nada. */
  volumen?: TramoVolumen[];
  /** Importe ya congelado del pliego entero (FR-015a). Si viene, manda. */
  precioCongeladoCents?: number | null;
  maxHojas?: number;
};

export type CalculoPliego = {
  hojas: Hoja[];
  /** Copias que entraron de cada diseño, por juego de hojas. */
  colocadasPorDiseno: Record<string, number>;
  /** Copias que no cupieron ni añadiendo hojas (pieza más grande que la hoja). */
  sinColocar: Record<string, number>;
  /** Stickers de un juego de hojas. */
  stickersPorJuego: number;
  /** Stickers del pliego entero, con sus copias completas. */
  stickersTotales: number;
  /**
   * Superficie de los stickers del pliego entero, copias incluidas, en mm².
   * Se entregan sueltos: es lo que viaja y lo que pesa (SDD §7).
   */
  areaStickersMm2: number;
  /** La hoja más llena del juego. Informativo. */
  stickersHojaMasLlena: number;
  /** Lo que vale cada hoja del juego, cada una según lo que lleve (FR-015). */
  preciosPorHojaCents: number[];
  /** Lo que le cuesta al taller el pliego entero, copias incluidas (FR-040). */
  costeCents: number;
  precioCents: number;
};

export function calcularPliego(
  disenos: DisenoCalculable[],
  opciones: OpcionesCalculo,
): CalculoPliego {
  const copiasCompletas = opciones.copiasCompletas;
  if (!Number.isInteger(copiasCompletas) || copiasCompletas < 1) {
    throw new Error(
      `copiasCompletas debe ser un entero mayor que cero, recibido: ${copiasCompletas}`,
    );
  }

  const acomodo = empaquetarEnHojas(
    disenos.map((d) => ({
      id: d.id,
      anchoMm: d.anchoMm,
      altoMm: d.altoMm,
      copias: d.copias,
    })),
    {
      anchoHojaMm: AREA_UTIL.anchoMm,
      altoHojaMm: AREA_UTIL.altoMm,
      separacionMm: SEPARACION_MM,
    },
    opciones.maxHojas,
  );

  const colocadasPorDiseno: Record<string, number> = {};
  for (const hoja of acomodo.hojas) {
    for (const pieza of hoja.colocadas) {
      colocadasPorDiseno[pieza.id] = (colocadasPorDiseno[pieza.id] ?? 0) + 1;
    }
  }

  const sinColocar: Record<string, number> = {};
  for (const resto of acomodo.sinColocar) {
    if (resto.copias > 0) sinColocar[resto.id] = resto.copias;
  }

  const stickersPorJuego = acomodo.hojas.reduce(
    (total, hoja) => total + hoja.colocadas.length,
    0,
  );
  const stickersHojaMasLlena = acomodo.hojas.reduce(
    (mayor, hoja) => Math.max(mayor, hoja.colocadas.length),
    0,
  );

  // Cada hoja se cobra por lo que de verdad lleva: dos hojas llenas y una a
  // medias no son tres hojas llenas. Lo que las diferencia es el trabajo de
  // retirar los sobrantes, que sube con cada pieza.
  const porHoja = acomodo.hojas.map((hoja) =>
    precioDeHoja(
      hoja.colocadas.length,
      opciones.consumibles,
      opciones.taller,
      opciones.venta,
    ),
  );

  const preciosPorHojaCents = porHoja.map((hoja) => hoja.precioCents);
  const costeJuegoMilesimas = porHoja.reduce(
    (total, hoja) => total + hoja.coste.totalMilesimas,
    0,
  );

  // El importe congelado al cobrar manda sobre la escala vigente (FR-015a):
  // cambiar los precios en el panel no reescribe una factura ya emitida.
  const precioCents =
    opciones.precioCongeladoCents ??
    precioPliegoCents({ preciosPorHojaCents, copiasCompletas, volumen: opciones.volumen });

  return {
    hojas: acomodo.hojas,
    colocadasPorDiseno,
    sinColocar,
    stickersPorJuego,
    stickersTotales: stickersPorJuego * copiasCompletas,
    stickersHojaMasLlena,
    areaStickersMm2:
      acomodo.hojas.reduce(
        (total, hoja) =>
          total + hoja.colocadas.reduce((suma, p) => suma + p.anchoMm * p.altoMm, 0),
        0,
      ) * copiasCompletas,
    preciosPorHojaCents,
    costeCents: Math.round((costeJuegoMilesimas * copiasCompletas) / 1000),
    precioCents,
  };
}

export type AvisoResolucion = {
  /** Puntos por pulgada reales al tamaño pedido. */
  pppReal: number;
  /** Lado más largo que ha pedido el cliente, en milímetros. */
  ladoActualMm: number;
  /** Hasta dónde llega esa imagen con calidad de imprenta. */
  ladoMaximoMm: number;
};

/**
 * Avisa si una imagen no da la resolución para el tamaño al que se va a
 * imprimir (FR-039). No lo impide: lo dice antes de cobrar, porque después
 * ya es una reclamación.
 *
 * Manda el lado peor servido. Una foto ancha y baja de alto se ve pixelada
 * igual, y presumir del lado bueno sería mentir con una media.
 *
 * [PENDIENTE] Los píxeles son los de la imagen subida. Si el cliente usa
 * "sin márgenes", Cloudinary recorta y la imagen real tiene menos: el aviso
 * se queda corto en ese caso. Se corrige cuando se guarden los píxeles de
 * cada versión generada.
 */
export function avisoDeResolucion(diseno: {
  anchoPx: number;
  altoPx: number;
  anchoMm: number;
  altoMm: number;
}): AvisoResolucion | null {
  const { anchoPx, altoPx, anchoMm, altoMm } = diseno;
  if (anchoPx <= 0 || altoPx <= 0 || anchoMm <= 0 || altoMm <= 0) return null;

  const pppAncho = pppReales(anchoPx, anchoMm);
  const pppAlto = pppReales(altoPx, altoMm);
  const pppReal = Math.min(pppAncho, pppAlto);
  if (pppReal >= PPP_PRODUCCION) return null;

  const ladoActualMm = Math.max(anchoMm, altoMm);
  return {
    pppReal: Math.round(pppReal),
    ladoActualMm,
    ladoMaximoMm: Math.floor((ladoActualMm * pppReal) / PPP_PRODUCCION),
  };
}

const MM_POR_PULGADA = 25.4;

function pppReales(pixeles: number, mm: number): number {
  return pixeles / (mm / MM_POR_PULGADA);
}

/**
 * Las cuentas del archivo de producción (FR-027, FR-042).
 *
 * Funciones puras y aparte del PDF, porque son justo las que no se pueden
 * comprobar mirando la pantalla: un error aquí sale impreso al tamaño
 * equivocado, o del revés, y solo se ve cuando ya se ha gastado la hoja.
 */

/** Un PDF mide en puntos: 72 por pulgada, y la pulgada son 25,4 mm. */
export const PUNTOS_POR_MM = 72 / 25.4;

export function mmAPuntos(mm: number): number {
  return mm * PUNTOS_POR_MM;
}

export type PiezaColocada = {
  /** Desde el borde izquierdo del área útil. */
  x: number;
  /** Desde el borde de arriba del área útil. */
  y: number;
  anchoMm: number;
  altoMm: number;
};

export type Pagina = { anchoMm: number; altoMm: number };

/**
 * Dónde va una pieza en la página, contando desde abajo a la izquierda.
 *
 * El empaquetado cuenta desde arriba, como una pantalla; el PDF cuenta
 * desde abajo, como un plano. Aquí se le da la vuelta al eje vertical y se
 * añade la franja de margen reservada para las marcas del plóter.
 */
export function posicionEnPagina(
  pieza: PiezaColocada,
  opciones: { margenMm: number; pagina: Pagina },
): { xMm: number; yMm: number } {
  const { margenMm, pagina } = opciones;

  return {
    xMm: margenMm + pieza.x,
    yMm: pagina.altoMm - margenMm - pieza.y - pieza.altoMm,
  };
}

export type DatosDeHoja = {
  codigo: string;
  hoja: number;
  deHojas: number;
  copia: number;
  deCopias: number;
  acabado: string;
  stickers: number;
  fecha: Date;
};

/**
 * La línea que va impresa en el margen de cada hoja (FR-042).
 *
 * Se escribe para leerla con la hoja en la mano, encima de la mesa: primero
 * qué hoja es, luego de qué pedido, luego con qué material. Lo que no
 * aporta se calla — decir "Hoja 1/1" en un pliego de una sola hoja es
 * ruido, y el ruido se deja de leer.
 *
 * No lleva el correo del cliente ni ningún otro dato personal: el código ya
 * identifica el pedido, y estas hojas acaban en la basura del taller.
 */
export function lineaDeInformacion(datos: DatosDeHoja): string {
  const partes: string[] = [];

  if (datos.deHojas > 1) partes.push(`Hoja ${datos.hoja}/${datos.deHojas}`);
  if (datos.deCopias > 1) partes.push(`Copia ${datos.copia}/${datos.deCopias}`);

  partes.push(datos.codigo);
  partes.push(datos.acabado);
  partes.push(`${datos.stickers} ${datos.stickers === 1 ? "sticker" : "stickers"}`);
  partes.push(fechaDeTaller(datos.fecha));

  return partes.join("  ·  ");
}

function fechaDeTaller(fecha: Date): string {
  const dia = String(fecha.getDate()).padStart(2, "0");
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}/${fecha.getFullYear()}`;
}

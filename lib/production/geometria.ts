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

/** Distancia del área útil a cada borde de la página (SDD §5). */
export type Margenes = { izquierda: number; arriba: number };

/**
 * Dónde va una pieza en la página, contando desde abajo a la izquierda.
 *
 * El empaquetado cuenta desde arriba, como una pantalla; el PDF cuenta
 * desde abajo, como un plano. Aquí se le da la vuelta al eje vertical y se
 * suma el margen de la izquierda y el de arriba, que no tienen por qué
 * ser iguales a los de enfrente.
 */
export function posicionEnPagina(
  pieza: PiezaColocada,
  opciones: { margenes: Margenes; pagina: Pagina },
): { xMm: number; yMm: number } {
  const { margenes, pagina } = opciones;

  return {
    xMm: margenes.izquierda + pieza.x,
    yMm: pagina.altoMm - margenes.arriba - pieza.y - pieza.altoMm,
  };
}

export type DatosDeHoja = {
  codigo: string;
  /** Nombre del cliente; vacío hasta que el paso de envío lo recoja. */
  nombre: string | null;
  email: string | null;
  fechaPedido: Date;
  hoja: number;
  deHojas: number;
  copia: number;
  deCopias: number;
  acabado: string;
  stickers: number;
  /** El cliente escribió una aclaración para este pliego (FR-044). */
  tieneNota?: boolean;
};

/**
 * La única línea que va impresa en la hoja (FR-042).
 *
 * Todo en un renglón y en un solo borde: el margen es sitio reservado, no
 * sitio libre, y dos líneas en dos bordes distintos obligan a girar la hoja
 * para leerla entera.
 *
 * El orden es el de las preguntas que uno se hace con la hoja en la mano:
 * de qué pedido es, si lleva algo que leer, qué hoja es, de qué material, y
 * por último de quién y de cuándo.
 *
 * Lo que no aporta se calla: decir "Hoja 1/1" en un pliego de una sola hoja
 * es ruido, y el ruido se deja de leer.
 */
export function lineaDeHoja(datos: DatosDeHoja): string {
  const partes: string[] = [soloImprimible(datos.codigo)];

  if (datos.tieneNota) partes.push("LLEVA NOTA");
  if (datos.deHojas > 1) partes.push(`Hoja ${datos.hoja}/${datos.deHojas}`);
  if (datos.deCopias > 1) partes.push(`Copia ${datos.copia}/${datos.deCopias}`);

  partes.push(soloImprimible(datos.acabado));
  partes.push(`${datos.stickers} ${datos.stickers === 1 ? "sticker" : "stickers"}`);

  // El nombre y el correo los escribe una persona: se limpian antes de
  // dibujarlos, campo a campo, para no tocar los separadores de la línea.
  const nombre = datos.nombre ? soloImprimible(datos.nombre) : "";
  const email = datos.email ? soloImprimible(datos.email) : "";
  if (nombre) partes.push(nombre);
  if (email) partes.push(email);

  partes.push(fechaDeTaller(datos.fechaPedido));

  return partes.join(SEPARADOR);
}

const SEPARADOR = " · ";

/**
 * Deja solo los caracteres que la tipografía del PDF sabe dibujar.
 *
 * Los nombres los escribe el cliente, y un emoji o un alfabeto que la
 * tipografía estándar no tiene hace que la generación del archivo reviente
 * entera. Vale más una hoja con el nombre algo recortado que un pedido que
 * no se puede imprimir.
 */
export function soloImprimible(texto: string): string {
  let limpio = "";

  for (const caracter of texto) {
    const codigo = caracter.codePointAt(0) ?? 0;
    const imprimible =
      (codigo >= 0x20 && codigo <= 0x7e) || (codigo >= 0xa0 && codigo <= 0xff);
    // Lo que no se puede dibujar deja un espacio en su sitio: quitarlo del
    // todo pegaría dos palabras que estaban separadas por un salto de línea.
    limpio += imprimible ? caracter : " ";
  }

  return limpio.replace(/\s{2,}/g, " ").trim();
}

function fechaDeTaller(fecha: Date): string {
  const dia = String(fecha.getDate()).padStart(2, "0");
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}/${fecha.getFullYear()}`;
}

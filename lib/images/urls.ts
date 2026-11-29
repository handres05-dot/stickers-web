// Constructores de URL de entrega de Cloudinary. Funciones puras: reciben
// el nombre de la nube (que no es secreto — va dentro de cada URL de
// imagen) y no leen variables de entorno, así que sirven igual en el
// servidor y en el navegador.

// SDD §5: 300 ppp, lo habitual para impresión láser a tamaño real.
export const PPP_PRODUCCION = 300;
const MM_POR_PULGADA = 25.4;

export function pixelesParaMm(mm: number, ppp = PPP_PRODUCCION): number {
  return Math.max(1, Math.ceil((mm / MM_POR_PULGADA) * ppp));
}

/**
 * El único tamaño al que se sirve una imagen para trabajarla en pantalla.
 *
 * Que sea **uno solo** es lo importante: la vista previa del editor y la
 * goma de borrar piden exactamente esta medida, así que Cloudinary genera
 * una única versión y el recorte con IA se paga una vez. Con dos tamaños
 * distintos se pagaba dos veces y la goma tardaba varios segundos en
 * abrir, porque la máquina volvía a recortar lo que ya había recortado.
 *
 * Antes salía del sticker más grande (6 cm). Desde que se puede llegar a un
 * A4 ya no: a 300 ppp un A4 pide 3.508 px, y trabajar a ese tamaño haría
 * lentos el quitafondos y la goma y gastaría más cuota. Con 1.500 px la
 * pantalla va sobrada, y la imprenta no usa esta versión: el PDF pide la
 * imagen original a su tamaño real. La única excepción es una imagen
 * retocada con la goma, que se guarda a este tamaño; da 300 ppp hasta unos
 * 12,7 cm, y por encima el paso 2 ya avisa de que le falta resolución.
 */
export const LADO_TRABAJO_PX = 1500;

/** Carpeta de Cloudinary donde se guardan los recortes hechos en el navegador. */
export const CARPETA_RECORTES = "recortes";

/**
 * ¿Esta imagen ya viene sin fondo de serie? Es el caso de los recortes que
 * hizo la IA en el navegador del cliente: pedirle a Cloudinary que vuelva
 * a quitar el fondo costaría cuota y podría comerse parte del dibujo.
 */
export function yaSinFondo(publicId: string): boolean {
  return publicId.startsWith(`${CARPETA_RECORTES}/`);
}

export type OpcionesPieza = {
  /** Lado de la pieza en milímetros, borde incluido (FR-007). */
  anchoMm: number;
  altoMm: number;
  /** Recorte de fondo aplicado (FR-002). */
  sinFondo: boolean;
  /** Grosor del borde blanco en milímetros (FR-029). 0 = sin borde. */
  bordeMm?: number;
  /** Color del borde en hexadecimal, sin "#". Blanco si se omite. */
  bordeHex?: string;
  /** Recorta el margen vacío alrededor del dibujo (FR-037). */
  sinMargenes?: boolean;
  /** Lado en píxeles del render. Si se omite, se calcula a PPP_PRODUCCION. */
  ladoPx?: number;
};

/**
 * URL de una pieza lista para mostrar o imprimir.
 *
 * El borde blanco se cuenta *dentro* del tamaño pedido: primero se encoge
 * la imagen lo que ocupará el borde y después se añade. Si no, un sticker
 * de 40 mm con 2 mm de borde acabaría midiendo 44 mm y no cabría donde el
 * empaquetado dijo que cabía.
 */
export function urlPieza(
  cloudName: string,
  publicId: string,
  opciones: OpcionesPieza,
): string {
  const bordeMm = opciones.bordeMm ?? 0;
  const ladoPx = opciones.ladoPx ?? pixelesParaMm(opciones.anchoMm);
  const altoPx = opciones.ladoPx
    ? Math.round((opciones.altoMm / opciones.anchoMm) * opciones.ladoPx)
    : pixelesParaMm(opciones.altoMm);

  const pxPorMm = ladoPx / opciones.anchoMm;
  const bordePx = Math.round(bordeMm * pxPorMm);
  const anchoInterior = Math.max(1, ladoPx - bordePx * 2);
  const altoInterior = Math.max(1, altoPx - bordePx * 2);

  const pasos = [
    // El recorte va primero: el borde se dibuja sobre la silueta ya
    // recortada, no sobre la foto entera.
    opciones.sinFondo && !yaSinFondo(publicId) ? "e_background_removal:fineedges_y" : "",
    // El recorte del margen va después de quitar el fondo (ya hay
    // transparencia que recortar) y antes de medir, que es lo que hace que
    // el dibujo ocupe de verdad los milímetros indicados.
    opciones.sinMargenes ? "e_trim" : "",
    `w_${anchoInterior},h_${altoInterior},c_limit`,
    bordePx > 0 ? `e_outline:outer:${bordePx}:0,co_rgb:${opciones.bordeHex ?? "ffffff"}` : "",
    "q_auto",
  ].filter(Boolean);

  return `https://res.cloudinary.com/${cloudName}/image/upload/${pasos.join("/")}/${publicId}.png`;
}

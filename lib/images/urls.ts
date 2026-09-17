// Constructores de URL de entrega de Cloudinary. Funciones puras: reciben
// el nombre de la nube (que no es secreto — va dentro de cada URL de
// imagen) y no leen variables de entorno, así que sirven igual en el
// servidor y en el navegador.

export const PPP_PRODUCCION = 250;
const MM_POR_PULGADA = 25.4;

export function pixelesParaMm(mm: number, ppp = PPP_PRODUCCION): number {
  return Math.max(1, Math.ceil((mm / MM_POR_PULGADA) * ppp));
}

export type OpcionesPieza = {
  /** Lado de la pieza en milímetros, borde incluido (FR-007). */
  anchoMm: number;
  altoMm: number;
  /** Recorte de fondo aplicado (FR-002). */
  sinFondo: boolean;
  /** Grosor del borde blanco en milímetros (FR-029). 0 = sin borde. */
  bordeMm?: number;
  /** Recorta el margen vacío alrededor del dibujo (FR-037). */
  sinMargenes?: boolean;
  /** Lado en píxeles del render. Si se omite, se calcula a 250 ppp. */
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
    opciones.sinFondo ? "e_background_removal:fineedges_y" : "",
    // El recorte del margen va después de quitar el fondo (ya hay
    // transparencia que recortar) y antes de medir, que es lo que hace que
    // el dibujo ocupe de verdad los milímetros indicados.
    opciones.sinMargenes ? "e_trim" : "",
    `w_${anchoInterior},h_${altoInterior},c_limit`,
    bordePx > 0 ? `e_outline:outer:${bordePx}:0,co_white` : "",
    "q_auto",
  ].filter(Boolean);

  return `https://res.cloudinary.com/${cloudName}/image/upload/${pasos.join("/")}/${publicId}.png`;
}

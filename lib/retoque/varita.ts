/**
 * La varita mágica: quitar el fondo pinchando en él (Julio, 29-11-2026).
 *
 * El recorte automático falla con imágenes que no tienen una figura clara
 * —un dibujo pixelado, una captura de pantalla, un fondo de papel— y deja
 * el fondo puesto. Entonces el cliente lo señala: pincha en el fondo y se
 * va la mancha de ese color que hay debajo del dedo.
 *
 * Es la misma varita de toda la vida: se extiende desde el píxel tocado a
 * los de al lado mientras se parezcan al **del principio**, no al vecino.
 * Comparar con el vecino parece mejor y es peor: en un fondo con degradado
 * la mancha se arrastraría píxel a píxel hasta comerse el dibujo entero.
 *
 * Aquí solo hay aritmética: qué píxeles se van y cuánto. Pintar es cosa
 * del `<canvas>`.
 */

export type Punto = { x: number; y: number };

/** Cuánto se puede parecer un píxel al del principio, en % de diferencia. */
export const TOLERANCIA_MIN = 2;
export const TOLERANCIA_MAX = 60;
export const TOLERANCIA_INICIAL = 15;

/**
 * El borde de la mancha se borra a medias.
 *
 * Un corte seco deja un halo del color del fondo alrededor del dibujo, y
 * ese halo se ve en el sticker impreso. Los píxeles que quedan justo fuera
 * de la tolerancia se borran en proporción a lo que se parecen, hasta el
 * doble de la tolerancia, que es donde ya no se parecen en nada.
 */
const MARGEN_BORDE = 2;

/**
 * Cuánto se borra cada píxel, de 0 (se queda) a 255 (se va del todo).
 *
 * `datos` es el RGBA que devuelve `getImageData`, cuatro bytes por píxel.
 */
export function mascaraDeVarita(
  datos: Uint8ClampedArray,
  ancho: number,
  alto: number,
  inicio: Punto,
  toleranciaPorCiento: number,
): Uint8Array {
  const borrado = new Uint8Array(ancho * alto);
  const x0 = Math.floor(inicio.x);
  const y0 = Math.floor(inicio.y);
  if (ancho <= 0 || alto <= 0 || x0 < 0 || y0 < 0 || x0 >= ancho || y0 >= alto) {
    return borrado;
  }

  // La tolerancia va en % de la diferencia máxima posible entre dos
  // colores (255 en un canal), para que el número del control signifique
  // lo mismo en cualquier imagen.
  const limite = (Math.max(0, toleranciaPorCiento) / 100) * 255;
  const limiteBorde = limite * MARGEN_BORDE;

  const semilla = (y0 * ancho + x0) * 4;
  const r0 = datos[semilla];
  const g0 = datos[semilla + 1];
  const b0 = datos[semilla + 2];
  const a0 = datos[semilla + 3];

  /** Diferencia con el color del principio: el canal que más se aleje. */
  const distancia = (i: number): number => {
    const p = i * 4;
    const a = datos[p + 3];
    // Lo ya transparente no tiene color que comparar: cuenta solo el
    // alfa. Sin esto, un fondo ya quitado parece negro y no se parece a
    // nada.
    if (a === 0 && a0 === 0) return 0;

    return Math.max(
      Math.abs(datos[p] - r0),
      Math.abs(datos[p + 1] - g0),
      Math.abs(datos[p + 2] - b0),
      Math.abs(a - a0),
    );
  };

  // Relleno por inundación con pila propia: la versión recursiva se queda
  // sin pila con una imagen de verdad.
  const visitado = new Uint8Array(ancho * alto);
  const pila: number[] = [y0 * ancho + x0];
  visitado[y0 * ancho + x0] = 1;

  while (pila.length > 0) {
    const i = pila.pop()!;
    const d = distancia(i);

    if (d > limite) {
      // Fuera de la mancha, pero pegado a ella: se borra a medias para no
      // dejar halo, y no sigue extendiéndose desde aquí.
      if (d < limiteBorde) {
        const parte = 1 - (d - limite) / (limiteBorde - limite || 1);
        borrado[i] = Math.max(borrado[i], Math.round(255 * parte));
      }
      continue;
    }

    borrado[i] = 255;

    const x = i % ancho;
    const y = (i - x) / ancho;

    if (x > 0 && !visitado[i - 1]) (visitado[i - 1] = 1), pila.push(i - 1);
    if (x < ancho - 1 && !visitado[i + 1]) (visitado[i + 1] = 1), pila.push(i + 1);
    if (y > 0 && !visitado[i - ancho]) (visitado[i - ancho] = 1), pila.push(i - ancho);
    if (y < alto - 1 && !visitado[i + ancho]) (visitado[i + ancho] = 1), pila.push(i + ancho);
  }

  return borrado;
}

/** Cuántos píxeles se lleva la varita. Sirve para avisar de un toque vacío. */
export function cuantosBorra(borrado: Uint8Array): number {
  let cuantos = 0;
  for (let i = 0; i < borrado.length; i += 1) if (borrado[i] > 0) cuantos += 1;
  return cuantos;
}

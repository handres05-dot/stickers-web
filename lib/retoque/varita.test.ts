import { describe, expect, it } from "vitest";
import {
  TOLERANCIA_INICIAL,
  cuantosBorra,
  mascaraDeVarita,
} from "./varita";

/**
 * La varita se prueba sobre imágenes hechas a mano, donde se sabe de
 * antemano qué es fondo y qué es dibujo: así se puede comprobar que no se
 * come el dibujo, que es el fallo que arruina un sticker.
 */

/** Una imagen RGBA que se pinta con una función. */
function imagen(
  ancho: number,
  alto: number,
  color: (x: number, y: number) => [number, number, number, number],
): Uint8ClampedArray {
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const [r, g, b, a] = color(x, y);
      const p = (y * ancho + x) * 4;
      datos[p] = r;
      datos[p + 1] = g;
      datos[p + 2] = b;
      datos[p + 3] = a;
    }
  }
  return datos;
}

const en = (borrado: Uint8Array, ancho: number, x: number, y: number) =>
  borrado[y * ancho + x];

describe("mascaraDeVarita", () => {
  it("se lleva el fondo liso y deja el dibujo entero", () => {
    // 40 × 40 de fondo blanco con un cuadrado rojo de 10 × 10 en medio.
    const dentro = (x: number, y: number) => x >= 15 && x < 25 && y >= 15 && y < 25;
    const datos = imagen(40, 40, (x, y) =>
      dentro(x, y) ? [220, 30, 30, 255] : [255, 255, 255, 255],
    );

    const borrado = mascaraDeVarita(datos, 40, 40, { x: 0, y: 0 }, TOLERANCIA_INICIAL);

    expect(en(borrado, 40, 0, 0)).toBe(255);
    expect(en(borrado, 40, 39, 39)).toBe(255);
    expect(en(borrado, 40, 14, 20)).toBe(255);
    // El dibujo no se toca.
    expect(en(borrado, 40, 20, 20)).toBe(0);
    expect(en(borrado, 40, 15, 15)).toBe(0);
  });

  it("no salta a otra mancha del mismo color que no esté pegada", () => {
    // Fondo blanco partido en dos por una banda negra de lado a lado.
    const datos = imagen(30, 30, (_x, y) =>
      y >= 14 && y < 16 ? [0, 0, 0, 255] : [255, 255, 255, 255],
    );

    const borrado = mascaraDeVarita(datos, 30, 30, { x: 5, y: 5 }, TOLERANCIA_INICIAL);

    expect(en(borrado, 30, 5, 5)).toBe(255);
    // La mitad de abajo es blanca igual, pero no se toca con la de arriba.
    expect(en(borrado, 30, 5, 25)).toBe(0);
  });

  it("borra a medias el borde, para no dejar halo", () => {
    // Una franja de transición entre el fondo y el dibujo, como la que
    // deja cualquier imagen con los bordes suavizados.
    const datos = imagen(20, 1, (x) => {
      if (x < 8) return [255, 255, 255, 255];
      if (x < 12) return [255 - (x - 7) * 25, 255 - (x - 7) * 25, 255, 255];
      return [0, 0, 255, 255];
    });

    const borrado = mascaraDeVarita(datos, 20, 1, { x: 0, y: 0 }, 10);

    expect(en(borrado, 20, 0, 0)).toBe(255);
    const transicion = en(borrado, 20, 9, 0);
    expect(transicion).toBeGreaterThan(0);
    expect(transicion).toBeLessThan(255);
    // Y el dibujo de verdad sigue intacto.
    expect(en(borrado, 20, 19, 0)).toBe(0);
  });

  it("en un fondo con degradado se lleva solo la franja que se parece", () => {
    // De blanco a negro de izquierda a derecha: no hay un «color de
    // fondo», así que la varita solo puede llevarse lo parecido a donde
    // se pinchó. Es la limitación que el cliente tiene que conocer.
    const datos = imagen(100, 10, (x) => {
      const v = Math.round((x / 99) * 255);
      return [v, v, v, 255];
    });

    const borrado = mascaraDeVarita(datos, 100, 10, { x: 0, y: 5 }, 10);

    expect(en(borrado, 100, 0, 5)).toBe(255);
    expect(en(borrado, 100, 5, 5)).toBe(255);
    // Al otro lado del degradado ya no se parece en nada.
    expect(en(borrado, 100, 99, 5)).toBe(0);
    // Y con más tolerancia se lleva más.
    const generosa = mascaraDeVarita(datos, 100, 10, { x: 0, y: 5 }, 40);
    expect(cuantosBorra(generosa)).toBeGreaterThan(cuantosBorra(borrado));
  });

  it("sigue el fondo que ya es transparente", () => {
    const datos = imagen(20, 20, (x, y) =>
      x >= 8 && x < 12 && y >= 8 && y < 12 ? [10, 200, 10, 255] : [0, 0, 0, 0],
    );

    const borrado = mascaraDeVarita(datos, 20, 20, { x: 1, y: 1 }, TOLERANCIA_INICIAL);

    expect(en(borrado, 20, 1, 1)).toBe(255);
    expect(en(borrado, 20, 19, 19)).toBe(255);
    expect(en(borrado, 20, 9, 9)).toBe(0);
  });

  it("un toque fuera de la imagen no borra nada", () => {
    const datos = imagen(10, 10, () => [255, 255, 255, 255]);

    expect(cuantosBorra(mascaraDeVarita(datos, 10, 10, { x: -3, y: 2 }, 20))).toBe(0);
    expect(cuantosBorra(mascaraDeVarita(datos, 10, 10, { x: 10, y: 2 }, 20))).toBe(0);
  });

  it("aguanta una imagen grande sin quedarse sin pila ni tardar", () => {
    // 1500 × 1500 es el lado de trabajo del editor: el caso peor es una
    // imagen entera de un solo color, que se recorre completa.
    const lado = 1500;
    const datos = imagen(lado, lado, () => [240, 240, 240, 255]);

    const empezo = Date.now();
    const borrado = mascaraDeVarita(datos, lado, lado, { x: 750, y: 750 }, 10);
    const tardo = Date.now() - empezo;

    expect(cuantosBorra(borrado)).toBe(lado * lado);
    // El objetivo de la tienda es que nada pase de 3 segundos.
    expect(tardo).toBeLessThan(3000);
  });
});

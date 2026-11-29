import { describe, expect, it } from "vitest";
import { quitarRestos } from "./restos";

/** Imagen transparente de `ancho × alto` con rectángulos opacos. */
function imagen(ancho: number, alto: number, rects: [number, number, number, number][]) {
  const rgba = new Uint8Array(ancho * alto * 4);
  for (const [x0, y0, w, h] of rects) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) rgba[(y * ancho + x) * 4 + 3] = 255;
    }
  }
  return rgba;
}
const alfa = (rgba: Uint8Array, ancho: number, x: number, y: number) => rgba[(y * ancho + x) * 4 + 3];

describe("quitarRestos", () => {
  it("no toca una imagen con una sola figura", () => {
    const rgba = imagen(200, 200, [[50, 50, 100, 100]]);
    expect(quitarRestos(rgba, 200, 200)).toEqual({ trozos: 1, borrados: 0, pixelesBorrados: 0 });
  });

  it("borra una mancha pequeña y lejana", () => {
    const rgba = imagen(200, 200, [[50, 50, 100, 100], [5, 5, 6, 6]]);
    const r = quitarRestos(rgba, 200, 200);
    expect(r.borrados).toBe(1);
    expect(alfa(rgba, 200, 7, 7)).toBe(0);
    expect(alfa(rgba, 200, 100, 100)).toBe(255);
  });

  it("conserva un trozo pequeño pegado a la figura (el punto de una i)", () => {
    const rgba = imagen(200, 200, [[50, 50, 100, 100], [95, 42, 6, 6]]);
    const r = quitarRestos(rgba, 200, 200);
    expect(r.borrados).toBe(0);
    expect(alfa(rgba, 200, 97, 44)).toBe(255);
  });

  it("conserva un trozo grande aunque esté lejos (otra parte del dibujo)", () => {
    const rgba = imagen(300, 200, [[10, 50, 100, 100], [200, 60, 60, 60]]);
    const r = quitarRestos(rgba, 300, 200);
    expect(r.borrados).toBe(0);
    expect(alfa(rgba, 300, 220, 80)).toBe(255);
  });

  it("borra la neblina casi transparente lejos del dibujo", () => {
    const rgba = imagen(200, 200, [[50, 50, 100, 100]]);
    rgba[(10 * 200 + 10) * 4 + 3] = 10;
    const r = quitarRestos(rgba, 200, 200);
    expect(r.pixelesBorrados).toBe(1);
    expect(alfa(rgba, 200, 10, 10)).toBe(0);
  });

  it("respeta el borde suave del dibujo", () => {
    const rgba = imagen(200, 200, [[50, 50, 100, 100]]);
    rgba[(100 * 200 + 151) * 4 + 3] = 10;
    quitarRestos(rgba, 200, 200);
    expect(alfa(rgba, 200, 151, 100)).toBe(10);
  });

  it("borra un trozo mediano lejano (un 10 % de la figura)", () => {
    // 100×100 = 10 000 px de figura; la mancha, 30×30 = 900 px.
    const rgba = imagen(300, 200, [[10, 50, 100, 100], [220, 10, 30, 30]]);
    const r = quitarRestos(rgba, 300, 200);
    expect(r.borrados).toBe(1);
    expect(alfa(rgba, 300, 230, 20)).toBe(0);
  });

  it("borra una mancha grande pero difuminada (el caso del café)", () => {
    const rgba = imagen(300, 200, [[10, 50, 100, 100]]);
    for (let y = 10; y < 70; y++) {
      for (let x = 200; x < 260; x++) rgba[(y * 300 + x) * 4 + 3] = 120;
    }
    const r = quitarRestos(rgba, 300, 200);
    expect(r.borrados).toBe(1);
    expect(alfa(rgba, 300, 230, 40)).toBe(0);
    expect(alfa(rgba, 300, 60, 100)).toBe(255);
  });
});

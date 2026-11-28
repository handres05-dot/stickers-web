import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  mascaraNitida,
  medidaDeSalida,
  prepararEntrada,
  proporcionDibujo,
  rellenarHuecos,
} from "./mascara";

describe("prepararEntrada", () => {
  it("separa los canales y los centra en cero", () => {
    // 2×2: rojo, verde, azul, blanco
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255,
    ]);
    const x = prepararEntrada(rgba, 2);
    expect(Array.from(x.slice(0, 4))).toEqual([0.5, -0.5, -0.5, 0.5]);
    expect(Array.from(x.slice(4, 8))).toEqual([-0.5, 0.5, -0.5, 0.5]);
    expect(Array.from(x.slice(8, 12))).toEqual([-0.5, -0.5, 0.5, 0.5]);
  });

  it("reutiliza el destino si tiene la medida justa", () => {
    const destino = new Float32Array(12);
    expect(prepararEntrada(new Uint8ClampedArray(16), 2, destino)).toBe(destino);
  });

  it("rechaza píxeles que no cuadran con el lado", () => {
    expect(() => prepararEntrada(new Uint8ClampedArray(12), 2)).toThrow();
  });
});

describe("mascaraNitida", () => {
  it("deja fondo transparente y dibujo opaco, sin medias tintas en los extremos", () => {
    const alfa = mascaraNitida([0, 0.1, 0.25, 0.75, 0.9, 1]);
    expect(Array.from(alfa)).toEqual([0, 0, 0, 255, 255, 255]);
  });

  it("no depende del rango en que venga la salida del modelo", () => {
    const a = mascaraNitida([0, 0.5, 1]);
    const b = mascaraNitida([-3, 2, 7]);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it("si la salida es plana no recorta nada", () => {
    expect(Array.from(mascaraNitida([0.4, 0.4, 0.4]))).toEqual([255, 255, 255]);
  });

  it("nunca sale de 0..255 y respeta el orden", () => {
    fc.assert(
      fc.property(fc.array(fc.float({ noNaN: true, min: -10, max: 10 }), { minLength: 2, maxLength: 200 }), (v) => {
        const alfa = mascaraNitida(v);
        for (let i = 0; i < v.length; i++) {
          for (let j = 0; j < v.length; j++) {
            if (v[i] < v[j]) expect(alfa[i]).toBeLessThanOrEqual(alfa[j]);
          }
        }
      }),
    );
  });
});

describe("proporcionDibujo", () => {
  it("cuenta la parte opaca", () => {
    expect(proporcionDibujo(new Uint8ClampedArray([0, 255, 255, 0]))).toBe(0.5);
    expect(proporcionDibujo([])).toBe(0);
  });
});

describe("medidaDeSalida", () => {
  it("deja igual lo que ya cabe", () => {
    expect(medidaDeSalida(800, 600, 2048)).toEqual({ ancho: 800, alto: 600 });
  });
  it("reduce por el lado largo conservando la proporción", () => {
    expect(medidaDeSalida(4000, 3000, 2000)).toEqual({ ancho: 2000, alto: 1500 });
    expect(medidaDeSalida(1000, 5000, 2500)).toEqual({ ancho: 500, alto: 2500 });
  });
});

describe("rellenarHuecos", () => {
  it("rellena un hueco rodeado de dibujo y respeta el fondo que toca el borde", () => {
    // 5×5: un anillo opaco con un hueco en el centro; el marco es fondo.
    const o = 255;
    const alfa = new Uint8ClampedArray([
      0, 0, 0, 0, 0,
      0, o, o, o, 0,
      0, o, 0, o, 0,
      0, o, o, o, 0,
      0, 0, 0, 0, 0,
    ]);
    const r = rellenarHuecos(alfa, 5, 5);
    expect(r[12]).toBe(255);
    expect(r[0]).toBe(0);
    expect(r[24]).toBe(0);
  });

  it("no toca un hueco abierto hacia fuera", () => {
    const o = 255;
    const alfa = new Uint8ClampedArray([
      o, 0, o,
      o, 0, o,
      o, o, o,
    ]);
    expect(Array.from(rellenarHuecos(alfa, 3, 3))).toEqual(Array.from(alfa));
  });
});

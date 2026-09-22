import { describe, expect, it } from "vitest";
import { avisoDeTroquel } from "./aviso";

/**
 * Convierte un dibujito de texto en píxeles RGBA, como los que salen de un
 * `<canvas>`. `#` es dibujo opaco y `.` es transparente.
 */
function pixeles(filas: string[]): {
  rgba: Uint8ClampedArray;
  ancho: number;
  alto: number;
} {
  const alto = filas.length;
  const ancho = filas[0].length;
  const rgba = new Uint8ClampedArray(ancho * alto * 4);

  filas.forEach((fila, y) => {
    [...fila].forEach((caracter, x) => {
      const i = (y * ancho + x) * 4;
      const opaco = caracter === "#";
      rgba[i] = 0;
      rgba[i + 1] = 0;
      rgba[i + 2] = 0;
      rgba[i + 3] = opaco ? 255 : 0;
    });
  });

  return { rgba, ancho, alto };
}

/** Una mancha de 4x4 en las columnas indicadas, sobre una rejilla de 20x20. */
function dosManchas(primeraX: number, segundaX: number): string[] {
  return Array.from({ length: 20 }, (_, y) => {
    if (y < 8 || y > 11) return ".".repeat(20);

    return Array.from({ length: 20 }, (_, x) => {
      const enPrimera = x >= primeraX && x < primeraX + 4;
      const enSegunda = x >= segundaX && x < segundaX + 4;
      return enPrimera || enSegunda ? "#" : ".";
    }).join("");
  });
}

describe("aviso de troquel", () => {
  it("un dibujo de una pieza no avisa de nada", () => {
    const { rgba, ancho, alto } = pixeles(dosManchas(8, 8));

    expect(avisoDeTroquel(rgba, ancho, alto, 20, 20)).toBeNull();
  });

  // Este es el caso que justifica toda la función: si el cliente borra por
  // el medio, producción se rinde y corta un rectángulo. Sin este aviso se
  // enteraría al abrir el paquete.
  it("si el dibujo queda partido, lo dice y cuenta los trozos", () => {
    const { rgba, ancho, alto } = pixeles(dosManchas(2, 12));
    const aviso = avisoDeTroquel(rgba, ancho, alto, 20, 20)!;

    expect(aviso.clase).toBe("partido");
    expect(aviso.trozos).toBe(2);
    expect(aviso.mensaje).toContain("2");
    expect(aviso.mensaje.toLowerCase()).toContain("cuadrado");
  });

  // Y este es el que evita que el aviso se vuelva un pesado: el milímetro
  // de separación del corte une lo que está casi tocándose, así que dos
  // trozos muy juntos salen de una pieza y no hay nada que avisar.
  it("dos trozos casi pegados no son un problema: el corte los une", () => {
    const { rgba, ancho, alto } = pixeles(dosManchas(2, 7));

    expect(avisoDeTroquel(rgba, ancho, alto, 20, 20)).toBeNull();
  });

  // El mismo hueco en píxeles es más o menos milímetros según lo grande
  // que sea el sticker, y el milímetro de corte no cambia.
  it("el mismo hueco se cierra en un sticker pequeño y no en uno grande", () => {
    const { rgba, ancho, alto } = pixeles(dosManchas(2, 12));

    expect(avisoDeTroquel(rgba, ancho, alto, 5, 5)).toBeNull();
    expect(avisoDeTroquel(rgba, ancho, alto, 20, 20)?.clase).toBe("partido");
  });

  it("si no queda nada, lo dice con otras palabras", () => {
    const { rgba, ancho, alto } = pixeles(Array.from({ length: 20 }, () => ".".repeat(20)));
    const aviso = avisoDeTroquel(rgba, ancho, alto, 20, 20)!;

    expect(aviso.clase).toBe("vacio");
    expect(aviso.trozos).toBe(0);
  });

  it("no revienta con una imagen de un solo píxel", () => {
    const { rgba, ancho, alto } = pixeles(["#"]);

    expect(() => avisoDeTroquel(rgba, ancho, alto, 20, 20)).not.toThrow();
  });
});

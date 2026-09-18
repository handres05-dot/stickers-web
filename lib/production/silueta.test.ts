import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  contornoExterior,
  dilatar,
  mascaraDeAlfa,
  rellenar,
  simplificar,
  trozosSueltos,
  type Mascara,
  type Punto,
} from "./silueta";

/** Dibuja una máscara a partir de un dibujito de texto, para poder leerla. */
function mascara(filas: string[]): Mascara {
  const alto = filas.length;
  const ancho = filas[0].length;
  const datos = new Uint8Array(ancho * alto);

  filas.forEach((fila, y) => {
    [...fila].forEach((caracter, x) => {
      datos[y * ancho + x] = caracter === "#" ? 1 : 0;
    });
  });

  return { ancho, alto, datos };
}

function contar(m: Mascara): number {
  return m.datos.reduce((total, v) => total + v, 0);
}

describe("máscara a partir de la transparencia", () => {
  it("lo opaco es dibujo y lo transparente no", () => {
    // Dos píxeles: el primero opaco, el segundo del todo transparente.
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 0]);
    const m = mascaraDeAlfa(rgba, 2, 1);

    expect([...m.datos]).toEqual([1, 0]);
  });

  // Los bordes de un recorte quedan medio transparentes. Si contaran como
  // dibujo, el corte iría por fuera de una niebla que no se ve impresa.
  it("un borde casi transparente no cuenta como dibujo", () => {
    const rgba = new Uint8Array([0, 0, 0, 10, 0, 0, 0, 200]);
    const m = mascaraDeAlfa(rgba, 2, 1);

    expect([...m.datos]).toEqual([0, 1]);
  });
});

describe("engordar la silueta", () => {
  it("un punto suelto se convierte en una mancha redonda", () => {
    const m = mascara([
      ".....",
      ".....",
      "..#..",
      ".....",
      ".....",
    ]);

    const gordo = dilatar(m, 1);

    expect(contar(gordo)).toBeGreaterThan(1);
    // El centro sigue estando, y sus cuatro vecinos también.
    expect(gordo.datos[2 * 5 + 2]).toBe(1);
    expect(gordo.datos[1 * 5 + 2]).toBe(1);
    expect(gordo.datos[3 * 5 + 2]).toBe(1);
    expect(gordo.datos[2 * 5 + 1]).toBe(1);
    expect(gordo.datos[2 * 5 + 3]).toBe(1);
  });

  it("nunca encoge: lo que era dibujo sigue siéndolo", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1 }), { minLength: 36, maxLength: 36 }),
        fc.integer({ min: 0, max: 3 }),
        (celdas, radio) => {
          const m: Mascara = { ancho: 6, alto: 6, datos: Uint8Array.from(celdas) };
          const gordo = dilatar(m, radio);

          for (let i = 0; i < m.datos.length; i++) {
            if (m.datos[i] === 1) expect(gordo.datos[i]).toBe(1);
          }
          expect(contar(gordo)).toBeGreaterThanOrEqual(contar(m));
        },
      ),
    );
  });

  it("con radio cero no toca nada", () => {
    const m = mascara(["..#..", ".###.", "..#.."]);
    expect(dilatar(m, 0)).toEqual(m);
  });

  // Lo que convierte una "i" en una sola pieza en vez de dos.
  it("junta dos trozos que estaban cerca", () => {
    const m = mascara([
      ".........",
      "..#...#..",
      ".........",
    ]);

    expect(trozosSueltos(m)).toBe(2);
    expect(trozosSueltos(dilatar(m, 2))).toBe(1);
  });
});

describe("contorno exterior", () => {
  it("rodea un cuadrado por su borde", () => {
    const m = mascara([
      ".....",
      ".###.",
      ".###.",
      ".###.",
      ".....",
    ]);

    const contorno = contornoExterior(m)!;

    expect(contorno).not.toBeNull();
    // Solo pasa por píxeles que son dibujo.
    for (const punto of contorno) {
      expect(m.datos[punto.y * m.ancho + punto.x]).toBe(1);
    }
    // Y no se mete por el centro.
    expect(contorno.some((p) => p.x === 2 && p.y === 2)).toBe(false);
  });

  it("no devuelve nada si no hay dibujo", () => {
    expect(contornoExterior(mascara(["...", "..."]))).toBeNull();
  });

  it("aguanta un píxel solo sin quedarse dando vueltas", () => {
    const contorno = contornoExterior(mascara(["...", ".#.", "..."]));
    expect(contorno).toEqual([{ x: 1, y: 1 }]);
  });

  it("nunca se sale de la imagen", () => {
    const m = mascara([
      "###",
      "###",
      "###",
    ]);

    for (const punto of contornoExterior(m)!) {
      expect(punto.x).toBeGreaterThanOrEqual(0);
      expect(punto.y).toBeGreaterThanOrEqual(0);
      expect(punto.x).toBeLessThan(m.ancho);
      expect(punto.y).toBeLessThan(m.alto);
    }
  });
});

describe("simplificar el contorno", () => {
  /**
   * Un contorno en bruto trae un punto por píxel: miles. El plóter con
   * miles de puntos va a tirones y el corte sale facetado.
   */
  it("una recta se queda en sus dos extremos", () => {
    const recta: Punto[] = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 0 }));
    expect(simplificar(recta, 0.5)).toEqual([
      { x: 0, y: 0 },
      { x: 19, y: 0 },
    ]);
  });

  it("una esquina de verdad no se pierde", () => {
    const esquina: Punto[] = [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 10 },
    ];

    const simple = simplificar(esquina, 0.5);
    expect(simple).toContainEqual({ x: 10, y: 0 });
    expect(simple.length).toBeLessThan(esquina.length);
  });

  it("nunca inventa puntos ni cambia los extremos", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            x: fc.integer({ min: 0, max: 200 }),
            y: fc.integer({ min: 0, max: 200 }),
          }),
          { minLength: 2, maxLength: 60 },
        ),
        fc.double({ min: 0.1, max: 5, noNaN: true }),
        (puntos, tolerancia) => {
          const simple = simplificar(puntos, tolerancia);

          expect(simple.length).toBeLessThanOrEqual(puntos.length);
          expect(simple[0]).toEqual(puntos[0]);
          expect(simple[simple.length - 1]).toEqual(puntos[puntos.length - 1]);
          for (const punto of simple) expect(puntos).toContainEqual(punto);
        },
      ),
    );
  });
});

describe("dejar sitio alrededor antes de engordar", () => {
  /**
   * El caso que lo motiva: un dibujo que llega al filo de su imagen —una
   * foto recortada por los hombros—. Sin sitio alrededor, el milímetro de
   * separación no tiene hacia dónde crecer y ahí la cuchilla pasa pegada al
   * dibujo, mientras que por los otros lados sí hay margen. El corte sale
   * descentrado.
   */
  it("crece por los cuatro lados y deja el dibujo en medio", () => {
    const mascara = { ancho: 2, alto: 2, datos: new Uint8Array([1, 1, 1, 1]) };
    const conSitio = rellenar(mascara, 3);

    expect(conSitio.ancho).toBe(8);
    expect(conSitio.alto).toBe(8);
    expect(conSitio.datos.reduce((n, v) => n + v, 0)).toBe(4);

    // Las cuatro esquinas del original, ahora a tres de distancia del borde.
    expect(conSitio.datos[3 * 8 + 3]).toBe(1);
    expect(conSitio.datos[4 * 8 + 4]).toBe(1);
    // Y todo el marco, vacío.
    expect(conSitio.datos[0]).toBe(0);
    expect(conSitio.datos[conSitio.datos.length - 1]).toBe(0);
  });

  it("con borde cero devuelve lo mismo", () => {
    const mascara = { ancho: 2, alto: 2, datos: new Uint8Array([1, 0, 0, 1]) };
    expect(rellenar(mascara, 0)).toEqual(mascara);
  });

  // Lo que de verdad importa: con sitio alrededor, un dibujo que ocupa toda
  // la imagen puede salirse de ella al engordar, que es justo el milímetro
  // de separación que hay que dejarle.
  it("deja que la silueta se salga de la imagen original", () => {
    const lleno = { ancho: 10, alto: 10, datos: new Uint8Array(100).fill(1) };
    const engordada = dilatar(rellenar(lleno, 4), 4);

    const contorno = contornoExterior(engordada);
    expect(contorno).not.toBeNull();

    const xs = contorno!.map((p) => p.x);
    const ys = contorno!.map((p) => p.y);

    // En coordenadas del original (restando el relleno), el contorno se
    // sale por los cuatro lados.
    expect(Math.min(...xs) - 4).toBeLessThan(0);
    expect(Math.min(...ys) - 4).toBeLessThan(0);
    expect(Math.max(...xs) - 4).toBeGreaterThan(9);
    expect(Math.max(...ys) - 4).toBeGreaterThan(9);
  });
});

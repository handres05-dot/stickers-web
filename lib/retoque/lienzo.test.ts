import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  GOMA_MAX_MM,
  GOMA_MIN_MM,
  LADO_TRABAJO_PX,
  medidaDeTrabajo,
  puntoEnLienzo,
  radioEnPixeles,
  recuadroContenido,
} from "./lienzo";
import { pixelesParaMm } from "@/lib/images/urls";
import { LADO_MAX_MM } from "@/lib/piezas/limites";

describe("el tamaño al que se trabaja", () => {
  // Es el mismo tamaño al que se sirve la vista previa, y de ahí sale que
  // la goma abra al instante y que el recorte con IA se pague una sola
  // vez. Lo que no puede pasar nunca es que se quede por debajo de lo que
  // necesita la imprenta para el sticker más grande.
  it("da de sobra para imprimir el sticker más grande a 250 ppp", () => {
    expect(LADO_TRABAJO_PX).toBeGreaterThanOrEqual(pixelesParaMm(LADO_MAX_MM));
  });

  // Y tampoco de más: cada píxel que sobra es peso que el cliente se
  // descarga en el móvil para que la impresora lo tire.
  it("no se pasa del doble de lo que hace falta", () => {
    expect(LADO_TRABAJO_PX).toBeLessThanOrEqual(pixelesParaMm(LADO_MAX_MM) * 2);
  });
});

describe("medida del lienzo de trabajo", () => {
  // Un sticker no pasa de 60 mm y a 250 ppp eso son 591 px. Ampliar una
  // imagen pequeña no añade ni un detalle y multiplica la memoria.
  it("una imagen pequeña se queda como está", () => {
    expect(medidaDeTrabajo(300, 200)).toEqual({ ancho: 300, alto: 200 });
  });

  it("una imagen grande baja hasta el tope por su lado largo", () => {
    expect(medidaDeTrabajo(4000, 2000, 1500)).toEqual({ ancho: 1500, alto: 750 });
  });

  it("vertical: el tope lo marca el alto", () => {
    expect(medidaDeTrabajo(2000, 4000, 1500)).toEqual({ ancho: 750, alto: 1500 });
  });

  it("nunca devuelve cero, aunque la imagen sea un hilo", () => {
    const medida = medidaDeTrabajo(5000, 1, 1500);
    expect(medida.ancho).toBe(1500);
    expect(medida.alto).toBe(1);
  });

  it("propiedad: enteros, nunca por encima del tope, proporción conservada", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30_000 }),
        fc.integer({ min: 1, max: 30_000 }),
        (ancho, alto) => {
          const medida = medidaDeTrabajo(ancho, alto);

          expect(Number.isInteger(medida.ancho)).toBe(true);
          expect(Number.isInteger(medida.alto)).toBe(true);
          expect(medida.ancho).toBeGreaterThanOrEqual(1);
          expect(medida.alto).toBeGreaterThanOrEqual(1);
          expect(Math.max(medida.ancho, medida.alto)).toBeLessThanOrEqual(
            LADO_TRABAJO_PX,
          );

          // La proporción se conserva salvo el redondeo a píxel entero.
          const escala = Math.min(1, LADO_TRABAJO_PX / Math.max(ancho, alto));
          expect(Math.abs(medida.ancho - ancho * escala)).toBeLessThanOrEqual(1);
          expect(Math.abs(medida.alto - alto * escala)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });
});

describe("dónde queda la imagen dentro de su hueco", () => {
  it("cuadrada en hueco cuadrado: lo llena entero", () => {
    expect(
      recuadroContenido({ ancho: 400, alto: 400 }, { ancho: 100, alto: 100 }),
    ).toEqual({ izquierda: 0, arriba: 0, ancho: 400, alto: 400 });
  });

  it("apaisada en hueco cuadrado: barras arriba y abajo", () => {
    expect(
      recuadroContenido({ ancho: 400, alto: 400 }, { ancho: 200, alto: 100 }),
    ).toEqual({ izquierda: 0, arriba: 100, ancho: 400, alto: 200 });
  });

  it("vertical en hueco cuadrado: barras a los lados", () => {
    expect(
      recuadroContenido({ ancho: 400, alto: 400 }, { ancho: 100, alto: 200 }),
    ).toEqual({ izquierda: 100, arriba: 0, ancho: 200, alto: 400 });
  });

  // Pasa de verdad: el ResizeObserver dispara antes de que la imagen cargue.
  it("sin medidas todavía, no inventa un recuadro", () => {
    expect(
      recuadroContenido({ ancho: 0, alto: 400 }, { ancho: 100, alto: 100 }),
    ).toBeNull();
    expect(
      recuadroContenido({ ancho: 400, alto: 400 }, { ancho: 100, alto: 0 }),
    ).toBeNull();
  });

  it("propiedad: siempre cabe en el hueco y queda centrado", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2000 }),
        fc.integer({ min: 1, max: 2000 }),
        fc.integer({ min: 1, max: 5000 }),
        fc.integer({ min: 1, max: 5000 }),
        (cajaAncho, cajaAlto, natAncho, natAlto) => {
          const r = recuadroContenido(
            { ancho: cajaAncho, alto: cajaAlto },
            { ancho: natAncho, alto: natAlto },
          )!;

          expect(r.ancho).toBeLessThanOrEqual(cajaAncho + 0.001);
          expect(r.alto).toBeLessThanOrEqual(cajaAlto + 0.001);
          expect(r.izquierda).toBeGreaterThanOrEqual(-0.001);
          expect(r.arriba).toBeGreaterThanOrEqual(-0.001);
          // Centrado: lo que sobra por un lado sobra igual por el otro.
          expect(r.izquierda * 2 + r.ancho).toBeCloseTo(cajaAncho, 6);
          expect(r.arriba * 2 + r.alto).toBeCloseTo(cajaAlto, 6);
        },
      ),
    );
  });
});

describe("del dedo en la pantalla al píxel de la imagen", () => {
  const recuadro = { izquierda: 50, arriba: 0, ancho: 300, alto: 400 };
  const medida = { ancho: 600, alto: 800 };

  it("el centro del dibujo es el centro de la imagen", () => {
    expect(puntoEnLienzo({ x: 200, y: 200 }, recuadro, medida)).toEqual({
      x: 300,
      y: 400,
    });
  });

  it("la esquina de arriba a la izquierda es el origen", () => {
    expect(puntoEnLienzo({ x: 50, y: 0 }, recuadro, medida)).toEqual({ x: 0, y: 0 });
  });

  // Este es el fallo clásico: tocar la barra vacía y que la goma pinte en
  // el borde del dibujo como si el dedo estuviera ahí.
  it("tocar la barra de fuera no borra nada", () => {
    expect(puntoEnLienzo({ x: 10, y: 200 }, recuadro, medida)).toBeNull();
    expect(puntoEnLienzo({ x: 390, y: 200 }, recuadro, medida)).toBeNull();
  });

  it("propiedad: lo que cae dentro del dibujo cae dentro de la imagen", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (fx, fy) => {
          const punto = puntoEnLienzo(
            {
              x: recuadro.izquierda + fx * recuadro.ancho,
              y: recuadro.arriba + fy * recuadro.alto,
            },
            recuadro,
            medida,
          )!;

          expect(punto.x).toBeGreaterThanOrEqual(0);
          expect(punto.y).toBeGreaterThanOrEqual(0);
          expect(punto.x).toBeLessThanOrEqual(medida.ancho);
          expect(punto.y).toBeLessThanOrEqual(medida.alto);
        },
      ),
    );
  });
});

describe("tamaño de la goma", () => {
  // La goma se mide en milímetros del sticker impreso, no en píxeles de
  // pantalla: el cliente piensa en lo que va a recibir (constitución XIV).
  it("una goma de 4 mm en un sticker de 40 mm deja un trazo de 100 px", () => {
    // 4 mm de trazo sobre 40 mm dibujados en 1000 px son 100 px de grueso,
    // o sea 50 px de radio.
    expect(radioEnPixeles(4, 40, 1000)).toBe(50);
  });

  it("nunca baja de un píxel, o no borraría nada", () => {
    expect(radioEnPixeles(GOMA_MIN_MM, 60, 20)).toBeGreaterThanOrEqual(1);
  });

  it("propiedad: una goma más grande nunca borra menos", () => {
    fc.assert(
      fc.property(
        fc.double({ min: GOMA_MIN_MM, max: GOMA_MAX_MM, noNaN: true }),
        fc.double({ min: GOMA_MIN_MM, max: GOMA_MAX_MM, noNaN: true }),
        fc.integer({ min: 20, max: 60 }),
        fc.integer({ min: 100, max: 1500 }),
        (a, b, ladoMm, ladoPx) => {
          const menor = Math.min(a, b);
          const mayor = Math.max(a, b);

          expect(radioEnPixeles(mayor, ladoMm, ladoPx)).toBeGreaterThanOrEqual(
            radioEnPixeles(menor, ladoMm, ladoPx),
          );
        },
      ),
    );
  });
});

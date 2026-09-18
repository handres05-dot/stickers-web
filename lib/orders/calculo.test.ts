import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { avisoDeResolucion, calcularPliego, type DisenoCalculable } from "./calculo";
import { PPP_PRODUCCION } from "@/lib/images/urls";
import type { Tramo } from "@/lib/pricing";

const TRAMO_UNICO: Tramo[] = [{ desdeStickers: 1, precioPorCopiaCents: 500 }];

const ESCALONES: Tramo[] = [
  { desdeStickers: 1, precioPorCopiaCents: 500 },
  { desdeStickers: 21, precioPorCopiaCents: 400 },
  { desdeStickers: 51, precioPorCopiaCents: 300 },
];

function diseno(parcial: Partial<DisenoCalculable> = {}): DisenoCalculable {
  return { id: "a", anchoMm: 40, altoMm: 40, copias: 4, ...parcial };
}

describe("cálculo de un pliego", () => {
  it("un pliego vacío no cuesta nada ni ocupa hojas", () => {
    const calculo = calcularPliego([], { tramos: TRAMO_UNICO, copiasCompletas: 1 });

    expect(calculo.hojas).toHaveLength(0);
    expect(calculo.stickersTotales).toBe(0);
    expect(calculo.precioCents).toBe(0);
  });

  it("cobra el número de stickers colocados por el precio de su tramo", () => {
    const calculo = calcularPliego([diseno({ copias: 10 })], {
      tramos: TRAMO_UNICO,
      copiasCompletas: 1,
    });

    expect(calculo.stickersPorJuego).toBe(10);
    expect(calculo.precioPorCopiaCents).toBe(500);
    expect(calculo.precioCents).toBe(10 * 500);
  });

  it("multiplica por las copias completas del pliego (FR-011)", () => {
    const uno = calcularPliego([diseno({ copias: 6 })], {
      tramos: TRAMO_UNICO,
      copiasCompletas: 1,
    });
    const tres = calcularPliego([diseno({ copias: 6 })], {
      tramos: TRAMO_UNICO,
      copiasCompletas: 3,
    });

    expect(tres.precioCents).toBe(uno.precioCents * 3);
    expect(tres.stickersTotales).toBe(uno.stickersTotales * 3);
  });

  // FR-015: manda el escalón de la hoja más llena, que es la que marca
  // cuánto se aprovecha la impresión.
  it("aplica el tramo que corresponde a la hoja más llena", () => {
    const pocos = calcularPliego([diseno({ copias: 10 })], {
      tramos: ESCALONES,
      copiasCompletas: 1,
    });
    const muchos = calcularPliego([diseno({ copias: 30 })], {
      tramos: ESCALONES,
      copiasCompletas: 1,
    });

    expect(pocos.precioPorCopiaCents).toBe(500);
    expect(muchos.precioPorCopiaCents).toBe(400);
  });

  it("solo cobra lo que de verdad cabe, y dice qué se quedó fuera (FR-038)", () => {
    const calculo = calcularPliego([diseno({ copias: 500 })], {
      tramos: TRAMO_UNICO,
      copiasCompletas: 1,
      maxHojas: 1,
    });

    expect(calculo.hojas).toHaveLength(1);
    expect(calculo.stickersPorJuego).toBeLessThan(500);
    expect(calculo.stickersPorJuego).toBe(calculo.hojas[0].colocadas.length);
    expect(calculo.sinColocar.a).toBe(500 - calculo.stickersPorJuego);
  });

  it("no acepta un número de copias completas que no tenga sentido", () => {
    expect(() =>
      calcularPliego([diseno()], { tramos: TRAMO_UNICO, copiasCompletas: 0 }),
    ).toThrow();
    expect(() =>
      calcularPliego([diseno()], { tramos: TRAMO_UNICO, copiasCompletas: 2.5 }),
    ).toThrow();
  });

  // Esta es la propiedad que protege el dinero: el importe siempre sale de
  // multiplicar tres cosas que se pueden comprobar a mano.
  it("el importe siempre cuadra con stickers × precio × copias", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.string({ minLength: 1, maxLength: 6 }),
            anchoMm: fc.integer({ min: 20, max: 60 }),
            altoMm: fc.integer({ min: 20, max: 60 }),
            copias: fc.integer({ min: 1, max: 30 }),
          }),
          { maxLength: 5 },
        ),
        fc.integer({ min: 1, max: 10 }),
        (disenos, copiasCompletas) => {
          const unicos = [...new Map(disenos.map((d) => [d.id, d])).values()];
          const calculo = calcularPliego(unicos, {
            tramos: ESCALONES,
            copiasCompletas,
          });

          expect(calculo.precioCents).toBe(
            calculo.precioPorCopiaCents * calculo.stickersPorJuego * copiasCompletas,
          );
          expect(calculo.stickersTotales).toBe(calculo.stickersPorJuego * copiasCompletas);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("nunca coloca más copias de las pedidas", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 20, max: 60 }),
        (copias, lado) => {
          const calculo = calcularPliego([diseno({ copias, anchoMm: lado, altoMm: lado })], {
            tramos: TRAMO_UNICO,
            copiasCompletas: 1,
          });
          expect(calculo.colocadasPorDiseno.a).toBeLessThanOrEqual(copias);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe("aviso de resolución (FR-039)", () => {
  it("no avisa cuando la imagen da de sobra", () => {
    // 40 mm a 250 ppp son 394 px; con 1200 px va sobrada.
    expect(
      avisoDeResolucion({ anchoPx: 1200, altoPx: 1200, anchoMm: 40, altoMm: 40 }),
    ).toBeNull();
  });

  it("avisa y dice hasta qué medida aguanta bien", () => {
    // 300 px son 30,48 mm a 250 ppp: a 40 mm se queda corta.
    const aviso = avisoDeResolucion({
      anchoPx: 300,
      altoPx: 300,
      anchoMm: 40,
      altoMm: 40,
    });

    expect(aviso).not.toBeNull();
    expect(aviso?.ladoActualMm).toBe(40);
    expect(aviso?.ladoMaximoMm).toBe(30);
    expect(aviso?.pppReal).toBeLessThan(PPP_PRODUCCION);
  });

  it("manda el lado peor servido, no el más favorable", () => {
    // Ancho holgado, alto justito: tiene que avisar igual.
    const aviso = avisoDeResolucion({
      anchoPx: 2000,
      altoPx: 200,
      anchoMm: 40,
      altoMm: 40,
    });
    expect(aviso).not.toBeNull();
  });

  it("calla si no sabe los píxeles: mejor no decir nada que decir algo falso", () => {
    expect(avisoDeResolucion({ anchoPx: 0, altoPx: 0, anchoMm: 40, altoMm: 40 })).toBeNull();
  });
});

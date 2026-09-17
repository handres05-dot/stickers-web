import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  precioPedidoCents,
  precioPliegoCents,
  precioPorCopiaSegunTramos,
  type LineaPliego,
  type Tramo,
} from "./index";

const lineaArb = fc.record({
  precioPorCopiaCents: fc.integer({ min: 0, max: 5000 }),
  copiasColocadas: fc.integer({ min: 0, max: 500 }),
  copiasCompletas: fc.integer({ min: 1, max: 50 }),
});

/** Tramos válidos: empiezan en 1 y el precio no sube al pedir más. */
const tramosArb = fc
  .array(
    fc.record({
      desdeStickers: fc.integer({ min: 2, max: 300 }),
      precioPorCopiaCents: fc.integer({ min: 1, max: 1000 }),
    }),
    { maxLength: 5 },
  )
  .map((extra): Tramo[] => {
    const ordenados = [...extra].sort((a, b) => a.desdeStickers - b.desdeStickers);
    let precio = 1200;
    const tramos: Tramo[] = [{ desdeStickers: 1, precioPorCopiaCents: precio }];
    for (const t of ordenados) {
      if (tramos.some((x) => x.desdeStickers === t.desdeStickers)) continue;
      precio = Math.max(1, precio - t.precioPorCopiaCents);
      tramos.push({ desdeStickers: t.desdeStickers, precioPorCopiaCents: precio });
    }
    return tramos;
  });

describe("precioPorCopiaSegunTramos", () => {
  it("aplica el tramo que corresponde a la cantidad (FR-015)", () => {
    const tramos: Tramo[] = [
      { desdeStickers: 1, precioPorCopiaCents: 500 },
      { desdeStickers: 21, precioPorCopiaCents: 400 },
      { desdeStickers: 51, precioPorCopiaCents: 300 },
    ];
    expect(precioPorCopiaSegunTramos(tramos, 1)).toBe(500);
    expect(precioPorCopiaSegunTramos(tramos, 20)).toBe(500);
    expect(precioPorCopiaSegunTramos(tramos, 21)).toBe(400);
    expect(precioPorCopiaSegunTramos(tramos, 50)).toBe(400);
    expect(precioPorCopiaSegunTramos(tramos, 51)).toBe(300);
    expect(precioPorCopiaSegunTramos(tramos, 9999)).toBe(300);
  });

  it("los tramos no dejan huecos: cualquier cantidad tiene precio", () => {
    fc.assert(
      fc.property(tramosArb, fc.integer({ min: 1, max: 1000 }), (tramos, cantidad) => {
        const precio = precioPorCopiaSegunTramos(tramos, cantidad);
        expect(Number.isInteger(precio)).toBe(true);
        expect(precio).toBeGreaterThan(0);
      }),
    );
  });

  it("pedir más nunca encarece el precio unitario", () => {
    fc.assert(
      fc.property(tramosArb, fc.integer({ min: 1, max: 999 }), (tramos, cantidad) => {
        expect(precioPorCopiaSegunTramos(tramos, cantidad + 1)).toBeLessThanOrEqual(
          precioPorCopiaSegunTramos(tramos, cantidad),
        );
      }),
    );
  });

  it("el orden en que lleguen los tramos da igual", () => {
    const tramos: Tramo[] = [
      { desdeStickers: 51, precioPorCopiaCents: 300 },
      { desdeStickers: 1, precioPorCopiaCents: 500 },
      { desdeStickers: 21, precioPorCopiaCents: 400 },
    ];
    expect(precioPorCopiaSegunTramos(tramos, 30)).toBe(400);
  });

  it("rechaza un catálogo sin tramo inicial en vez de inventarse un precio", () => {
    expect(() =>
      precioPorCopiaSegunTramos([{ desdeStickers: 10, precioPorCopiaCents: 500 }], 5),
    ).toThrow();
    expect(() => precioPorCopiaSegunTramos([], 5)).toThrow();
  });
});

describe("precioPliegoCents", () => {
  it("multiplica precio por copia, copias colocadas y copias del pliego (FR-015)", () => {
    expect(
      precioPliegoCents({
        precioPorCopiaCents: 500,
        copiasColocadas: 24,
        copiasCompletas: 2,
      }),
    ).toBe(500 * 24 * 2);
  });

  it("una hoja sin piezas colocadas no cuesta nada", () => {
    expect(
      precioPliegoCents({ precioPorCopiaCents: 500, copiasColocadas: 0, copiasCompletas: 3 }),
    ).toBe(0);
  });

  it("nunca devuelve un importe negativo ni fraccionario", () => {
    fc.assert(
      fc.property(lineaArb, (linea) => {
        const precio = precioPliegoCents(linea);
        expect(precio).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(precio)).toBe(true);
      }),
    );
  });

  it("duplicar las copias del pliego duplica el importe", () => {
    fc.assert(
      fc.property(lineaArb, (linea) => {
        const doble = { ...linea, copiasCompletas: linea.copiasCompletas * 2 };
        expect(precioPliegoCents(doble)).toBe(precioPliegoCents(linea) * 2);
      }),
    );
  });

  it("rechaza importes o cantidades inválidas en vez de cobrar algo raro", () => {
    const invalidas: LineaPliego[] = [
      { precioPorCopiaCents: -1, copiasColocadas: 1, copiasCompletas: 1 },
      { precioPorCopiaCents: 500, copiasColocadas: -2, copiasCompletas: 1 },
      { precioPorCopiaCents: 500, copiasColocadas: 1, copiasCompletas: 0 },
      { precioPorCopiaCents: 12.5, copiasColocadas: 1, copiasCompletas: 1 },
    ];
    for (const linea of invalidas) {
      expect(() => precioPliegoCents(linea)).toThrow();
    }
  });
});

describe("precioPedidoCents", () => {
  it("suma los pliegos del pedido", () => {
    fc.assert(
      fc.property(fc.array(lineaArb, { maxLength: 8 }), (lineas) => {
        const esperado = lineas.reduce((total, l) => total + precioPliegoCents(l), 0);
        expect(precioPedidoCents(lineas)).toBe(esperado);
      }),
    );
  });

  it("un pedido vacío cuesta cero", () => {
    expect(precioPedidoCents([])).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { precioPedidoCents, precioPliegoCents, type LineaPliego } from "./index";

const lineaArb = fc.record({
  precioPorCopiaCents: fc.integer({ min: 0, max: 5000 }),
  copiasColocadas: fc.integer({ min: 0, max: 500 }),
  copiasCompletas: fc.integer({ min: 1, max: 50 }),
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

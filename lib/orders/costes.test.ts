import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { costePedidoCents, margenCents } from "./costes";

describe("coste de un pedido (FR-040)", () => {
  // A mano: dos pliegos de 1,18 € y 3,09 €, más 0,85 € de embalaje.
  it("suma los pliegos y añade el fijo del pedido", () => {
    expect(costePedidoCents([118, 309], 85)).toBe(512);
  });

  it("el fijo del pedido se cobra una vez, no por pliego", () => {
    const uno = costePedidoCents([118], 85);
    const dos = costePedidoCents([118, 118], 85);

    expect(dos).toBe(uno + 118);
  });

  it("un pedido sin pliegos solo cuesta el embalaje", () => {
    expect(costePedidoCents([], 85)).toBe(85);
  });

  it("sin nada configurado, el coste es cero", () => {
    expect(costePedidoCents([0, 0], 0)).toBe(0);
  });

  it("siempre sale un entero, y añadir un pliego nunca abarata", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 100_000 }), { maxLength: 10 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        (pliegos, fijo, unoMas) => {
          const total = costePedidoCents(pliegos, fijo);
          expect(Number.isInteger(total)).toBe(true);
          expect(costePedidoCents([...pliegos, unoMas], fijo)).toBeGreaterThanOrEqual(total);
        },
      ),
    );
  });
});

describe("margenCents", () => {
  it("es lo cobrado menos lo que cuesta", () => {
    expect(margenCents(3000, 512)).toBe(2488);
  });

  // Esconder una pérdida sería quitarle al panel su única razón de ser.
  it("sale negativo cuando se vende por debajo de coste, y se queda negativo", () => {
    expect(margenCents(300, 512)).toBe(-212);
  });
});

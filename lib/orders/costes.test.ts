import { describe, expect, it } from "vitest";
import { costePedidoCents, margenCents, type CostesPliego, type Tarifas } from "./costes";

const TARIFAS: Tarifas = {
  costeManipulacionStickerCents: 2,
  costeFijoPedidoCents: 80,
};

function pliego(parcial: Partial<CostesPliego> = {}): CostesPliego {
  return {
    hojasPorJuego: 1,
    stickersPorJuego: 10,
    copiasCompletas: 1,
    costeHojaCents: 40,
    costeImpresionCents: 25,
    ...parcial,
  };
}

describe("coste de un pedido (FR-040)", () => {
  it("sin costes configurados, el coste es cero", () => {
    expect(
      costePedidoCents([pliego({ costeHojaCents: 0, costeImpresionCents: 0 })], {
        costeManipulacionStickerCents: 0,
        costeFijoPedidoCents: 0,
      }),
    ).toBe(0);
  });

  // La cuenta a mano, que es como el dueño la va a comprobar:
  // hoja 0,40 + impresión 0,25 = 0,65 · manipulación 10 × 0,02 = 0,20
  // pliego 0,85 · embalaje 0,80 → 1,65 €
  it("suma material, impresión, manipulación y el fijo del pedido", () => {
    expect(costePedidoCents([pliego()], TARIFAS)).toBe(165);
  });

  it("el fijo del pedido se cobra una vez, no por pliego", () => {
    const uno = costePedidoCents([pliego()], TARIFAS);
    const dos = costePedidoCents([pliego(), pliego()], TARIFAS);

    expect(dos).toBe(uno + (uno - TARIFAS.costeFijoPedidoCents));
  });

  it("repetir el pliego multiplica su coste", () => {
    const uno = costePedidoCents([pliego()], TARIFAS);
    const tres = costePedidoCents([pliego({ copiasCompletas: 3 })], TARIFAS);

    expect(tres).toBe((uno - TARIFAS.costeFijoPedidoCents) * 3 + TARIFAS.costeFijoPedidoCents);
  });

  it("cada hoja de más cuesta material e impresión", () => {
    const una = costePedidoCents([pliego({ hojasPorJuego: 1 })], TARIFAS);
    const dos = costePedidoCents([pliego({ hojasPorJuego: 2 })], TARIFAS);

    expect(dos - una).toBe(40 + 25);
  });

  it("un pedido vacío solo cuesta el fijo", () => {
    expect(costePedidoCents([], TARIFAS)).toBe(80);
  });
});

describe("margen", () => {
  it("es lo cobrado menos lo que cuesta", () => {
    expect(margenCents(1000, 400)).toBe(600);
  });

  // Si los tramos de precio están mal puestos, el panel tiene que decirlo,
  // no maquillarlo: un margen negativo es exactamente lo que hay que ver.
  it("puede ser negativo y se enseña tal cual", () => {
    expect(margenCents(300, 500)).toBe(-200);
  });
});

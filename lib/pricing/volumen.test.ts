import { describe, expect, it } from "vitest";
import {
  conDescuento,
  descuentoPorVolumen,
  tramosDeVolumen,
  type TramoVolumen,
} from "./volumen";
import { precioPliegoCents } from "./index";

const ESCALERA: TramoVolumen[] = [
  { desdeHojas: 2, descuentoPorMil: 240 },
  { desdeHojas: 5, descuentoPorMil: 390 },
  { desdeHojas: 10, descuentoPorMil: 520 },
  { desdeHojas: 25, descuentoPorMil: 600 },
];

describe("descuentoPorVolumen", () => {
  it("manda el tramo más alto que se alcanza", () => {
    expect(descuentoPorVolumen(1, ESCALERA)).toBe(0);
    expect(descuentoPorVolumen(2, ESCALERA)).toBe(240);
    expect(descuentoPorVolumen(4, ESCALERA)).toBe(240);
    expect(descuentoPorVolumen(9, ESCALERA)).toBe(390);
    expect(descuentoPorVolumen(24, ESCALERA)).toBe(520);
    expect(descuentoPorVolumen(1000, ESCALERA)).toBe(600);
  });

  it("da igual el orden en que estén escritos los tramos", () => {
    const revuelta = [...ESCALERA].reverse();
    expect(descuentoPorVolumen(7, revuelta)).toBe(390);
  });

  it("sin escalera no descuenta nada", () => {
    expect(descuentoPorVolumen(50, [])).toBe(0);
    expect(conDescuento(1990, 0)).toBe(1990);
  });
});

describe("precioPliegoCents con volumen", () => {
  it("descuenta cada hoja, no el total", () => {
    const precio = precioPliegoCents({
      preciosPorHojaCents: [1000],
      copiasCompletas: 5,
      volumen: ESCALERA,
    });
    // 5 hojas → 39 %: 610 por hoja.
    expect(precio).toBe(610 * 5);
  });

  it("cuenta las hojas del pliego entero, copias incluidas", () => {
    // Un juego de 3 hojas repetido 4 veces son 12 hojas: tramo de 10.
    const precio = precioPliegoCents({
      preciosPorHojaCents: [1000, 1000, 1000],
      copiasCompletas: 4,
      volumen: ESCALERA,
    });
    expect(precio).toBe(480 * 3 * 4);
  });

  it("sin volumen cobra lo de siempre", () => {
    expect(
      precioPliegoCents({ preciosPorHojaCents: [1000, 500], copiasCompletas: 3 }),
    ).toBe(4500);
  });

  it("un pedido grande nunca sale más caro que uno pequeño", () => {
    let anterior = 0;
    for (const hojas of [1, 2, 4, 8, 16, 25, 40]) {
      const precio = precioPliegoCents({
        preciosPorHojaCents: [1990],
        copiasCompletas: hojas,
        volumen: ESCALERA,
      });
      expect(precio).toBeGreaterThanOrEqual(anterior);
      anterior = precio;
    }
  });
});

describe("tramosDeVolumen", () => {
  it("se queda solo con los tramos que descuentan algo", () => {
    const tramos = tramosDeVolumen({
      volumenTramo1Desde: 2,
      volumenTramo1PorMil: 240,
      volumenTramo2Desde: 5,
      volumenTramo2PorMil: 0,
      volumenTramo3Desde: 10,
      volumenTramo3PorMil: 520,
      volumenTramo4Desde: 25,
      volumenTramo4PorMil: 0,
    });
    expect(tramos).toEqual([
      { desdeHojas: 2, descuentoPorMil: 240 },
      { desdeHojas: 10, descuentoPorMil: 520 },
    ]);
  });
});

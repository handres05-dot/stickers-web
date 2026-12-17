import { describe, expect, it } from "vitest";
import { AREA_UTIL, SEPARACION_MM } from "@/lib/packing";
import {
  HOJAS_OFRECIDAS,
  cantidadesOfrecidas,
  opcionesDeHojas,
  piezasPorHoja,
  piezasPorHojaDe,
} from "./calculo";

describe("piezasPorHoja", () => {
  it("nunca pasa de lo que cabe por filas y columnas", () => {
    for (const mm of [20, 30, 40, 50, 70, 100, 150]) {
      const tope =
        Math.floor((AREA_UTIL.anchoMm + SEPARACION_MM) / (mm + SEPARACION_MM)) *
        Math.floor((AREA_UTIL.altoMm + SEPARACION_MM) / (mm + SEPARACION_MM));
      expect(piezasPorHoja(mm)).toBeLessThanOrEqual(tope);
      expect(piezasPorHoja(mm)).toBeGreaterThan(0);
    }
  });

  it("cuanto más grande la pieza, menos caben", () => {
    const medidas = [30, 40, 50, 70, 100];
    const cuentas = medidas.map(piezasPorHoja);
    for (let i = 1; i < cuentas.length; i++) {
      expect(cuentas[i]).toBeLessThan(cuentas[i - 1]);
    }
  });

  it("una pieza más grande que la hoja no cabe", () => {
    expect(piezasPorHojaDe(AREA_UTIL.anchoMm + 1, 30)).toBe(0);
    expect(piezasPorHojaDe(30, AREA_UTIL.altoMm + 1)).toBe(0);
    expect(piezasPorHoja(0)).toBe(0);
  });

  it("una pieza del tamaño justo de la hoja cabe una vez", () => {
    expect(piezasPorHojaDe(AREA_UTIL.anchoMm, AREA_UTIL.altoMm)).toBe(1);
  });
});

describe("cantidades ofrecidas", () => {
  it("son siempre hojas llenas", () => {
    const porHoja = piezasPorHoja(50);
    for (const opcion of cantidadesOfrecidas(50)) {
      expect(opcion.unidades % porHoja).toBe(0);
      expect(opcion.unidades).toBe(opcion.hojas * porHoja);
    }
  });

  it("el mínimo del pedido deja fuera las de menos hojas", () => {
    const opciones = opcionesDeHojas(30, 5);
    expect(opciones.every((o) => o.hojas >= 5)).toBe(true);
    expect(opciones.length).toBe(HOJAS_OFRECIDAS.filter((h) => h >= 5).length);
  });

  it("sin piezas que quepan no hay nada que ofrecer", () => {
    expect(opcionesDeHojas(0)).toEqual([]);
  });
});

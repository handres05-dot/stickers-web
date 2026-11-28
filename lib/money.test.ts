import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { desglosarIva, formatearEuros, parsearEurosACents } from "./money";

describe("parsearEurosACents", () => {
  it("lee un importe escrito como se escribe en España", () => {
    expect(parsearEurosACents("5")).toBe(500);
    expect(parsearEurosACents("5,2")).toBe(520);
    expect(parsearEurosACents("5,20")).toBe(520);
    expect(parsearEurosACents("0,05")).toBe(5);
    expect(parsearEurosACents("0")).toBe(0);
  });

  // Quien teclea rápido pone el punto del teclado numérico. Rechazarlo sería
  // castigar al dueño por usar su propio teclado.
  it("acepta también el punto como separador decimal", () => {
    expect(parsearEurosACents("5.20")).toBe(520);
    expect(parsearEurosACents("5.2")).toBe(520);
  });

  it("entiende el punto de los miles", () => {
    expect(parsearEurosACents("1.234,50")).toBe(123450);
    expect(parsearEurosACents("1234,50")).toBe(123450);
  });

  it("aguanta lo que viene de copiar y pegar", () => {
    expect(parsearEurosACents(" 5,20 ")).toBe(520);
    expect(parsearEurosACents("5,20 €")).toBe(520);
    // El espacio duro que mete Intl entre la cifra y el símbolo.
    expect(parsearEurosACents("5,20 €")).toBe(520);
  });

  it("devuelve null en vez de un cero silencioso cuando no se entiende", () => {
    for (const texto of ["", "   ", "abc", "-1", "5,205", "5,2,3", "€", "--5", "1e3"]) {
      expect(parsearEurosACents(texto)).toBeNull();
    }
  });

  // El fallo que se lleva por delante un precio sin avisar: en ControlPasos,
  // Number("") es 0 y no NaN, así que una coma mal leída pone el precio a cero.
  // Aquí una entrada rota es null, y null no se puede guardar por error.
  it("una entrada rota nunca se convierte en cero", () => {
    expect(parsearEurosACents("")).not.toBe(0);
    expect(parsearEurosACents("abc")).not.toBe(0);
  });

  it("lo que formatea la tienda se vuelve a leer sin perder un céntimo", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (cents) => {
        expect(parsearEurosACents(formatearEuros(cents))).toBe(cents);
      }),
    );
  });

  it("siempre devuelve céntimos enteros no negativos, o null", () => {
    fc.assert(
      fc.property(fc.string(), (texto) => {
        const cents = parsearEurosACents(texto);
        if (cents === null) return;
        expect(Number.isInteger(cents)).toBe(true);
        expect(cents).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});

describe("desglosarIva", () => {
  it("parte un precio con IVA incluido en sus dos mitades", () => {
    // 75,00 € al 21 % son 61,98 € limpios y 13,02 € de IVA.
    expect(desglosarIva(7500, 210)).toEqual({ netoCents: 6198, ivaCents: 1302 });
  });

  it("sin IVA configurado, el precio entero es neto", () => {
    expect(desglosarIva(7500, 0)).toEqual({ netoCents: 7500, ivaCents: 0 });
  });

  // Si el redondeo se hiciera por separado, neto e IVA podrían no sumar el
  // precio y al dueño le faltaría un céntimo en la pantalla.
  it("neto e IVA suman siempre el precio exacto", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 0, max: 400 }),
        (precioCents, ivaPorMil) => {
          const { netoCents, ivaCents } = desglosarIva(precioCents, ivaPorMil);
          expect(netoCents + ivaCents).toBe(precioCents);
          expect(Number.isInteger(netoCents)).toBe(true);
          expect(Number.isInteger(ivaCents)).toBe(true);
          expect(ivaCents).toBeGreaterThanOrEqual(0);
        },
      ),
    );
  });

  it("rechaza importes o tipos imposibles", () => {
    expect(() => desglosarIva(-1, 210)).toThrow();
    expect(() => desglosarIva(12.5, 210)).toThrow();
    expect(() => desglosarIva(7500, -1)).toThrow();
  });
});

describe("formatearEuros", () => {
  it("escribe los importes como se leen en España", () => {
    expect(formatearEuros(7500)).toMatch(/^75,00/);
    expect(formatearEuros(5)).toMatch(/^0,05/);
  });

  it("pone el punto de los miles también con cuatro cifras", () => {
    expect(formatearEuros(207900)).toMatch(/^2\.079,00/);
    expect(formatearEuros(1234567)).toMatch(/^12\.345,67/);
  });
});

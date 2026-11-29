import { describe, expect, it } from "vitest";
import { acotarNumero, leerNumero } from ".";

describe("leerNumero", () => {
  it("lee enteros y decimales con coma o punto", () => {
    expect(leerNumero("25")).toBe(25);
    expect(leerNumero(" 1,5 ")).toBe(1.5);
    expect(leerNumero("2.5")).toBe(2.5);
  });

  it("no da número mientras se está escribiendo o borrando", () => {
    expect(leerNumero("")).toBeNull();
    expect(leerNumero("1,")).toBeNull();
    expect(leerNumero("abc")).toBeNull();
  });
});

describe("acotarNumero", () => {
  it("deja el valor dentro del rango y con los decimales pedidos", () => {
    expect(acotarNumero(999, 1, 200)).toBe(200);
    expect(acotarNumero(5, 20, 60)).toBe(20);
    expect(acotarNumero(1.26, 0.5, 3, 1)).toBe(1.3);
  });
});

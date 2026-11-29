import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  ALTO_MAX_MM,
  ANCHO_MAX_MM,
  LADO_CORTO_MIN_MM,
  LADO_LARGO_MIN_MM,
  encajarMedida,
  ladosDesde,
  medidaPermitida,
  rangoLado,
} from "./limites";

describe("rangoLado", () => {
  it("un dibujo cuadrado va de 3 cm a 21 cm", () => {
    expect(rangoLado(1, "ancho")).toEqual({ min: 30, max: 210 });
    expect(rangoLado(1, "alto")).toEqual({ min: 30, max: 210 });
  });

  it("un dibujo de pie puede llegar a 29,7 cm de alto", () => {
    expect(rangoLado(210 / 297, "alto")).toEqual({ min: 30, max: 297 });
  });

  it("un logo tres veces más ancho que alto no baja de 1 cm de alto", () => {
    // Como BOCA: 3 cm de ancho le dejarían 1 cm justo.
    expect(rangoLado(3, "ancho")).toEqual({ min: 30, max: 210 });
    expect(rangoLado(5, "ancho")).toEqual({ min: 50, max: 210 });
    expect(rangoLado(5, "alto")).toEqual({ min: 10, max: 42 });
  });

  it("en un dibujo larguísimo gana el tope y el rango no se cruza", () => {
    const { min, max } = rangoLado(40, "ancho");
    expect(min).toBeLessThanOrEqual(max);
    expect(max).toBe(210);
  });

  // Cualquier valor que deje elegir el control, con el otro lado sacado de
  // la proporción, tiene que pasar la comprobación del servidor.
  it("todo lo que deja elegir el editor lo acepta el servidor", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.05, max: 20, noNaN: true }),
        fc.constantFrom("ancho" as const, "alto" as const),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (proporcion, eje, t) => {
          const { min, max } = rangoLado(proporcion, eje);
          const valor = Math.round(min + (max - min) * t);
          const { anchoMm, altoMm } = ladosDesde(valor, eje, proporcion);
          expect(medidaPermitida(anchoMm, altoMm)).toBe(true);
        },
      ),
    );
  });
});

describe("encajarMedida", () => {
  it("conserva el lado largo cuando cabe", () => {
    expect(encajarMedida(40, 3)).toEqual({ anchoMm: 40, altoMm: 13 });
  });

  it("si el dibujo se vuelve muy alargado, sube hasta que el corto llega a 1 cm", () => {
    expect(encajarMedida(40, 6)).toEqual({ anchoMm: 60, altoMm: LADO_CORTO_MIN_MM });
  });

  it("nunca se pasa de un A4 de pie", () => {
    expect(encajarMedida(400, 1)).toEqual({ anchoMm: ANCHO_MAX_MM, altoMm: ANCHO_MAX_MM });
    expect(encajarMedida(400, 0.5).altoMm).toBe(ALTO_MAX_MM);
  });
});

describe("medidaPermitida", () => {
  it("rechaza lo que se sale de un A4 de pie", () => {
    expect(medidaPermitida(211, 100)).toBe(false);
    expect(medidaPermitida(100, 298)).toBe(false);
    expect(medidaPermitida(210, 297)).toBe(true);
  });

  it("rechaza un sticker de menos de 3 cm por su lado largo", () => {
    expect(medidaPermitida(21, 7)).toBe(false);
    expect(medidaPermitida(LADO_LARGO_MIN_MM, 10)).toBe(true);
  });
});

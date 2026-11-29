import { describe, expect, it } from "vitest";
import {
  BORDE_MAX_MM,
  BORDE_MIN_MM,
  bordeParaNivel,
  colorDeBorde,
  hexDeColorBorde,
  nivelDeBorde,
} from "./limites";

describe("borde proporcional (FR-029)", () => {
  it("un sticker de 40 mm lleva un borde fino, no de 1,5 mm", () => {
    expect(bordeParaNivel(0, 37, 40)).toBe(0.5);
    expect(bordeParaNivel(1, 37, 40)).toBe(0.8);
    expect(bordeParaNivel(2, 37, 40)).toBe(1.2);
  });

  it("crece con la pieza", () => {
    expect(bordeParaNivel(1, 100, 80)).toBe(2);
    expect(bordeParaNivel(1, 200, 150)).toBeGreaterThan(bordeParaNivel(1, 100, 80));
  });

  it("no baja del mínimo ni pasa del máximo", () => {
    expect(bordeParaNivel(0, 10, 10)).toBe(BORDE_MIN_MM);
    expect(bordeParaNivel(2, 210, 297)).toBe(BORDE_MAX_MM);
  });

  it("recupera el nivel de un borde guardado", () => {
    for (const nivel of [0, 1, 2]) {
      expect(nivelDeBorde(bordeParaNivel(nivel, 60, 45), 60, 45)).toBe(nivel);
    }
    expect(nivelDeBorde(0, 60, 45)).toBeNull();
    // Un borde antiguo de 1,5 mm en 40 mm queda como "grueso".
    expect(nivelDeBorde(1.5, 40, 40)).toBe(2);
  });
});

describe("color del borde", () => {
  it("devuelve el hexadecimal de cada color", () => {
    expect(hexDeColorBorde("blanco")).toBe("ffffff");
    expect(hexDeColorBorde("negro")).toBe("111111");
  });

  it("un color desconocido o vacío se queda en blanco", () => {
    expect(colorDeBorde(null)).toBe("blanco");
    expect(colorDeBorde("verde-lima")).toBe("blanco");
    expect(hexDeColorBorde(undefined)).toBe("ffffff");
  });

  it("conserva un color conocido", () => {
    expect(colorDeBorde("rosa")).toBe("rosa");
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { cabeOtra, olvidarFrenos } from "./freno";

const LIMITE = { veces: 3, ventanaMs: 60_000 };

beforeEach(() => olvidarFrenos());

describe("el freno de las acciones que cuestan dinero", () => {
  it("deja pasar hasta el tope y después no", () => {
    expect(cabeOtra("x", LIMITE)).toBe(true);
    expect(cabeOtra("x", LIMITE)).toBe(true);
    expect(cabeOtra("x", LIMITE)).toBe(true);
    expect(cabeOtra("x", LIMITE)).toBe(false);
  });

  it("cuenta cada clave por su cuenta", () => {
    expect(cabeOtra("uno", { veces: 1, ventanaMs: 60_000 })).toBe(true);
    expect(cabeOtra("uno", { veces: 1, ventanaMs: 60_000 })).toBe(false);
    expect(cabeOtra("dos", { veces: 1, ventanaMs: 60_000 })).toBe(true);
  });

  it("vuelve a empezar cuando pasa la ventana", () => {
    const inicio = 1_000_000;
    expect(cabeOtra("y", LIMITE, inicio)).toBe(true);
    expect(cabeOtra("y", LIMITE, inicio)).toBe(true);
    expect(cabeOtra("y", LIMITE, inicio)).toBe(true);
    expect(cabeOtra("y", LIMITE, inicio)).toBe(false);
    expect(cabeOtra("y", LIMITE, inicio + 60_001)).toBe(true);
  });
});

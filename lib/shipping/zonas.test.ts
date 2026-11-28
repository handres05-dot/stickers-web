import { describe, expect, it } from "vitest";
import { llegaA } from "./espana";

describe("a qué zonas llega cada forma de envío", () => {
  it("una tarifa de península no vale para Baleares", () => {
    expect(llegaA("peninsula", "peninsula")).toBe(true);
    expect(llegaA("peninsula", "baleares")).toBe(false);
  });

  it("acepta varias zonas separadas por comas", () => {
    expect(llegaA("peninsula, baleares", "baleares")).toBe(true);
    expect(llegaA("peninsula,baleares", "canarias")).toBe(false);
  });

  it("el asterisco vale para todas: la recogida en mano", () => {
    expect(llegaA("*", "canarias")).toBe(true);
  });
});

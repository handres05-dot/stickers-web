import { describe, expect, it } from "vitest";
import { crearFicha, verificarFicha } from "./sesion";

const SECRETO = "secreto-de-pruebas-suficientemente-largo";
const OTRO_SECRETO = "otro-secreto-de-pruebas-igual-de-largo";

describe("ficha de sesión del administrador", () => {
  it("una ficha recién hecha vale", () => {
    const ficha = crearFicha(SECRETO, 3600);
    expect(verificarFicha(ficha, SECRETO)).toBe(true);
  });

  it("no vale si se le cambia una letra", () => {
    const ficha = crearFicha(SECRETO, 3600);
    const tocada = ficha.slice(0, -1) + (ficha.endsWith("a") ? "b" : "a");
    expect(verificarFicha(tocada, SECRETO)).toBe(false);
  });

  // El caso que de verdad importa: alargarse la sesión uno mismo. La
  // caducidad va firmada junto al resto, así que cambiarla rompe la firma.
  it("no se puede estirar la caducidad", () => {
    const ficha = crearFicha(SECRETO, 3600);
    const [, firma] = ficha.split(".");
    const estirada = `${Date.now() + 999_999_999}.${firma}`;

    expect(verificarFicha(estirada, SECRETO)).toBe(false);
  });

  it("caduca", () => {
    const caducada = crearFicha(SECRETO, -1);
    expect(verificarFicha(caducada, SECRETO)).toBe(false);
  });

  it("una ficha firmada con otro secreto no abre nada", () => {
    const ajena = crearFicha(OTRO_SECRETO, 3600);
    expect(verificarFicha(ajena, SECRETO)).toBe(false);
  });

  it("no revienta con basura", () => {
    for (const basura of ["", ".", "hola", "1.2.3", "abc.def"]) {
      expect(verificarFicha(basura, SECRETO)).toBe(false);
    }
  });
});

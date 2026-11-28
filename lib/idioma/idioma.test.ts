import { describe, expect, it } from "vitest";
import { idiomaDe, idiomaDelNavegador } from "./index";

describe("idioma", () => {
  it("sale del navegador: el primero que sea castellano o catalán", () => {
    expect(idiomaDelNavegador("ca-ES,ca;q=0.9,es;q=0.8")).toBe("ca");
    expect(idiomaDelNavegador("es-ES,es;q=0.9,ca;q=0.8")).toBe("es");
    expect(idiomaDelNavegador("en-GB,en;q=0.9,ca;q=0.5")).toBe("ca");
    expect(idiomaDelNavegador("fr-FR")).toBe("es");
    expect(idiomaDelNavegador(null)).toBe("es");
  });

  it("cualquier otra cosa en la cookie es castellano", () => {
    expect(idiomaDe("ca")).toBe("ca");
    expect(idiomaDe("CA")).toBe("es");
    expect(idiomaDe("")).toBe("es");
  });
});

import { describe, expect, it } from "vitest";
import { camposQueFaltan, datosDeEmpresa } from "./empresa";

describe("datos de la empresa", () => {
  it("sin variables, faltan todos", () => {
    const datos = datosDeEmpresa({} as NodeJS.ProcessEnv);
    expect(camposQueFaltan(datos)).toEqual(["titular", "nif", "domicilio", "email"]);
  });

  it("un valor en blanco cuenta como que falta", () => {
    const datos = datosDeEmpresa({
      EMPRESA_TITULAR: "Julio Pérez",
      EMPRESA_NIF: "   ",
      EMPRESA_DOMICILIO: "C/ Mayor 1, 08001 Barcelona",
      NEXT_PUBLIC_CONTACTO_EMAIL: "hola@visualstickers.es",
    } as unknown as NodeJS.ProcessEnv);
    expect(datos.titular).toBe("Julio Pérez");
    expect(camposQueFaltan(datos)).toEqual(["nif"]);
  });
});

import { describe, expect, it } from "vitest";
import { ALFABETO_CODIGO, esCodigoValido, generarCodigo, normalizarCodigo } from "./codigo";

describe("código de pedido (FR-023)", () => {
  it("tiene siempre la misma forma: cuatro caracteres, guion, cuatro más", () => {
    for (let i = 0; i < 200; i++) {
      expect(generarCodigo()).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    }
  });

  // El cliente lo va a leer de un correo y a teclearlo, o a dictarlo por
  // teléfono: una O que era un cero es una consulta perdida.
  it("no usa caracteres que se confunden al leerlos", () => {
    expect(ALFABETO_CODIGO).not.toMatch(/[0O1IL]/);
  });

  it("no repite códigos", () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 2000; i++) vistos.add(generarCodigo());
    expect(vistos.size).toBe(2000);
  });

  it("acepta el código escrito como sea: minúsculas, sin guion, con espacios", () => {
    const codigo = generarCodigo();
    const sucio = ` ${codigo.toLowerCase().replace("-", " ")} `;
    expect(normalizarCodigo(sucio)).toBe(codigo);
  });

  it("rechaza lo que no es un código", () => {
    expect(normalizarCodigo("hola")).toBeNull();
    expect(normalizarCodigo("")).toBeNull();
    // La O y el cero no están en el alfabeto: no valen aunque midan lo justo.
    expect(normalizarCodigo("OOOO0000")).toBeNull();
    expect(esCodigoValido(generarCodigo())).toBe(true);
  });
});

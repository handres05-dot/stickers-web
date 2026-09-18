import { describe, expect, it } from "vitest";
import {
  esCodigoPostalValido,
  provinciaDeCodigoPostal,
  zonaDeCodigoPostal,
} from "./espana";

describe("código postal español", () => {
  it("reconoce los que existen", () => {
    expect(esCodigoPostalValido("28001")).toBe(true);
    expect(esCodigoPostalValido("08001")).toBe(true);
    expect(esCodigoPostalValido("52001")).toBe(true);
  });

  // El 00 y del 53 en adelante no son provincia de nadie: dejarlos pasar
  // sería aceptar una dirección a la que no se puede enviar.
  it("rechaza los que no", () => {
    expect(esCodigoPostalValido("00123")).toBe(false);
    expect(esCodigoPostalValido("53001")).toBe(false);
    expect(esCodigoPostalValido("99999")).toBe(false);
    expect(esCodigoPostalValido("2800")).toBe(false);
    expect(esCodigoPostalValido("280010")).toBe(false);
    expect(esCodigoPostalValido("abcde")).toBe(false);
    expect(esCodigoPostalValido("")).toBe(false);
  });

  it("aguanta espacios de sobra", () => {
    expect(esCodigoPostalValido("  28001 ")).toBe(true);
  });
});

describe("provincia a partir del código postal", () => {
  it("la saca de los dos primeros dígitos", () => {
    expect(provinciaDeCodigoPostal("28001")).toBe("Madrid");
    expect(provinciaDeCodigoPostal("08001")).toBe("Barcelona");
    expect(provinciaDeCodigoPostal("46001")).toBe("València");
    expect(provinciaDeCodigoPostal("15001")).toBe("A Coruña");
  });

  it("devuelve null si el código no vale", () => {
    expect(provinciaDeCodigoPostal("99999")).toBeNull();
  });
});

describe("zona de envío", () => {
  /**
   * Esto no es geografía: a Canarias, Ceuta y Melilla el paquete sale del
   * territorio del IVA español y necesita papeleo de aduanas. Tratarlos
   * como península es prometer un precio y un plazo que no se cumplen.
   */
  it("distingue lo que está fuera de la península", () => {
    expect(zonaDeCodigoPostal("28001")).toBe("peninsula");
    expect(zonaDeCodigoPostal("41001")).toBe("peninsula");
    expect(zonaDeCodigoPostal("07001")).toBe("baleares");
    expect(zonaDeCodigoPostal("35001")).toBe("canarias");
    expect(zonaDeCodigoPostal("38001")).toBe("canarias");
    expect(zonaDeCodigoPostal("51001")).toBe("ceuta-melilla");
    expect(zonaDeCodigoPostal("52001")).toBe("ceuta-melilla");
  });

  it("devuelve null si el código no vale", () => {
    expect(zonaDeCodigoPostal("00000")).toBeNull();
  });
});

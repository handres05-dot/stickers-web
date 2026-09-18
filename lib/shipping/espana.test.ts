import { describe, expect, it } from "vitest";
import {
  esCodigoPostalValido,
  nombreLegible,
  provinciaDeCodigoPostal,
  provinciaDeMunicipioIne,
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

describe("provincia a partir del municipio del INE", () => {
  /**
   * El caso que justifica que exista esta función: el código postal 01211
   * empieza por 01 (Álava), pero cubre Condado de Treviño, que es de
   * Burgos. Si la provincia saliera del código postal, en esa etiqueta
   * pondría la provincia equivocada.
   */
  it("manda el municipio, no el código postal", () => {
    expect(provinciaDeCodigoPostal("01211")).toBe("Álava");
    expect(provinciaDeMunicipioIne("09109")).toBe("Burgos");
  });

  it("saca la provincia de los dos primeros dígitos", () => {
    expect(provinciaDeMunicipioIne("28079")).toBe("Madrid");
    expect(provinciaDeMunicipioIne("46250")).toBe("València");
  });

  it("devuelve null si el código de municipio no vale", () => {
    expect(provinciaDeMunicipioIne("999")).toBeNull();
    expect(provinciaDeMunicipioIne("")).toBeNull();
    expect(provinciaDeMunicipioIne("99999")).toBeNull();
  });
});

describe("nombre del municipio como lo dice la gente", () => {
  // El INE los escribe al revés para poder ordenarlos alfabéticamente,
  // pero nadie llama "Gineta, La" a su pueblo.
  it("pone el artículo delante", () => {
    expect(nombreLegible("Gineta, La")).toBe("La Gineta");
    expect(nombreLegible("Bonillo, El")).toBe("El Bonillo");
    expect(nombreLegible("Palmas de Gran Canaria, Las")).toBe("Las Palmas de Gran Canaria");
  });

  it("deja en paz a los que no llevan artículo", () => {
    expect(nombreLegible("Madrid")).toBe("Madrid");
    expect(nombreLegible("Vitoria-Gasteiz")).toBe("Vitoria-Gasteiz");
    expect(nombreLegible("Santa Cruz de Tenerife")).toBe("Santa Cruz de Tenerife");
  });

  it("no se lía con nombres raros", () => {
    expect(nombreLegible("")).toBe("");
    expect(nombreLegible("a, b, c")).toBe("a, b, c");
    expect(nombreLegible("Algo,")).toBe("Algo,");
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { municipiosDeCodigoPostal, provinciaDeDireccion } from "./municipios";

/**
 * El 01211 es el caso que lo explica todo: un código postal de Álava que
 * cubre cinco pueblos, y uno de ellos —Condado de Treviño— es de Burgos.
 */
const FILAS = [
  { codigo: "28001", municipioId: "28079", municipio: "Madrid", provincia: "Madrid" },
  { codigo: "01211", municipioId: "01006", municipio: "Armiñón", provincia: "Álava" },
  { codigo: "01211", municipioId: "01014", municipio: "Berantevilla", provincia: "Álava" },
  {
    codigo: "01211",
    municipioId: "09109",
    municipio: "Condado de Treviño",
    provincia: "Burgos",
  },
  { codigo: "02110", municipioId: "02035", municipio: "La Gineta", provincia: "Albacete" },
];

beforeEach(async () => {
  await db.codigoPostal.deleteMany();
  await db.codigoPostal.createMany({ data: FILAS });
});

describe("municipios de un código postal (FR-016c)", () => {
  it("devuelve el único que hay", async () => {
    const municipios = await municipiosDeCodigoPostal("28001");

    expect(municipios).toHaveLength(1);
    expect(municipios[0]).toEqual({ nombre: "Madrid", provincia: "Madrid" });
  });

  it("devuelve todos cuando el código los comparte", async () => {
    const municipios = await municipiosDeCodigoPostal("01211");

    expect(municipios).toHaveLength(3);
    expect(municipios.map((m) => m.nombre)).toContain("Condado de Treviño");
  });

  it("no revienta con un código que no existe o está mal escrito", async () => {
    expect(await municipiosDeCodigoPostal("99999")).toEqual([]);
    expect(await municipiosDeCodigoPostal("abc")).toEqual([]);
    expect(await municipiosDeCodigoPostal("")).toEqual([]);
  });
});

describe("provincia de una dirección", () => {
  /**
   * Lo que de verdad importa: en una dirección de Condado de Treviño la
   * etiqueta tiene que poner Burgos, aunque el código postal empiece por
   * 01, que es Álava.
   */
  it("manda el municipio cuando lo reconocemos", async () => {
    expect(await provinciaDeDireccion("01211", "Condado de Treviño")).toBe("Burgos");
    expect(await provinciaDeDireccion("01211", "Armiñón")).toBe("Álava");
  });

  it("da igual cómo esté escrito: tildes, mayúsculas o espacios de más", async () => {
    expect(await provinciaDeDireccion("01211", "condado de trevino")).toBe("Burgos");
    expect(await provinciaDeDireccion("01211", "  CONDADO  DE TREVIÑO ")).toBe("Burgos");
  });

  // Si el municipio no nos suena, los dos primeros dígitos aciertan en
  // todos los casos menos en los enclaves.
  it("si no reconoce la ciudad, se cae al código postal", async () => {
    expect(await provinciaDeDireccion("28001", "Un sitio que no existe")).toBe("Madrid");
    expect(await provinciaDeDireccion("41001", "Sevilla")).toBe("Sevilla");
  });

  it("devuelve cadena vacía si el código postal no vale", async () => {
    expect(await provinciaDeDireccion("99999", "Nada")).toBe("");
  });
});

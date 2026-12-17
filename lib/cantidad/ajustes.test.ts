import { describe, expect, it } from "vitest";
import {
  MAX_TAMANOS,
  TAMANO_MAX_MM,
  TAMANO_MIN_MM,
  escribirTamanos,
  leerTamanos,
} from "./ajustes";

describe("leerTamanos", () => {
  it("lee la lista y la ordena", () => {
    expect(leerTamanos("50,30,70")).toEqual([30, 50, 70]);
  });

  it("tira lo repetido y lo imposible", () => {
    expect(leerTamanos("30, 30 ,0,  , -5, 9999, 50")).toEqual([30, 50]);
    expect(leerTamanos(`${TAMANO_MIN_MM - 1},${TAMANO_MAX_MM + 1}`)).toEqual([]);
  });

  it("acepta los extremos", () => {
    expect(leerTamanos(`${TAMANO_MIN_MM},${TAMANO_MAX_MM}`)).toEqual([
      TAMANO_MIN_MM,
      TAMANO_MAX_MM,
    ]);
  });

  it("no deja más tamaños de los que caben en el recorrido", () => {
    expect(leerTamanos("20,30,40,50,60,70,80,100").length).toBe(MAX_TAMANOS);
  });

  it("ida y vuelta por el texto guardado", () => {
    const mm = [30, 50, 70];
    expect(leerTamanos(escribirTamanos(mm))).toEqual(mm);
  });
});

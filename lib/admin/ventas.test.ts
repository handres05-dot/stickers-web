import { describe, expect, it } from "vitest";
import { csvDeVentas, rangoDelMes, sumar, type FilaVenta } from "./ventas";

const venta: FilaVenta = {
  fecha: new Date("2026-11-03T10:00:00Z"),
  tipo: "venta",
  codigo: "VS-ABC123",
  cliente: "Marta; Ruiz",
  email: "marta@ejemplo.es",
  provincia: "Barcelona",
  totalCents: 2453,
  envioCents: 653,
  baseCents: 2027,
  ivaCents: 426,
  referencia: "cs_1",
};

describe("ventas para el gestor", () => {
  it("escribe un CSV que Excel en español abre bien", () => {
    const csv = csvDeVentas([venta, { ...venta, tipo: "devolución", cliente: "=HYPERLINK()", totalCents: -500, baseCents: -413, ivaCents: -87, envioCents: 0 }]);
    const [cabecera, primera, segunda] = csv.replace("﻿", "").trim().split("\r\n");
    expect(csv.startsWith("﻿")).toBe(true);
    expect(cabecera).toContain("Base imponible;IVA 21 %;Total");
    expect(primera).toBe('03/11/2026;venta;VS-ABC123;"Marta; Ruiz";marta@ejemplo.es;Barcelona;20,27;4,26;24,53;6,53;cs_1');
    expect(segunda).toContain("'=HYPERLINK()");
    expect(segunda).toContain("-4,13;-0,87;-5,00");
  });

  it("suma ventas y devoluciones", () => {
    expect(sumar([venta, { ...venta, totalCents: -500, baseCents: -413, ivaCents: -87 }])).toEqual({ totalCents: 1953, baseCents: 1614, ivaCents: 339 });
  });

  it("el mes empieza a medianoche de Madrid, en invierno y en verano", () => {
    expect(rangoDelMes("2026-11")).toEqual({ desde: new Date("2026-10-31T23:00:00Z"), hasta: new Date("2026-11-30T23:00:00Z") });
    expect(rangoDelMes("2026-07")?.desde).toEqual(new Date("2026-06-30T22:00:00Z"));
    expect(rangoDelMes("2026-12")?.hasta).toEqual(new Date("2026-12-31T23:00:00Z"));
    expect(rangoDelMes("2026-13")).toBeNull();
  });
});

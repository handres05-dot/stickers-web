import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ajustesDeCantidad } from "@/lib/cantidad/ajustes";
import { guardarCantidad, type EntradaCantidad } from "./cantidad";

const BIEN: EntradaCantidad = {
  activa: true,
  tamanosMm: [30, 50, 70],
  minimoHojas: 1,
  volumenTramo1Desde: 2,
  volumenTramo1PorMil: 240,
  volumenTramo2Desde: 5,
  volumenTramo2PorMil: 390,
  volumenTramo3Desde: 10,
  volumenTramo3PorMil: 520,
  volumenTramo4Desde: 25,
  volumenTramo4PorMil: 600,
};

beforeEach(async () => {
  await db.ajustesCantidad.deleteMany();
});

describe("guardarCantidad", () => {
  it("guarda y se lee igual que se escribió", async () => {
    expect(await guardarCantidad(BIEN)).toEqual({ ok: true });

    const ajustes = await ajustesDeCantidad();
    expect(ajustes.activa).toBe(true);
    expect(ajustes.tamanosMm).toEqual([30, 50, 70]);
    expect(ajustes.tramos).toEqual([
      { desdeHojas: 2, descuentoPorMil: 240 },
      { desdeHojas: 5, descuentoPorMil: 390 },
      { desdeHojas: 10, descuentoPorMil: 520 },
      { desdeHojas: 25, descuentoPorMil: 600 },
    ]);
  });

  it("vuelve a guardar sobre lo que ya había", async () => {
    await guardarCantidad(BIEN);
    expect(await guardarCantidad({ ...BIEN, activa: false })).toEqual({ ok: true });
    expect((await ajustesDeCantidad()).activa).toBe(false);
  });

  it("sin ningún tamaño no se guarda", async () => {
    const respuesta = await guardarCantidad({ ...BIEN, tamanosMm: [] });
    expect(respuesta.ok).toBe(false);
  });

  it("los tramos tienen que ir de menos a más hojas", async () => {
    const respuesta = await guardarCantidad({ ...BIEN, volumenTramo3Desde: 3 });
    expect(respuesta.ok).toBe(false);
  });

  it("un tramo de más hojas no puede descontar menos", async () => {
    const respuesta = await guardarCantidad({ ...BIEN, volumenTramo4PorMil: 100 });
    expect(respuesta.ok).toBe(false);
  });

  it("no se regala la hoja", async () => {
    const respuesta = await guardarCantidad({ ...BIEN, volumenTramo4PorMil: 1000 });
    expect(respuesta.ok).toBe(false);
  });

  it("sin tamaños válidos el producto sale apagado aunque esté encendido", async () => {
    await db.ajustesCantidad.create({ data: { id: 1, activa: true, tamanosMm: "0,9999" } });
    expect((await ajustesDeCantidad()).activa).toBe(false);
  });
});

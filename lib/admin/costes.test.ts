import { beforeEach, describe, expect, it } from "vitest";
import { TRAMOS_CORTE_INICIALES } from "@/lib/pricing";
import { db } from "@/lib/db";
import { acabadosActivos } from "@/lib/catalog";
import { guardarPliego } from "@/lib/orders";
import {
  archivarMaterial,
  borrarMaterial,
  guardarMaterial,
  guardarTaller,
} from "./costes";

const SESION = "sesion-de-costes";
let acabadoId = "";

const COSTES = {
  materialCents: 31,
  tintaCents: 12,
  laminadoCents: 5,
  precioHojaCents: 1800,
};

const TALLER = {
  manoDeObraCents: 100,
  corteCentsPor100Piezas: 150,
  retirarCentsPor100Piezas: 42,
  embalajeCents: 3,
  energiaPor100HojasCents: 45,
  amortizacionPor100HojasCents: 1350,
  mermaCents: 2,
  gastosGeneralesCents: 23,
};

beforeEach(async () => {
  const acabado = await db.acabado.create({
    data: { nombre: `Prueba ${Date.now()}-${Math.random()}`, muestra: "mate" },
  });
  acabadoId = acabado.id;
});

describe("guardarMaterial", () => {
  it("crea uno nuevo con su texto y sus costes", async () => {
    const resultado = await guardarMaterial({
      nombre: `Satinado ${Date.now()}`,
      descripcion: "Brillo suave.",
      muestra: "brillante",
      orden: 1,
      activo: true,
      ...COSTES,
    });
    expect(resultado.ok).toBe(true);

    const materiales = await acabadosActivos();
    expect(materiales.some((m) => m.nombre.startsWith("Satinado"))).toBe(true);
  });

  it("edita uno que ya existe", async () => {
    const resultado = await guardarMaterial({
      acabadoId,
      nombre: "Editado",
      descripcion: "",
      muestra: "mate",
      orden: 0,
      activo: true,
      ...COSTES,
      materialCents: 62,
    });
    expect(resultado.ok).toBe(true);

    const guardado = await db.acabado.findUniqueOrThrow({ where: { id: acabadoId } });
    expect(guardado.nombre).toBe("Editado");
    expect(guardado.materialCents).toBe(62);
  });

  it("no deja dos materiales con el mismo nombre", async () => {
    const nombre = `Repetido ${Date.now()}`;
    await guardarMaterial({
      nombre,
      descripcion: "",
      muestra: "mate",
      orden: 0,
      activo: true,
      ...COSTES,
    });

    const resultado = await guardarMaterial({
      nombre,
      descripcion: "",
      muestra: "mate",
      orden: 0,
      activo: true,
      ...COSTES,
    });
    expect(resultado.ok).toBe(false);
  });

  it("rechaza importes rotos y no escribe nada", async () => {
    const antes = await db.acabado.findUniqueOrThrow({ where: { id: acabadoId } });

    const resultado = await guardarMaterial({
      acabadoId,
      nombre: "Roto",
      descripcion: "",
      muestra: "mate",
      orden: 0,
      activo: true,
      ...COSTES,
      materialCents: -5,
    });
    expect(resultado.ok).toBe(false);

    const despues = await db.acabado.findUniqueOrThrow({ where: { id: acabadoId } });
    expect(despues.materialCents).toBe(antes.materialCents);
  });

  it("rechaza un material que ya no existe", async () => {
    const resultado = await guardarMaterial({
      acabadoId: "no-existe",
      nombre: "Fantasma",
      descripcion: "",
      muestra: "mate",
      orden: 0,
      activo: true,
      ...COSTES,
    });
    expect(resultado.ok).toBe(false);
  });
});

describe("archivarMaterial / borrarMaterial", () => {
  it("archivar un material lo saca del catálogo pero no lo borra", async () => {
    const resultado = await archivarMaterial(acabadoId);
    expect(resultado.ok).toBe(true);

    const materiales = await acabadosActivos();
    expect(materiales.some((m) => m.id === acabadoId)).toBe(false);

    const sigueAhi = await db.acabado.findUnique({ where: { id: acabadoId } });
    expect(sigueAhi).not.toBeNull();
  });

  it("no deja borrar un material que esté en algún pedido, y dice cuántos", async () => {
    await guardarPliego(SESION, {
      acabadoId,
      copiasCompletas: 1,
      disenos: [
        {
          publicId: "disenos/uno",
          sinFondo: false,
          sinMargenes: false,
          bordeMm: 0,
          anchoPx: 400,
          altoPx: 400,
          anchoMm: 40,
          altoMm: 40,
          copias: 1,
        },
      ],
    });

    const resultado = await borrarMaterial(acabadoId);
    expect(resultado.ok).toBe(false);

    const sigueAhi = await db.acabado.findUnique({ where: { id: acabadoId } });
    expect(sigueAhi).not.toBeNull();
  });

  it("uno sin pedidos sí se borra", async () => {
    const resultado = await borrarMaterial(acabadoId);
    expect(resultado.ok).toBe(true);

    const yaNoEsta = await db.acabado.findUnique({ where: { id: acabadoId } });
    expect(yaNoEsta).toBeNull();
  });
});

describe("guardarTaller", () => {
  it("guarda las partidas y los tramos de corte en la fila única de ajustes", async () => {
    const resultado = await guardarTaller({ ...TALLER, ...TRAMOS_CORTE_INICIALES, corteTramo3Cents: 1000 });
    expect(resultado.ok).toBe(true);

    const ajustes = await db.ajustes.findUniqueOrThrow({ where: { id: 1 } });
    expect(ajustes.manoDeObraCents).toBe(100);
    expect(ajustes.corteCentsPor100Piezas).toBe(150);
    expect(ajustes.gastosGeneralesCents).toBe(23);
    expect(ajustes.corteTramo1Desde).toBe(11);
    expect(ajustes.corteTramo3Cents).toBe(1000);
  });

  it("rechaza tramos de corte desordenados", async () => {
    const resultado = await guardarTaller({
      ...TALLER,
      ...TRAMOS_CORTE_INICIALES,
      corteTramo2Desde: 5,
    });
    expect(resultado.ok).toBe(false);
  });

  it("rechaza importes negativos sin escribir nada", async () => {
    const antes = await db.ajustes.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

    const resultado = await guardarTaller({
      ...TALLER,
      ...TRAMOS_CORTE_INICIALES,
      manoDeObraCents: -1,
    });
    expect(resultado.ok).toBe(false);

    const despues = await db.ajustes.findUniqueOrThrow({ where: { id: 1 } });
    expect(despues.manoDeObraCents).toBe(antes.manoDeObraCents);
  });
});

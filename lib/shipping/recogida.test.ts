import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  direccionDelPunto,
  formaDeEntrega,
  opcionesDeEnvio,
  puntoDeRecogidaActivo,
  puntosDeRecogidaActivos,
  tarifasOfrecibles,
  type PuntoDeRecogida,
  type TarifaOfrecida,
} from "./index";

beforeEach(async () => {
  await db.envio.deleteMany();
  await db.puntoDeRecogida.deleteMany();
  await db.metodoEnvio.deleteMany();
});

function tarifa(parcial: Partial<TarifaOfrecida> = {}): TarifaOfrecida {
  return {
    metodoId: "estandar",
    nombre: "Estándar",
    descripcion: "A tu casa",
    entrega: "domicilio",
    zonas: "peninsula",
    precioCents: 495,
    diasMin: 2,
    diasMax: 3,
    ...parcial,
  };
}

async function sembrarPunto(parcial = {}) {
  return db.puntoDeRecogida.create({
    data: {
      nombre: "Citypaq Atocha",
      calle: "Glorieta del Emperador Carlos V, 1",
      codigoPostal: "28012",
      ciudad: "Madrid",
      provincia: "Madrid",
      ...parcial,
    },
  });
}

async function sembrarMetodo(parcial = {}) {
  return db.metodoEnvio.create({
    data: {
      nombre: "Estándar",
      descripcion: "A tu casa",
      precioBaseCents: 495,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 25,
      diasMin: 2,
      diasMax: 3,
      orden: 1,
      ...parcial,
    },
  });
}

describe("forma de entrega", () => {
  it("solo «recogida» cuenta como recogida; lo demás va a domicilio", () => {
    expect(formaDeEntrega("recogida")).toBe("recogida");
    expect(formaDeEntrega("domicilio")).toBe("domicilio");
    // Una fila vieja, un valor escrito a mano o un null no pueden convertir
    // un envío a casa en una recogida sin dirección.
    expect(formaDeEntrega(null)).toBe("domicilio");
    expect(formaDeEntrega(undefined)).toBe("domicilio");
    expect(formaDeEntrega("Recogida")).toBe("domicilio");
    expect(formaDeEntrega("locker")).toBe("domicilio");
  });
});

describe("la dirección de un punto, en una línea", () => {
  const punto: PuntoDeRecogida = {
    id: "p1",
    nombre: "Citypaq Atocha",
    calle: "Glorieta del Emperador Carlos V, 1",
    detalle: null,
    codigoPostal: "28012",
    ciudad: "Madrid",
    provincia: "Madrid",
    horario: "24 h",
  };

  it("sin detalle, la calle sola", () => {
    expect(direccionDelPunto(punto)).toBe(
      "Glorieta del Emperador Carlos V, 1 · 28012 Madrid (Madrid)",
    );
  });

  it("con detalle, detrás de la calle", () => {
    expect(direccionDelPunto({ ...punto, detalle: "Vestíbulo" })).toBe(
      "Glorieta del Emperador Carlos V, 1, Vestíbulo · 28012 Madrid (Madrid)",
    );
  });
});

describe("una recogida sin puntos no se ofrece (FR-018a)", () => {
  const aCasa = tarifa();
  const aPunto = tarifa({ metodoId: "punto", entrega: "recogida", precioCents: 295 });

  it("sin ningún punto, la recogida se cae de la lista", () => {
    expect(tarifasOfrecibles([aCasa, aPunto], [])).toEqual([aCasa]);
  });

  it("con un punto, se ofrecen las dos", () => {
    const punto: PuntoDeRecogida = {
      id: "p1",
      nombre: "Citypaq Atocha",
      calle: "Glorieta 1",
      detalle: null,
      codigoPostal: "28012",
      ciudad: "Madrid",
      provincia: "Madrid",
      horario: null,
    };
    expect(tarifasOfrecibles([aCasa, aPunto], [punto])).toEqual([aCasa, aPunto]);
  });

  it("el envío a casa nunca se esconde, haya puntos o no", () => {
    expect(tarifasOfrecibles([aCasa], [])).toEqual([aCasa]);
  });
});

describe("los puntos que puede elegir el cliente", () => {
  it("los apagados no salen", async () => {
    await sembrarPunto();
    await sembrarPunto({ nombre: "Estanco cerrado", activo: false });

    const puntos = await puntosDeRecogidaActivos();
    expect(puntos.map((p) => p.nombre)).toEqual(["Citypaq Atocha"]);
  });

  it("uno apagado tampoco se puede elegir a mano", async () => {
    const apagado = await sembrarPunto({ activo: false });
    expect(await puntoDeRecogidaActivo(apagado.id)).toBeNull();
  });

  it("uno que no existe devuelve null en vez de reventar", async () => {
    expect(await puntoDeRecogidaActivo("no-existe")).toBeNull();
    expect(await puntoDeRecogidaActivo("")).toBeNull();
  });
});

describe("las opciones que se pintan en el paso 3", () => {
  it("esconde la recogida mientras no haya ningún punto encendido", async () => {
    await sembrarMetodo();
    await sembrarMetodo({
      nombre: "Recogida en punto",
      entrega: "recogida",
      precioBaseCents: 295,
      orden: 2,
    });

    const sinPuntos = await opcionesDeEnvio({ hojas: 3, areaStickersMm2: 30_000 });
    expect(sinPuntos.tarifas.map((t) => t.nombre)).toEqual(["Estándar"]);
    expect(sinPuntos.puntos).toEqual([]);

    await sembrarPunto();

    const conPunto = await opcionesDeEnvio({ hojas: 3, areaStickersMm2: 30_000 });
    expect(conPunto.tarifas.map((t) => t.nombre)).toEqual(["Estándar", "Recogida en punto"]);
    expect(conPunto.puntos).toHaveLength(1);
  });
});

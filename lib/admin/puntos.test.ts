import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { borrarPuntoDeRecogida, guardarPuntoDeRecogida } from "./puntos";

const PUNTO = {
  nombre: "Citypaq Atocha",
  calle: "Glorieta del Emperador Carlos V, 1",
  detalle: "Vestíbulo, junto a los tornos",
  codigoPostal: "28012",
  ciudad: "Madrid",
  horario: "24 h",
  orden: 0,
  activo: true,
};

beforeEach(async () => {
  await db.envio.deleteMany();
  await db.puntoDeRecogida.deleteMany();
  await db.pedido.deleteMany();
  await db.metodoEnvio.deleteMany();
});

describe("guardar un punto de recogida (FR-018a)", () => {
  it("lo crea y le pone la provincia por el código postal", async () => {
    expect(await guardarPuntoDeRecogida(PUNTO)).toEqual({ ok: true });

    const guardado = await db.puntoDeRecogida.findFirst();
    expect(guardado?.nombre).toBe("Citypaq Atocha");
    // No se pregunta: sale del código postal, igual que en el paso 3.
    expect(guardado?.provincia).toBe("Madrid");
    expect(guardado?.horario).toBe("24 h");
  });

  it("lo que se deja en blanco se guarda vacío, no como cadena vacía", async () => {
    await guardarPuntoDeRecogida({ ...PUNTO, detalle: "", horario: "" });

    const guardado = await db.puntoDeRecogida.findFirst();
    expect(guardado?.detalle).toBeNull();
    expect(guardado?.horario).toBeNull();
  });

  it("edita el que ya existe en vez de crear otro", async () => {
    await guardarPuntoDeRecogida(PUNTO);
    const creado = await db.puntoDeRecogida.findFirstOrThrow();

    await guardarPuntoDeRecogida({ ...PUNTO, puntoId: creado.id, nombre: "Citypaq Sol" });

    const todos = await db.puntoDeRecogida.findMany();
    expect(todos).toHaveLength(1);
    expect(todos[0].nombre).toBe("Citypaq Sol");
  });

  it("rechaza lo que no se puede usar, y dice por qué", async () => {
    const sinCodigo = await guardarPuntoDeRecogida({ ...PUNTO, codigoPostal: "99999" });
    expect(sinCodigo).toEqual({
      ok: false,
      error: "Ese código postal no existe en España.",
    });

    const sinNombre = await guardarPuntoDeRecogida({ ...PUNTO, nombre: "" });
    expect(sinNombre.ok).toBe(false);

    const sinCalle = await guardarPuntoDeRecogida({ ...PUNTO, calle: "" });
    expect(sinCalle.ok).toBe(false);

    expect(await db.puntoDeRecogida.count()).toBe(0);
  });

  it("uno que ya no existe no se puede editar", async () => {
    const respuesta = await guardarPuntoDeRecogida({ ...PUNTO, puntoId: "no-existe" });
    expect(respuesta).toEqual({ ok: false, error: "Ese punto de recogida ya no existe." });
  });
});

describe("borrar un punto de recogida", () => {
  it("se borra si no lo ha usado nadie", async () => {
    await guardarPuntoDeRecogida(PUNTO);
    const creado = await db.puntoDeRecogida.findFirstOrThrow();

    expect(await borrarPuntoDeRecogida(creado.id)).toEqual({ ok: true });
    expect(await db.puntoDeRecogida.count()).toBe(0);
  });

  /**
   * Un pedido tiene que poder decir siempre adónde fue. Si se pudiera
   * borrar el punto por el que pasó, la ficha de ese pedido se quedaría
   * coja justo cuando hace falta: en una reclamación.
   */
  it("no se borra si algún pedido fue ahí; se explica que hay que apagarlo", async () => {
    await guardarPuntoDeRecogida(PUNTO);
    const creado = await db.puntoDeRecogida.findFirstOrThrow();

    const pedido = await db.pedido.create({
      data: { codigo: "AAAA-BBBB", sessionToken: "sesion-de-puntos" },
    });
    await db.envio.create({
      data: {
        pedidoId: pedido.id,
        nombre: "Marta Ruiz",
        email: "marta.ruiz@ejemplo.es",
        telefono: "612345678",
        calle: creado.calle,
        codigoPostal: creado.codigoPostal,
        ciudad: creado.ciudad,
        provincia: creado.provincia,
        metodoNombre: "Recogida",
        precioCents: 295,
        puntoId: creado.id,
        puntoNombre: creado.nombre,
      },
    });

    const respuesta = await borrarPuntoDeRecogida(creado.id);
    expect(respuesta.ok).toBe(false);
    expect(respuesta.ok === false && respuesta.error).toContain("Apágalo");
    expect(await db.puntoDeRecogida.count()).toBe(1);
  });

  it("uno que ya no existe se avisa en vez de reventar", async () => {
    expect(await borrarPuntoDeRecogida("no-existe")).toEqual({
      ok: false,
      error: "Ese punto de recogida ya no existe.",
    });
  });
});

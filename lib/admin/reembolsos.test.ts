import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { guardarEnvio, guardarPliego } from "@/lib/orders";
import type { PasarelaDePago, PeticionDeReembolso } from "@/lib/payments";
import type { Cartero } from "@/lib/correo/enviar";
import { devolverDinero } from "./reembolsos";
import { cambiarEstado } from "./pedidos";

const SESION = "sesion-de-devoluciones";

async function pedidoCobrado(estado = "pagado", idioma = "es"): Promise<string> {
  const acabado = await db.acabado.create({
    data: { nombre: "Vinilo blanco mate", materialCents: 1000, precioHojaCents: 1800 },
  });
  const metodo = await db.metodoEnvio.create({
    data: { nombre: "Correos carta certificada", descripcion: "", precioBaseCents: 653, pliegosIncluidos: 10, precioPorPliegoExtraCents: 0 },
  });
  await guardarPliego(SESION, {
    acabadoId: acabado.id,
    copiasCompletas: 1,
    disenos: [
      { publicId: "disenos/gato", sinFondo: false, sinMargenes: false, bordeMm: 0, anchoPx: 1200, altoPx: 1200, anchoMm: 40, altoMm: 40, copias: 6 },
    ],
  });
  await guardarEnvio(SESION, {
    nombre: "Marta Ruiz",
    email: "marta@ejemplo.es",
    telefono: "612345678",
    calle: "Calle Mayor 14",
    codigoPostal: "08001",
    ciudad: "Barcelona",
    metodoId: metodo.id,
  });
  const pedido = await db.pedido.findFirstOrThrow({ where: { sessionToken: SESION } });
  await db.pedido.update({
    where: { id: pedido.id },
    data: { estado, pagadoEn: new Date(), idioma, referenciaPago: "cs_prueba_1", cobradoCents: 2453 },
  });
  return pedido.codigo;
}

function pasarelaFalsa(fallar = false) {
  const llamadas: PeticionDeReembolso[] = [];
  const pasarela = {
    nombre: "falsa",
    esReal: false,
    iniciar: async () => ({ referencia: "x", url: "x" }),
    verificarAviso: async () => null,
    reembolsar: async (p: PeticionDeReembolso) => {
      llamadas.push(p);
      if (fallar) throw new Error("rechazado");
      return { referencia: `re_${llamadas.length}` };
    },
  } satisfies PasarelaDePago;
  return { pasarela, llamadas };
}

const carteroOk = () => vi.fn<Cartero>(async () => ({ ok: true, simulado: false }));

beforeEach(async () => {
  await db.reembolso.deleteMany();
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.metodoEnvio.deleteMany();
  await db.usuario.deleteMany();
  await db.acabado.deleteMany();
});

describe("devolver dinero", () => {
  it("devuelve una parte, la apunta y avisa al cliente", async () => {
    const codigo = await pedidoCobrado();
    const { pasarela, llamadas } = pasarelaFalsa();
    const cartero = carteroOk();

    const r = await devolverDinero(codigo, { importeCents: 500, motivo: "Un sticker salió movido", cancelar: false }, { pasarela, cartero });

    expect(r).toEqual({ ok: true, importeCents: 500, cancelado: false, correo: "enviado" });
    expect(llamadas[0]).toEqual({ referenciaPago: "cs_prueba_1", importeCents: 500, idempotencia: `${codigo}-reembolso-1-500` });
    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.reembolsadoCents).toBe(500);
    expect(pedido.estado).toBe("pagado");
    const correo = cartero.mock.calls[0][0];
    expect(correo.para).toBe("marta@ejemplo.es");
    expect(correo.correo.asunto).toBe(`Te hemos devuelto dinero de tu pedido ${codigo}`);
    expect(correo.correo.texto).toContain("5,00");
    expect(correo.correo.texto).not.toContain("movido");
  });

  it("cancela el pedido y escribe en catalán si compró en catalán", async () => {
    const codigo = await pedidoCobrado("en_produccion", "ca");
    const { pasarela } = pasarelaFalsa();
    const cartero = carteroOk();

    const r = await devolverDinero(codigo, { importeCents: 2453, motivo: "Imagen con derechos", cancelar: true }, { pasarela, cartero });

    expect(r.ok).toBe(true);
    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.estado).toBe("cancelado");
    expect(pedido.canceladoEn).toBeInstanceOf(Date);
    expect(cartero.mock.calls[0][0].correo.asunto).toBe(`Hem cancel·lat la teva comanda ${codigo}`);
  });

  it("no devuelve más de lo cobrado, sumando las devoluciones anteriores", async () => {
    const codigo = await pedidoCobrado();
    const { pasarela, llamadas } = pasarelaFalsa();

    await devolverDinero(codigo, { importeCents: 2000, motivo: "a", cancelar: false }, { pasarela, cartero: carteroOk() });
    const r = await devolverDinero(codigo, { importeCents: 500, motivo: "b", cancelar: false }, { pasarela, cartero: carteroOk() });

    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Como mucho se pueden devolver 4,53/);
    expect(llamadas).toHaveLength(1);
  });

  it("no cancela un pedido enviado, pero sí le devuelve dinero", async () => {
    const codigo = await pedidoCobrado("enviado");
    const { pasarela } = pasarelaFalsa();

    const cancelar = await devolverDinero(codigo, { importeCents: 100, motivo: "x", cancelar: true }, { pasarela, cartero: carteroOk() });
    expect(cancelar.ok).toBe(false);
    const devolver = await devolverDinero(codigo, { importeCents: 100, motivo: "x", cancelar: false }, { pasarela, cartero: carteroOk() });
    expect(devolver.ok).toBe(true);
  });

  it("si el proveedor falla, no apunta nada ni manda correo", async () => {
    const codigo = await pedidoCobrado();
    const { pasarela } = pasarelaFalsa(true);
    const cartero = carteroOk();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const r = await devolverDinero(codigo, { importeCents: 100, motivo: "x", cancelar: true }, { pasarela, cartero });

    expect(r.ok).toBe(false);
    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.reembolsadoCents).toBe(0);
    expect(pedido.estado).toBe("pagado");
    expect(cartero).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("pide motivo e importe válido, y no toca pedidos sin cobrar", async () => {
    const codigo = await pedidoCobrado();
    const { pasarela, llamadas } = pasarelaFalsa();
    const sinMotivo = await devolverDinero(codigo, { importeCents: 100, motivo: "  ", cancelar: false }, { pasarela });
    const cero = await devolverDinero(codigo, { importeCents: 0, motivo: "x", cancelar: false }, { pasarela });
    await db.pedido.update({ where: { codigo }, data: { referenciaPago: null, cobradoCents: null } });
    const sinCobrar = await devolverDinero(codigo, { importeCents: 100, motivo: "x", cancelar: false }, { pasarela });

    expect([sinMotivo.ok, cero.ok, sinCobrar.ok]).toEqual([false, false, false]);
    expect(llamadas).toHaveLength(0);
  });

  it("un pedido cancelado no se puede mover de estado a mano", async () => {
    const codigo = await pedidoCobrado();
    await devolverDinero(codigo, { importeCents: 2453, motivo: "x", cancelar: true }, { pasarela: pasarelaFalsa().pasarela, cartero: carteroOk() });

    await expect(cambiarEstado(codigo, "pagado")).rejects.toThrow("cancelado");
    await expect(cambiarEstado(codigo, "cancelado")).rejects.toThrow();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { guardarEnvio, guardarPliego } from "@/lib/orders";
import { avisarAlCliente } from "./avisos";
import type { Cartero } from "./enviar";

const SESION = "sesion-de-correos";

async function pedidoPagado(): Promise<string> {
  const acabado = await db.acabado.create({
    data: { nombre: "Vinilo blanco mate", materialCents: 1000, precioHojaCents: 1800 },
  });
  const metodo = await db.metodoEnvio.create({
    data: {
      nombre: "Correos carta certificada",
      descripcion: "",
      precioBaseCents: 653,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 0,
    },
  });
  await guardarPliego(SESION, {
    acabadoId: acabado.id,
    copiasCompletas: 1,
    disenos: [
      {
        publicId: "disenos/gato",
        sinFondo: false,
        sinMargenes: false,
        bordeMm: 0,
        anchoPx: 1200,
        altoPx: 1200,
        anchoMm: 40,
        altoMm: 40,
        copias: 6,
      },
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
  await db.pedido.update({ where: { id: pedido.id }, data: { estado: "pagado", pagadoEn: new Date(), idioma: "ca" } });
  return pedido.id;
}

beforeEach(async () => {
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.metodoEnvio.deleteMany();
  await db.usuario.deleteMany();
  await db.acabado.deleteMany();
});

describe("avisar al cliente", () => {
  it("manda el correo a su dirección, en su idioma, y lo apunta", async () => {
    const id = await pedidoPagado();
    const cartero = vi.fn<Cartero>(async () => ({ ok: true, simulado: false }));

    expect(await avisarAlCliente(id, "pagado", cartero)).toBe("enviado");

    const envio = cartero.mock.calls[0][0];
    expect(envio.para).toBe("marta@ejemplo.es");
    expect(envio.correo.asunto).toContain("Hem rebut la teva comanda");
    expect(envio.correo.texto).toContain("6 adhesius");

    const pedido = await db.pedido.findUniqueOrThrow({ where: { id } });
    expect(pedido.correoPagadoEn).toBeInstanceOf(Date);
    expect(envio.idempotencia).toBe(`${pedido.codigo}-pagado`);
  });

  it("no lo manda dos veces", async () => {
    const id = await pedidoPagado();
    const cartero = vi.fn<Cartero>(async () => ({ ok: true, simulado: false }));

    await avisarAlCliente(id, "pagado", cartero);
    expect(await avisarAlCliente(id, "pagado", cartero)).toBe("ya-estaba");
    expect(cartero).toHaveBeenCalledTimes(1);
  });

  it("si falla, no lanza ni lo da por enviado: se puede reintentar", async () => {
    const id = await pedidoPagado();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const roto: Cartero = async () => ({ ok: false, error: "caído" });
    const explota: Cartero = async () => {
      throw new Error("red");
    };

    expect(await avisarAlCliente(id, "pagado", roto)).toBe("fallo");
    expect(await avisarAlCliente(id, "pagado", explota)).toBe("fallo");
    const pedido = await db.pedido.findUniqueOrThrow({ where: { id } });
    expect(pedido.correoPagadoEn).toBeNull();
    error.mockRestore();
  });
});

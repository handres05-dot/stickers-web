import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { borradorDeSesion, guardarPliego } from "@/lib/orders";
import {
  borrarDefinitivamente,
  conteoPorEstado,
  listaDePedidos,
  moverAPapelera,
  pedidosEnPapelera,
  restaurarDePapelera,
} from "./pedidos";

const SESION = "sesion-papelera";
let acabadoId = "";

async function pedidoDePrueba() {
  const { pedidoId } = await guardarPliego(SESION, {
    acabadoId,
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
        copias: 4,
      },
    ],
  });

  const pedido = await db.pedido.findUniqueOrThrow({ where: { id: pedidoId } });
  return pedido;
}

beforeEach(async () => {
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.tramoPrecio.deleteMany();
  await db.acabado.deleteMany();

  const acabado = await db.acabado.create({
    data: {
      nombre: "Brillante",
      tramos: { create: [{ desdeStickers: 1, precioPorCopiaCents: 500 }] },
    },
  });
  acabadoId = acabado.id;
});

describe("papelera de pedidos (FR-046)", () => {
  it("un pedido en la papelera desaparece de las pantallas de trabajo", async () => {
    const pedido = await pedidoDePrueba();
    await db.pedido.update({ where: { id: pedido.id }, data: { estado: "pagado" } });

    expect(await listaDePedidos({})).toHaveLength(1);

    await moverAPapelera(pedido.codigo);

    expect(await listaDePedidos({})).toHaveLength(0);
    expect((await conteoPorEstado()).pagado).toBe(0);
  });

  it("pero sigue estando, y se puede recuperar entero", async () => {
    const pedido = await pedidoDePrueba();
    await moverAPapelera(pedido.codigo);

    const enPapelera = await pedidosEnPapelera();
    expect(enPapelera).toHaveLength(1);
    expect(enPapelera[0].codigo).toBe(pedido.codigo);

    await restaurarDePapelera(pedido.codigo);

    expect(await pedidosEnPapelera()).toHaveLength(0);
    expect(await listaDePedidos({})).toHaveLength(1);
    // Los pliegos nunca se tocaron.
    expect(await db.pliego.count()).toBe(1);
  });

  // Si el carrito del cliente se manda a la papelera, el cliente no debe
  // seguir viéndolo: empieza uno nuevo y no se encuentra un pedido fantasma.
  it("el cliente deja de ver su borrador", async () => {
    const pedido = await pedidoDePrueba();
    expect(await borradorDeSesion(SESION)).not.toBeNull();

    await moverAPapelera(pedido.codigo);

    expect(await borradorDeSesion(SESION)).toBeNull();
  });

  it("un carrito que nunca se pagó se puede borrar del todo", async () => {
    const pedido = await pedidoDePrueba();
    await moverAPapelera(pedido.codigo);
    await borrarDefinitivamente(pedido.codigo);

    expect(await db.pedido.count()).toBe(0);
    // Y se lleva sus pliegos y diseños con él.
    expect(await db.pliego.count()).toBe(0);
    expect(await db.disenoEnPliego.count()).toBe(0);
  });

  /**
   * Un pedido cobrado es un registro contable. En España las facturas hay
   * que conservarlas años, así que el panel no puede ofrecer un botón que
   * las destruya: se queda en la papelera, fuera de la vista.
   */
  it("un pedido que se pagó no se puede destruir", async () => {
    const pedido = await pedidoDePrueba();
    await db.pedido.update({
      where: { id: pedido.id },
      data: { estado: "pagado", pagadoEn: new Date() },
    });
    await moverAPapelera(pedido.codigo);

    await expect(borrarDefinitivamente(pedido.codigo)).rejects.toThrow();
    expect(await db.pedido.count()).toBe(1);
  });

  it("no se borra del todo algo que no está en la papelera", async () => {
    const pedido = await pedidoDePrueba();
    await expect(borrarDefinitivamente(pedido.codigo)).rejects.toThrow();
    expect(await db.pedido.count()).toBe(1);
  });

  it("no revienta con un código que no existe", async () => {
    await expect(moverAPapelera("ZZZZ-ZZZZ")).rejects.toThrow();
    await expect(restaurarDePapelera("ZZZZ-ZZZZ")).rejects.toThrow();
  });
});

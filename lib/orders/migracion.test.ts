import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { guardarPliego, resumenDePedido, type EntradaPliego } from "./index";
import { migrarPrecioCongelado } from "./migracion";

const SESION = "sesion-de-migracion";

let acabadoId = "";

function entrada(parcial: Partial<EntradaPliego> = {}): EntradaPliego {
  return {
    acabadoId,
    copiasCompletas: 1,
    disenos: [
      {
        publicId: "disenos/gato",
        sinFondo: true,
        sinMargenes: false,
        bordeMm: 0,
        anchoPx: 1200,
        altoPx: 1200,
        anchoMm: 40,
        altoMm: 40,
        copias: 6,
      },
    ],
    ...parcial,
  };
}

/** Deja el pliego como estaba antes del cambio: precio por copia congelado. */
async function congelarALaAntigua(pedidoId: string, precioPorCopiaCents: number) {
  await db.pliego.updateMany({
    where: { pedidoId },
    data: { precioPorCopiaCents, precioCongeladoCents: null },
  });
}

beforeEach(async () => {
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.acabado.deleteMany();

  const acabado = await db.acabado.create({
    data: {
      nombre: "Brillante",
      materialCents: 1000,
      multiplicadorPorMil: 3000,
      precioMinimoHojaCents: 0,
    },
  });
  acabadoId = acabado.id;
});

describe("migrarPrecioCongelado (FR-015a)", () => {
  // La prueba que importa de todo el cambio: los pedidos que ya se cobraron
  // valen exactamente lo mismo antes y después. Reescribir una factura ya
  // emitida es lo único que no se puede permitir aquí.
  it("un pedido pagado vale lo mismo antes y después de convertirlo", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada());
    // Modelo viejo: 5,00 € por copia × 6 stickers × 1 copia completa = 30,00 €.
    await congelarALaAntigua(pedidoId, 500);

    const { convertidos } = await migrarPrecioCongelado();
    expect(convertidos).toBe(1);

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalCents).toBe(3000);
  });

  it("las copias completas del pliego entran en la cuenta", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada({ copiasCompletas: 4 }));
    await congelarALaAntigua(pedidoId, 500);

    await migrarPrecioCongelado();

    // 5,00 € × 6 stickers × 4 copias = 120,00 €.
    const pliego = await db.pliego.findFirstOrThrow({ where: { pedidoId } });
    expect(pliego.precioCongeladoCents).toBe(12000);
  });

  it("un pliego de varias hojas se convierte por lo que se cobró de verdad", async () => {
    // 100 piezas de 40 mm no caben en una hoja: entran 54 y pasan a la
    // siguiente. En el modelo viejo se cobraban todas al mismo precio.
    const { pedidoId } = await guardarPliego(
      SESION,
      entrada({ disenos: [{ ...entrada().disenos[0], copias: 100 }] }),
    );
    await congelarALaAntigua(pedidoId, 500);

    await migrarPrecioCongelado();

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos[0].calculo.hojas.length).toBeGreaterThan(1);
    expect(resumen!.totalCents).toBe(500 * 100);
  });

  it("después de convertir, cambiar la escala ya no mueve lo pagado", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada());
    await congelarALaAntigua(pedidoId, 500);
    await migrarPrecioCongelado();

    await db.acabado.update({ where: { id: acabadoId }, data: { multiplicadorPorMil: 9900 } });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalCents).toBe(3000);
  });

  it("no toca los borradores, que siguen el catálogo", async () => {
    await guardarPliego(SESION, entrada());

    const { convertidos } = await migrarPrecioCongelado();
    expect(convertidos).toBe(0);

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos[0].precioCongelado).toBe(false);
    // Una hoja de 10,00 € de papel por el multiplicador ×3.
    expect(resumen!.totalCents).toBe(3000);
  });

  // Se ejecuta a mano y en más de una base. Si la segunda vez pisara algo, la
  // migración sería más peligrosa que el problema que arregla.
  it("pasarla dos veces no cambia nada", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada());
    await congelarALaAntigua(pedidoId, 500);

    await migrarPrecioCongelado();
    const primera = await db.pliego.findFirstOrThrow({ where: { pedidoId } });

    const segunda = await migrarPrecioCongelado();
    expect(segunda.convertidos).toBe(0);

    const despues = await db.pliego.findFirstOrThrow({ where: { pedidoId } });
    expect(despues.precioCongeladoCents).toBe(primera.precioCongeladoCents);
  });

  it("no pisa un importe que ya estuviera convertido", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada());
    await db.pliego.updateMany({
      where: { pedidoId },
      data: { precioPorCopiaCents: 500, precioCongeladoCents: 12345 },
    });

    await migrarPrecioCongelado();

    const pliego = await db.pliego.findFirstOrThrow({ where: { pedidoId } });
    expect(pliego.precioCongeladoCents).toBe(12345);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { limpiar, type AlmacenDeImagenes, type ImagenGuardada } from "./index";

const AHORA = new Date("2026-12-31T12:00:00Z");
const VIEJO = new Date("2026-10-01T12:00:00Z");
const RECIENTE = new Date("2026-12-20T12:00:00Z");

async function pedido(datos: { codigo: string; estado?: string; actualizado: Date; pagado?: boolean; publicId?: string }) {
  const acabado = await db.acabado.upsert({
    where: { id: "acabado-limpieza" },
    update: {},
    create: { id: "acabado-limpieza", nombre: "Papel adhesivo", materialCents: 500, precioHojaCents: 1400 },
  });
  const creado = await db.pedido.create({
    data: {
      codigo: datos.codigo,
      sessionToken: `s-${datos.codigo}`,
      estado: datos.estado ?? "borrador",
      ...(datos.pagado ? { pagadoEn: VIEJO, cobradoCents: 1400 } : {}),
    },
  });
  if (datos.publicId) {
    await db.pliego.create({
      data: {
        pedidoId: creado.id,
        acabadoId: acabado.id,
        disenos: {
          create: [{ publicId: datos.publicId, anchoPx: 100, altoPx: 100, anchoMm: 30, altoMm: 30, copias: 1, orden: 0 }],
        },
      },
    });
  }
  // actualizadoEn lo pone Prisma solo; se fuerza con SQL para simular el paso del tiempo.
  await db.$executeRaw`UPDATE Pedido SET actualizadoEn = ${datos.actualizado} WHERE id = ${creado.id}`;
}

function almacenFalso(imagenes: Record<string, ImagenGuardada[]>) {
  const borradas: string[] = [];
  const almacen: AlmacenDeImagenes = {
    listar: async (carpeta) => imagenes[carpeta] ?? [],
    borrar: async (ids) => {
      borradas.push(...ids);
    },
  };
  return { almacen, borradas };
}

beforeEach(async () => {
  await db.reembolso.deleteMany();
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.acabado.deleteMany();
});

describe("limpieza", () => {
  it("borra carritos viejos sin pagar y sus imágenes, y nada cobrado", async () => {
    await pedido({ codigo: "VIEJO1", actualizado: VIEJO, publicId: "disenos/abandonada" });
    await pedido({ codigo: "NUEVO1", actualizado: RECIENTE, publicId: "disenos/en-curso" });
    await pedido({ codigo: "PAGADO", estado: "enviado", actualizado: VIEJO, pagado: true, publicId: "disenos/vendida" });

    const { almacen, borradas } = almacenFalso({
      disenos: [
        { publicId: "disenos/abandonada", creadaEn: VIEJO },
        { publicId: "disenos/en-curso", creadaEn: VIEJO },
        { publicId: "disenos/vendida", creadaEn: VIEJO },
        { publicId: "disenos/sin-pedido-vieja", creadaEn: VIEJO },
        { publicId: "disenos/sin-pedido-reciente", creadaEn: RECIENTE },
      ],
      retoques: [{ publicId: "retoques/vieja", creadaEn: VIEJO }],
    });

    const r = await limpiar({ ahora: AHORA, almacen });

    expect(r).toEqual({
      pedidosBorrados: 1,
      pedidosAnonimizados: 0,
      imagenesBorradas: 3,
      imagenesRevisadas: 6,
      quedanImagenes: false,
    });
    expect(borradas.sort()).toEqual(["disenos/abandonada", "disenos/sin-pedido-vieja", "retoques/vieja"]);
    const quedan = (await db.pedido.findMany({ select: { codigo: true } })).map((p) => p.codigo).sort();
    expect(quedan).toEqual(["NUEVO1", "PAGADO"]);
  });

  it("sin Cloudinary solo borra los carritos", async () => {
    await pedido({ codigo: "VIEJO2", actualizado: VIEJO });
    expect(await limpiar({ ahora: AHORA, almacen: null })).toEqual({
      pedidosBorrados: 1,
      pedidosAnonimizados: 0,
      imagenesBorradas: 0,
      imagenesRevisadas: null,
      quedanImagenes: false,
    });
  });

  it("no acepta menos de una semana de margen", async () => {
    await expect(limpiar({ dias: 1, almacen: null })).rejects.toThrow();
  });
});

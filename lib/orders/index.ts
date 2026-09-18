import { z } from "zod";
import { db } from "@/lib/db";
import { ErrorDeCliente } from "@/lib/errores";
import { generarCodigo } from "./codigo";
import {
  avisoDeResolucion,
  calcularPliego,
  type AvisoResolucion,
  type CalculoPliego,
} from "./calculo";
import {
  BORDE_MAX_MM,
  LADO_MAX_MM,
  LARGO_MAXIMO_NOTA,
  MAX_COPIAS_COMPLETAS,
  MAX_COPIAS_DISENO,
  MAX_DISENOS_PLIEGO,
} from "@/lib/piezas/limites";

/**
 * El pedido en construcción (FR-013, FR-014).
 *
 * Solo corre en el servidor. El cliente compra como invitado: su pedido se
 * reconoce por un identificador de sesión guardado en una cookie, sin
 * cuenta ni contraseña. Ese identificador es la llave, así que toda
 * operación comprueba que el pliego pertenece a quien lo pide.
 *
 * Aquí no entra ningún importe venido del navegador: se reciben medidas y
 * cantidades, y el precio se recalcula (constitución, principio IV).
 */

const ESTADO_BORRADOR = "borrador";

// El límite vive en lib/piezas/limites porque el navegador también lo
// necesita, y ese módulo no arrastra la base de datos.
export { LARGO_MAXIMO_NOTA };

const disenoSchema = z.object({
  publicId: z.string().min(1).max(300),
  sinFondo: z.boolean(),
  sinMargenes: z.boolean(),
  bordeMm: z.number().min(0).max(BORDE_MAX_MM),
  anchoPx: z.number().int().min(0).max(30_000),
  altoPx: z.number().int().min(0).max(30_000),
  anchoMm: z.number().int().min(1).max(LADO_MAX_MM),
  altoMm: z.number().int().min(1).max(LADO_MAX_MM),
  copias: z.number().int().min(1).max(MAX_COPIAS_DISENO),
});

const pliegoSchema = z.object({
  pliegoId: z.string().min(1).max(64).optional(),
  acabadoId: z.string().min(1).max(64),
  copiasCompletas: z.number().int().min(1).max(MAX_COPIAS_COMPLETAS),
  disenos: z.array(disenoSchema).min(1).max(MAX_DISENOS_PLIEGO),
});

export type EntradaPliego = z.infer<typeof pliegoSchema>;

/** El borrador de esta sesión, si lo hay. Un pedido ya pagado no cuenta. */
export function borradorDeSesion(sessionToken: string) {
  return db.pedido.findFirst({
    where: { sessionToken, estado: ESTADO_BORRADOR },
    orderBy: { creadoEn: "desc" },
  });
}

/** El borrador de esta sesión; si no hay ninguno, se crea. */
export async function pedidoBorrador(sessionToken: string) {
  const existente = await borradorDeSesion(sessionToken);
  if (existente) return existente;

  // El código es aleatorio y la columna es única: si dos pedidos cayeran en
  // el mismo (improbable, pero posible), se reintenta en vez de fallarle al
  // cliente.
  for (let intento = 0; intento < 5; intento++) {
    try {
      return await db.pedido.create({
        data: { codigo: generarCodigo(), sessionToken, estado: ESTADO_BORRADOR },
      });
    } catch (error) {
      if (!esCodigoRepetido(error) || intento === 4) throw error;
    }
  }

  throw new Error("No se pudo generar un código de pedido único");
}

export type ResultadoGuardado = { pedidoId: string; pliegoId: string };

/**
 * Guarda un pliego en el borrador: lo crea si es nuevo, o sustituye sus
 * diseños si se está editando uno que ya estaba (FR-013).
 *
 * Los diseños se reemplazan enteros en vez de ir comparándolos uno a uno:
 * es más simple y no deja restos de una edición a medias.
 */
export async function guardarPliego(
  sessionToken: string,
  entrada: EntradaPliego,
): Promise<ResultadoGuardado> {
  const datos = pliegoSchema.parse(entrada);

  const acabado = await db.acabado.findFirst({
    where: { id: datos.acabadoId, activo: true },
  });
  if (!acabado) {
    throw new ErrorDeCliente("Ese acabado ya no está disponible. Elige otro para seguir.");
  }

  const pedido = await pedidoBorrador(sessionToken);

  if (datos.pliegoId) {
    const suyo = await db.pliego.findFirst({
      where: { id: datos.pliegoId, pedidoId: pedido.id },
    });
    if (!suyo) throw new ErrorDeCliente("Ese pliego ya no está en tu pedido.");
  }

  // Todo en una transacción: un pliego a medio guardar, con los diseños
  // viejos borrados y los nuevos sin escribir, sería peor que no guardar.
  const pliegoId = await db.$transaction(async (tx) => {
    const pliego = datos.pliegoId
      ? await tx.pliego.update({
          where: { id: datos.pliegoId },
          data: { acabadoId: datos.acabadoId, copiasCompletas: datos.copiasCompletas },
        })
      : await tx.pliego.create({
          data: {
            pedidoId: pedido.id,
            acabadoId: datos.acabadoId,
            copiasCompletas: datos.copiasCompletas,
          },
        });

    await tx.disenoEnPliego.deleteMany({ where: { pliegoId: pliego.id } });
    await tx.disenoEnPliego.createMany({
      data: datos.disenos.map((diseno, orden) => ({ ...diseno, pliegoId: pliego.id, orden })),
    });

    return pliego.id;
  });

  return { pedidoId: pedido.id, pliegoId };
}

/**
 * Guarda la aclaración que el cliente escribe en el paso 2 (FR-044).
 *
 * Va aparte de `guardarPliego` a propósito: el editor no sabe nada de
 * notas, y así editar un pliego no se lleva por delante lo que el cliente
 * escribió después.
 */
export async function guardarNota(
  sessionToken: string,
  pliegoId: string,
  nota: string,
): Promise<void> {
  const limpia = nota.trim();
  if (limpia.length > LARGO_MAXIMO_NOTA) {
    throw new ErrorDeCliente(
      `La nota es demasiado larga: caben ${LARGO_MAXIMO_NOTA} caracteres.`,
    );
  }

  const pliego = await db.pliego.findFirst({
    where: { id: pliegoId, pedido: { sessionToken, estado: ESTADO_BORRADOR } },
  });
  if (!pliego) throw new ErrorDeCliente("Ese pliego ya no está en tu pedido.");

  // Una nota en blanco es no tener nota: así el panel no enseña un aviso
  // vacío y el archivo de producción no marca nada.
  await db.pliego.update({
    where: { id: pliego.id },
    data: { nota: limpia.length > 0 ? limpia : null },
  });
}

/** Quita un pliego del borrador (FR-013). Sus diseños se van con él. */
export async function eliminarPliego(sessionToken: string, pliegoId: string): Promise<void> {
  const pliego = await db.pliego.findFirst({
    where: { id: pliegoId, pedido: { sessionToken, estado: ESTADO_BORRADOR } },
  });
  if (!pliego) throw new ErrorDeCliente("Ese pliego ya no está en tu pedido.");

  await db.pliego.delete({ where: { id: pliego.id } });
}

export type DisenoResumen = {
  id: string;
  publicId: string;
  sinFondo: boolean;
  sinMargenes: boolean;
  bordeMm: number;
  anchoPx: number;
  altoPx: number;
  anchoMm: number;
  altoMm: number;
  /** Copias pedidas. */
  copias: number;
  /** Copias que de verdad entraron en las hojas: es lo que se cobra. */
  colocadas: number;
  aviso: AvisoResolucion | null;
};

export type PliegoResumen = {
  id: string;
  acabado: { id: string; nombre: string };
  copiasCompletas: number;
  /** Aclaración escrita por el cliente (FR-044). */
  nota: string | null;
  /** El precio ya está congelado y no seguirá al catálogo (FR-015a). */
  precioCongelado: boolean;
  disenos: DisenoResumen[];
  calculo: CalculoPliego;
};

export type ResumenPedido = {
  id: string;
  codigo: string;
  estado: string;
  pliegos: PliegoResumen[];
  hojasTotales: number;
  stickersTotales: number;
  totalCents: number;
  produccion: { diasMin: number; diasMax: number };
};

/** Todo lo que hace falta para pintar el paso 2 (FR-012). */
export async function resumenDePedido(sessionToken: string): Promise<ResumenPedido | null> {
  const borrador = await borradorDeSesion(sessionToken);
  if (!borrador) return null;
  return resumenDePedidoId(borrador.id);
}

export async function resumenDePedidoId(pedidoId: string): Promise<ResumenPedido | null> {
  const pedido = await db.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      pliegos: {
        orderBy: { creadoEn: "asc" },
        include: {
          acabado: { include: { tramos: { orderBy: { desdeStickers: "asc" } } } },
          disenos: { orderBy: { orden: "asc" } },
        },
      },
    },
  });
  if (!pedido) return null;

  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });

  const pliegos: PliegoResumen[] = pedido.pliegos.map((pliego) => {
    const calculo = calcularPliego(
      pliego.disenos.map((d) => ({
        id: d.id,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
      })),
      {
        tramos: pliego.acabado.tramos,
        copiasCompletas: pliego.copiasCompletas,
        precioPorCopiaCents: pliego.precioPorCopiaCents,
      },
    );

    return {
      id: pliego.id,
      acabado: { id: pliego.acabado.id, nombre: pliego.acabado.nombre },
      copiasCompletas: pliego.copiasCompletas,
      nota: pliego.nota,
      precioCongelado: pliego.precioPorCopiaCents !== null,
      calculo,
      disenos: pliego.disenos.map((d) => ({
        id: d.id,
        publicId: d.publicId,
        sinFondo: d.sinFondo,
        sinMargenes: d.sinMargenes,
        bordeMm: d.bordeMm,
        anchoPx: d.anchoPx,
        altoPx: d.altoPx,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
        colocadas: calculo.colocadasPorDiseno[d.id] ?? 0,
        aviso: avisoDeResolucion(d),
      })),
    };
  });

  return {
    id: pedido.id,
    codigo: pedido.codigo,
    estado: pedido.estado,
    pliegos,
    hojasTotales: pliegos.reduce(
      (total, p) => total + p.calculo.hojas.length * p.copiasCompletas,
      0,
    ),
    stickersTotales: pliegos.reduce((total, p) => total + p.calculo.stickersTotales, 0),
    totalCents: pliegos.reduce((total, p) => total + p.calculo.precioCents, 0),
    produccion: {
      diasMin: ajustes?.diasProduccionMin ?? 1,
      diasMax: ajustes?.diasProduccionMax ?? 2,
    },
  };
}

/**
 * Fija el precio de cada pliego tal y como está ahora (FR-015a).
 *
 * Se llama al cobrar. A partir de ahí, cambiar los tramos desde el panel ya
 * no toca lo que este cliente pagó: lo contrario sería reescribir una
 * factura después de emitirla.
 */
export async function congelarPrecios(pedidoId: string): Promise<void> {
  const resumen = await resumenDePedidoId(pedidoId);
  if (!resumen) throw new Error(`No existe el pedido ${pedidoId}`);

  await db.$transaction(
    resumen.pliegos.map((pliego) =>
      db.pliego.update({
        where: { id: pliego.id },
        data: { precioPorCopiaCents: pliego.calculo.precioPorCopiaCents },
      }),
    ),
  );
}

function esCodigoRepetido(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

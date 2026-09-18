import { db } from "@/lib/db";
import { resumenDePedidoId, type ResumenPedido } from "@/lib/orders";
import { costePedidoCents, costePliegoCents, margenCents } from "@/lib/orders/costes";
import { normalizarCodigo } from "@/lib/orders/codigo";

/**
 * Lo que ve el administrador (FR-026, FR-040). Solo servidor: aquí salen
 * los costes del taller, que no deben llegar nunca al navegador de un
 * cliente.
 */

export const ESTADOS = ["borrador", "pagado", "en_produccion", "enviado"] as const;
export type Estado = (typeof ESTADOS)[number];

export const NOMBRE_ESTADO: Record<Estado, string> = {
  borrador: "Sin terminar",
  pagado: "Pagado",
  en_produccion: "En producción",
  enviado: "Enviado",
};

export function esEstado(valor: string): valor is Estado {
  return (ESTADOS as readonly string[]).includes(valor);
}

export async function conteoPorEstado(): Promise<Record<Estado, number>> {
  const filas = await db.pedido.groupBy({ by: ["estado"], _count: { _all: true } });

  const conteo = Object.fromEntries(ESTADOS.map((estado) => [estado, 0])) as Record<
    Estado,
    number
  >;
  for (const fila of filas) {
    if (esEstado(fila.estado)) conteo[fila.estado] = fila._count._all;
  }
  return conteo;
}

export type FilaPedido = {
  codigo: string;
  estado: string;
  email: string | null;
  creadoEn: Date;
  pliegos: number;
};

/**
 * Lista de pedidos, de más nuevo a más viejo (FR-026). La búsqueda acepta
 * el código escrito de cualquier manera y también un correo.
 */
export async function listaDePedidos(opciones: {
  estado?: string;
  busqueda?: string;
  limite?: number;
}): Promise<FilaPedido[]> {
  const busqueda = opciones.busqueda?.trim() ?? "";
  const codigo = busqueda ? normalizarCodigo(busqueda) : null;

  const pedidos = await db.pedido.findMany({
    where: {
      ...(opciones.estado && esEstado(opciones.estado) ? { estado: opciones.estado } : {}),
      ...(busqueda
        ? {
            OR: [
              // Si lo escrito es un código completo se busca exacto; si no,
              // se busca como principio de código, que es lo que pasa
              // cuando alguien lo lee a medias por teléfono.
              codigo ? { codigo } : { codigo: { startsWith: busqueda.toUpperCase() } },
              { usuario: { email: { contains: busqueda.toLowerCase() } } },
            ],
          }
        : {}),
    },
    orderBy: { creadoEn: "desc" },
    take: opciones.limite ?? 100,
    include: { usuario: true, _count: { select: { pliegos: true } } },
  });

  return pedidos.map((pedido) => ({
    codigo: pedido.codigo,
    estado: pedido.estado,
    email: pedido.usuario?.email ?? null,
    creadoEn: pedido.creadoEn,
    pliegos: pedido._count.pliegos,
  }));
}

export type DesglosePliego = {
  id: string;
  acabado: string;
  hojasPorJuego: number;
  stickersPorJuego: number;
  copiasCompletas: number;
  cobradoCents: number;
  costeCents: number;
};

export type DetallePedido = {
  resumen: ResumenPedido;
  email: string | null;
  creadoEn: Date;
  desglose: DesglosePliego[];
  costeCents: number;
  margenCents: number;
  /** Lo que cuesta el embalaje: va aparte porque no es de ningún pliego. */
  costeFijoCents: number;
};

export async function detalleDePedido(codigoBuscado: string): Promise<DetallePedido | null> {
  const codigo = normalizarCodigo(codigoBuscado);
  if (!codigo) return null;

  const pedido = await db.pedido.findUnique({
    where: { codigo },
    include: {
      usuario: true,
      pliegos: { include: { acabado: true } },
    },
  });
  if (!pedido) return null;

  const resumen = await resumenDePedidoId(pedido.id);
  if (!resumen) return null;

  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  const tarifas = {
    costeManipulacionStickerCents: ajustes?.costeManipulacionStickerCents ?? 0,
    costeFijoPedidoCents: ajustes?.costeFijoPedidoCents ?? 0,
  };

  const costesPorPliego = new Map(
    pedido.pliegos.map((pliego) => [
      pliego.id,
      {
        costeHojaCents: pliego.acabado.costeHojaCents,
        costeImpresionCents: pliego.acabado.costeImpresionCents,
      },
    ]),
  );

  const entradas = resumen.pliegos.map((pliego) => ({
    pliego,
    costes: {
      hojasPorJuego: pliego.calculo.hojas.length,
      stickersPorJuego: pliego.calculo.stickersPorJuego,
      copiasCompletas: pliego.copiasCompletas,
      costeHojaCents: costesPorPliego.get(pliego.id)?.costeHojaCents ?? 0,
      costeImpresionCents: costesPorPliego.get(pliego.id)?.costeImpresionCents ?? 0,
    },
  }));

  const costeTotal = costePedidoCents(
    entradas.map((entrada) => entrada.costes),
    tarifas,
  );

  return {
    resumen,
    email: pedido.usuario?.email ?? null,
    creadoEn: pedido.creadoEn,
    desglose: entradas.map(({ pliego, costes }) => ({
      id: pliego.id,
      acabado: pliego.acabado.nombre,
      hojasPorJuego: costes.hojasPorJuego,
      stickersPorJuego: costes.stickersPorJuego,
      copiasCompletas: costes.copiasCompletas,
      cobradoCents: pliego.calculo.precioCents,
      costeCents: costePliegoCents(costes, tarifas),
    })),
    costeCents: costeTotal,
    margenCents: margenCents(resumen.totalCents, costeTotal),
    costeFijoCents: tarifas.costeFijoPedidoCents,
  };
}

/** Cambio de estado desde el panel (FR-026). */
export async function cambiarEstado(codigo: string, estado: Estado): Promise<void> {
  const normalizado = normalizarCodigo(codigo);
  if (!normalizado) throw new Error("Código de pedido no válido");

  await db.pedido.update({ where: { codigo: normalizado }, data: { estado } });
}

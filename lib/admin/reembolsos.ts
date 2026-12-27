import { db } from "@/lib/db";
import { formatearEuros } from "@/lib/money";
import { normalizarCodigo } from "@/lib/orders/codigo";
import { pasarela as pasarelaConfigurada, type PasarelaDePago } from "@/lib/payments";
import { carteroResend, type Cartero } from "@/lib/correo/enviar";
import { correoDeReembolso, idiomaDe } from "@/lib/correo/plantillas";

/**
 * Devolver dinero al cliente desde el panel, y si hace falta, cancelar el
 * pedido.
 *
 * Casos de uso: una imagen que no se puede imprimir (derechos, contenido),
 * un pedido que llegó mal y el cliente prefiere el dinero, o un cliente
 * que se arrepiente antes de que se imprima.
 *
 * Orden de las cosas: primero se devuelve en el proveedor y después se
 * apunta aquí. Al revés, un fallo del proveedor dejaría apuntada una
 * devolución que nunca se hizo. Si lo que falla es apuntarlo, el dinero ya
 * ha salido: se escribe bien alto en el registro para que no pase
 * desapercibido.
 */

const ESTADOS_CANCELABLES = new Set(["pagado", "en_produccion"]);
const MOTIVO_MAX = 300;

export type PeticionDevolucion = {
  importeCents: number;
  motivo: string;
  /** Además de devolver, cancelar el pedido: ya no se imprime ni se envía. */
  cancelar: boolean;
};

export type ResultadoDevolucion =
  | { ok: true; importeCents: number; cancelado: boolean; correo: "enviado" | "fallo" | "sin-correo" }
  | { ok: false; error: string };

/** Lo que aún se puede devolver de un pedido. */
export function devolvible(pedido: { cobradoCents: number | null; reembolsadoCents: number }): number {
  return Math.max(0, (pedido.cobradoCents ?? 0) - pedido.reembolsadoCents);
}

export async function devolverDinero(
  codigoBuscado: string,
  peticion: PeticionDevolucion,
  dependencias: { pasarela?: PasarelaDePago; cartero?: Cartero } = {},
): Promise<ResultadoDevolucion> {
  const codigo = normalizarCodigo(codigoBuscado);
  if (!codigo) return { ok: false, error: "Código de pedido no válido." };

  const pedido = await db.pedido.findUnique({
    where: { codigo },
    include: { envio: true, _count: { select: { reembolsos: true } } },
  });
  if (!pedido) return { ok: false, error: `No existe el pedido ${codigo}.` };
  // Las tres cosas, no solo la referencia: `referenciaPago` y
  // `cobradoCents` se escriben al abrir la sesión de pago, **antes** de que
  // el cliente pague, así que un carrito abandonado que llegó a la pasarela
  // aparecía como devolvible por todo su importe.
  if (!pedido.referenciaPago || pedido.cobradoCents === null || pedido.pagadoEn === null) {
    return { ok: false, error: "Este pedido no se ha cobrado: no hay nada que devolver." };
  }

  const motivo = peticion.motivo.trim();
  if (!motivo) return { ok: false, error: "Escribe el motivo de la devolución." };
  if (motivo.length > MOTIVO_MAX) return { ok: false, error: `El motivo no puede pasar de ${MOTIVO_MAX} letras.` };

  const importe = peticion.importeCents;
  if (!Number.isInteger(importe) || importe <= 0) return { ok: false, error: "El importe tiene que ser mayor que cero." };

  const maximo = devolvible(pedido);
  if (importe > maximo) {
    return {
      ok: false,
      error:
        maximo === 0
          ? "Ya se ha devuelto todo lo que se cobró."
          : `Como mucho se pueden devolver ${formatearEuros(maximo)}.`,
    };
  }

  if (peticion.cancelar && !ESTADOS_CANCELABLES.has(pedido.estado)) {
    return {
      ok: false,
      error:
        pedido.estado === "cancelado"
          ? "El pedido ya estaba cancelado."
          : "Un pedido enviado no se puede cancelar. Puedes devolver el dinero sin cancelarlo.",
    };
  }

  // Una clave por devolución: si el botón se pulsa dos veces a la vez, las
  // dos llevan la misma y el proveedor solo devuelve una. Lleva dentro el
  // importe porque dos devoluciones distintas pulsadas a la vez llevarían
  // si no la misma clave, y el proveedor haría solo la primera.
  const idempotencia = `${codigo}-reembolso-${pedido._count.reembolsos + 1}-${importe}`;

  let referencia: string;
  try {
    const hecho = await (dependencias.pasarela ?? pasarelaConfigurada()).reembolsar({
      referenciaPago: pedido.referenciaPago,
      importeCents: importe,
      idempotencia,
    });
    referencia = hecho.referencia;
  } catch (error) {
    console.error(`[reembolso] ${codigo}: el proveedor no ha devuelto el dinero:`, error);
    return {
      ok: false,
      error: "El proveedor de pago no ha hecho la devolución. No se ha devuelto nada: vuelve a probar.",
    };
  }

  let reembolsoId: string;
  try {
    reembolsoId = await db.$transaction(async (tx) => {
      const creado = await tx.reembolso.create({
        data: { pedidoId: pedido.id, importeCents: importe, motivo, cancela: peticion.cancelar, referencia },
      });
      await tx.pedido.update({
        where: { id: pedido.id },
        data: {
          reembolsadoCents: { increment: importe },
          ...(peticion.cancelar ? { estado: "cancelado", canceladoEn: new Date() } : {}),
        },
      });
      return creado.id;
    });
  } catch (error) {
    // Si dos peticiones llegaron a la vez, la segunda trae la misma
    // referencia (misma clave de idempotencia) y choca aquí: el dinero solo
    // salió una vez y ya está apuntado.
    const yaApuntado = await db.reembolso.findUnique({ where: { referencia } });
    if (yaApuntado) return { ok: false, error: "Esta devolución ya estaba hecha." };
    console.error(
      `[reembolso] ${codigo}: DINERO DEVUELTO (${formatearEuros(importe)}, ${referencia}) PERO SIN APUNTAR:`,
      error,
    );
    return {
      ok: false,
      error: `El dinero se ha devuelto (${referencia}), pero no se ha podido apuntar en el pedido. Avisa antes de repetirlo.`,
    };
  }

  const correo = await avisarDeReembolso(reembolsoId, dependencias.cartero);
  return { ok: true, importeCents: importe, cancelado: peticion.cancelar, correo };
}

/** Manda el correo de una devolución. Nunca lanza; no lo manda dos veces. */
export async function avisarDeReembolso(
  reembolsoId: string,
  cartero: Cartero = carteroResend,
): Promise<"enviado" | "fallo" | "sin-correo"> {
  try {
    const reembolso = await db.reembolso.findUnique({
      where: { id: reembolsoId },
      include: { pedido: { include: { envio: true } } },
    });
    if (!reembolso?.pedido.envio) return "sin-correo";
    if (reembolso.correoEn) return "enviado";

    const { pedido } = reembolso;
    const envio = pedido.envio!;
    const correo = correoDeReembolso(
      {
        codigo: pedido.codigo,
        nombre: envio.nombre,
        idioma: idiomaDe(pedido.idioma),
        totalCents: pedido.cobradoCents ?? 0,
        contacto: process.env.NEXT_PUBLIC_CONTACTO_EMAIL || null,
      },
      { importeCents: reembolso.importeCents, cancela: reembolso.cancela, totalDevueltoCents: pedido.reembolsadoCents },
    );

    const resultado = await cartero({ para: envio.email, correo, idempotencia: `reembolso-${reembolso.referencia}` });
    if (!resultado.ok) {
      console.error(`[correo] ${pedido.codigo}: no ha salido el correo de la devolución: ${resultado.error}`);
      return "fallo";
    }
    await db.reembolso.update({ where: { id: reembolsoId }, data: { correoEn: new Date() } });
    return "enviado";
  } catch (error) {
    console.error(`[correo] devolución ${reembolsoId}: fallo al preparar el correo:`, error);
    return "fallo";
  }
}

export type FilaReembolso = {
  importeCents: number;
  motivo: string;
  cancela: boolean;
  referencia: string;
  creadoEn: Date;
  correoEnviado: boolean;
};

/** Lo que el panel enseña de las devoluciones de un pedido. */
export async function devolucionesDe(codigoBuscado: string): Promise<{
  cobradoCents: number | null;
  reembolsadoCents: number;
  devolvibleCents: number;
  estado: string;
  lista: FilaReembolso[];
} | null> {
  const codigo = normalizarCodigo(codigoBuscado);
  if (!codigo) return null;
  const pedido = await db.pedido.findUnique({
    where: { codigo },
    include: { reembolsos: { orderBy: { creadoEn: "asc" } } },
  });
  if (!pedido) return null;
  return {
    cobradoCents: pedido.cobradoCents,
    reembolsadoCents: pedido.reembolsadoCents,
    // Solo se ofrece devolver lo que de verdad se cobró: un carrito que
    // llegó a la pasarela y nadie pagó ya tiene referencia e importe.
    devolvibleCents: pedido.referenciaPago && pedido.pagadoEn ? devolvible(pedido) : 0,
    estado: pedido.estado,
    lista: pedido.reembolsos.map((r) => ({
      importeCents: r.importeCents,
      motivo: r.motivo,
      cancela: r.cancela,
      referencia: r.referencia,
      creadoEn: r.creadoEn,
      correoEnviado: r.correoEn !== null,
    })),
  };
}

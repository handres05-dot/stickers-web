/**
 * Manda al cliente el correo que toca según el estado de su pedido.
 *
 * Cada correo sale **una sola vez**: el aviso de pago puede llegar repetido
 * y el pedido se puede mover adelante y atrás desde el panel. Por eso cada
 * uno deja su fecha en el pedido y, si ya la tiene, no se vuelve a mandar.
 *
 * Nunca lanza. Un correo que falla no puede deshacer un pago ni impedir que
 * el taller marque un pedido como enviado: se apunta en el registro y ya.
 */

import { db } from "@/lib/db";
import { resumenDePedidoId } from "@/lib/orders";
import { carteroResend, type Cartero } from "./enviar";
import { correoParaCliente, idiomaDe, type DatosDelCorreo, type TipoDeCorreo } from "./plantillas";

const CAMPO: Record<TipoDeCorreo, "correoPagadoEn" | "correoProduccionEn" | "correoEnviadoEn"> = {
  pagado: "correoPagadoEn",
  produccion: "correoProduccionEn",
  enviado: "correoEnviadoEn",
};

/** El correo que corresponde a cada estado del pedido, si hay alguno. */
export function correoDelEstado(estado: string): TipoDeCorreo | null {
  if (estado === "pagado") return "pagado";
  if (estado === "en_produccion") return "produccion";
  if (estado === "enviado") return "enviado";
  return null;
}

export type ResultadoAviso = "enviado" | "ya-estaba" | "sin-datos" | "fallo";

export async function avisarAlCliente(
  pedidoId: string,
  tipo: TipoDeCorreo,
  cartero: Cartero = carteroResend,
): Promise<ResultadoAviso> {
  try {
    const pedido = await db.pedido.findUnique({ where: { id: pedidoId }, include: { envio: true } });
    if (!pedido || !pedido.envio) return "sin-datos";
    if (pedido[CAMPO[tipo]] !== null) return "ya-estaba";

    const resumen = await resumenDePedidoId(pedidoId);
    if (!resumen) return "sin-datos";

    const datos = datosDelCorreo(pedido, pedido.envio, resumen);
    const resultado = await cartero({
      para: pedido.envio.email,
      correo: correoParaCliente(tipo, datos),
      idempotencia: `${pedido.codigo}-${tipo}`,
    });

    if (!resultado.ok) {
      console.error(`[correo] ${pedido.codigo}: no ha salido el correo «${tipo}»: ${resultado.error}`);
      return "fallo";
    }

    // Un correo simulado no se apunta como enviado: si se apuntara, el día
    // que se configure Resend esos avisos ya no saldrían nunca, porque el
    // pedido diría que ya los recibió.
    if (resultado.simulado) {
      console.info(`[correo] ${pedido.codigo}: «${tipo}» simulado, no se apunta como enviado`);
      return "enviado";
    }

    await db.pedido.update({ where: { id: pedidoId }, data: { [CAMPO[tipo]]: new Date() } });
    return "enviado";
  } catch (error) {
    console.error(`[correo] pedido ${pedidoId}: fallo al preparar el correo «${tipo}»:`, error);
    return "fallo";
  }
}

type PedidoConIdioma = { codigo: string; idioma: string; cobradoCents: number | null };
type EnvioGuardado = {
  nombre: string;
  calle: string;
  detalle: string | null;
  codigoPostal: string;
  ciudad: string;
  provincia: string;
  metodoNombre: string;
  precioCents: number;
  puntoNombre: string | null;
  numeroSeguimiento: string | null;
};
type Resumen = NonNullable<Awaited<ReturnType<typeof resumenDePedidoId>>>;

export function datosDelCorreo(pedido: PedidoConIdioma, envio: EnvioGuardado, resumen: Resumen): DatosDelCorreo {
  // Un material puede venir en varios pliegos: se suman.
  const porMaterial = new Map<string, { nombre: string; hojas: number; stickers: number }>();
  for (const pliego of resumen.pliegos) {
    const actual = porMaterial.get(pliego.acabado.id) ?? { nombre: pliego.acabado.nombre, hojas: 0, stickers: 0 };
    actual.hojas += pliego.calculo.hojas.length * pliego.copiasCompletas;
    actual.stickers += pliego.calculo.stickersTotales;
    porMaterial.set(pliego.acabado.id, actual);
  }

  return {
    codigo: pedido.codigo,
    nombre: envio.nombre,
    idioma: idiomaDe(pedido.idioma),
    materiales: [...porMaterial.values()],
    totalCents: pedido.cobradoCents ?? resumen.totalConEnvioCents,
    envio: {
      metodo: envio.metodoNombre,
      precioCents: envio.precioCents,
      puntoDeRecogida: envio.puntoNombre,
      direccion: [
        envio.calle,
        envio.detalle ?? "",
        `${envio.codigoPostal} ${envio.ciudad}`,
        envio.provincia,
      ].filter((linea) => linea.trim().length > 0),
    },
    plazo: resumen.produccion,
    numeroSeguimiento: envio.numeroSeguimiento,
    contacto: process.env.NEXT_PUBLIC_CONTACTO_EMAIL || null,
  };
}

import { db } from "@/lib/db";
import { configCloudinary } from "@/lib/images/cloudinary";

/**
 * Limpieza periódica: lo que nadie va a volver a usar se borra.
 *
 * Dos cosas, y nunca un pedido cobrado:
 *
 * 1. Carritos abandonados: pedidos sin pagar que nadie ha tocado en
 *    `dias` días. La cookie del carrito dura 30 días desde que se creó, así
 *    que pasado ese tiempo su dueño ya no puede volver a ellos.
 * 2. Imágenes huérfanas: las subidas hace más de `dias` días que ya no
 *    aparecen en ningún pedido (el cliente las subió y no siguió, o eran
 *    de un carrito que se acaba de borrar).
 *
 * Es lo que promete la política de privacidad: las imágenes se guardan
 * mientras hacen falta para el pedido.
 */

export const DIAS_POR_DEFECTO = 30;
const CARPETAS = ["disenos", "retoques", "recortes"] as const;

export type ImagenGuardada = { publicId: string; creadaEn: Date };

/** Dónde viven las imágenes. Cloudinary en la tienda; uno falso en pruebas. */
export interface AlmacenDeImagenes {
  listar(carpeta: string): Promise<ImagenGuardada[]>;
  borrar(publicIds: string[]): Promise<void>;
}

export type ResultadoLimpieza = {
  pedidosBorrados: number;
  imagenesBorradas: number;
  /** Null si no había almacén configurado (en desarrollo sin Cloudinary). */
  imagenesRevisadas: number | null;
};

export async function limpiar(
  opciones: { dias?: number; ahora?: Date; almacen?: AlmacenDeImagenes | null } = {},
): Promise<ResultadoLimpieza> {
  const dias = opciones.dias ?? DIAS_POR_DEFECTO;
  if (!Number.isInteger(dias) || dias < 7) throw new Error("La limpieza necesita al menos 7 días de margen");
  const limite = new Date((opciones.ahora ?? new Date()).getTime() - dias * 24 * 60 * 60 * 1000);

  // 1. Carritos abandonados. Las tres condiciones a la vez: un pedido con
  // fecha de pago o fuera de borrador es un registro contable.
  const { count: pedidosBorrados } = await db.pedido.deleteMany({
    where: { estado: "borrador", pagadoEn: null, cobradoCents: null, actualizadoEn: { lt: limite } },
  });

  const almacen = opciones.almacen === undefined ? almacenCloudinary() : opciones.almacen;
  if (!almacen) return { pedidosBorrados, imagenesBorradas: 0, imagenesRevisadas: null };

  // 2. Imágenes huérfanas. Se mira lo que se usa *después* de borrar los
  // carritos, para que sus imágenes caigan en la misma pasada.
  const enUso = new Set<string>();
  const disenos = await db.disenoEnPliego.findMany({ select: { publicId: true, publicIdOriginal: true } });
  for (const d of disenos) {
    enUso.add(d.publicId);
    if (d.publicIdOriginal) enUso.add(d.publicIdOriginal);
  }

  let revisadas = 0;
  const aBorrar: string[] = [];
  for (const carpeta of CARPETAS) {
    const imagenes = await almacen.listar(carpeta);
    revisadas += imagenes.length;
    for (const imagen of imagenes) {
      if (imagen.creadaEn < limite && !enUso.has(imagen.publicId)) aBorrar.push(imagen.publicId);
    }
  }

  // Cloudinary borra como mucho 100 de una vez.
  for (let i = 0; i < aBorrar.length; i += 100) {
    await almacen.borrar(aBorrar.slice(i, i + 100));
  }

  return { pedidosBorrados, imagenesBorradas: aBorrar.length, imagenesRevisadas: revisadas };
}

/** El almacén de verdad, o null si Cloudinary no está configurado. */
export function almacenCloudinary(): AlmacenDeImagenes | null {
  let config: ReturnType<typeof configCloudinary>;
  try {
    config = configCloudinary();
  } catch {
    return null;
  }
  const base = `https://api.cloudinary.com/v1_1/${config.cloudName}/resources/image/upload`;
  const auth = `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64")}`;

  return {
    async listar(carpeta) {
      const imagenes: ImagenGuardada[] = [];
      let cursor: string | undefined;
      do {
        const url = new URL(base);
        url.searchParams.set("prefix", `${carpeta}/`);
        url.searchParams.set("max_results", "500");
        if (cursor) url.searchParams.set("next_cursor", cursor);
        const respuesta = await fetch(url, { headers: { Authorization: auth } });
        if (!respuesta.ok) throw new Error(`Cloudinary no deja listar ${carpeta} (${respuesta.status})`);
        const datos = (await respuesta.json()) as {
          resources: { public_id: string; created_at: string }[];
          next_cursor?: string;
        };
        for (const r of datos.resources) imagenes.push({ publicId: r.public_id, creadaEn: new Date(r.created_at) });
        cursor = datos.next_cursor;
      } while (cursor);
      return imagenes;
    },
    async borrar(publicIds) {
      const url = new URL(base);
      for (const id of publicIds) url.searchParams.append("public_ids[]", id);
      const respuesta = await fetch(url, { method: "DELETE", headers: { Authorization: auth } });
      if (!respuesta.ok) throw new Error(`Cloudinary no ha borrado las imágenes (${respuesta.status})`);
    },
  };
}

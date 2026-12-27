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

/**
 * Años que se guardan los datos del cliente de un pedido ya cobrado.
 *
 * La factura obliga a conservar el pedido, no el nombre y el teléfono de
 * quien lo hizo para siempre. Pasados estos años se borra lo que
 * identifica a la persona —nombre, correo, teléfono y calle— y se queda lo
 * que la contabilidad necesita: la fecha, el importe, el método de envío y
 * la ciudad. Seis años es el plazo mercantil más largo que se le aplica a
 * esto; si el gestor dice otro, se cambia aquí.
 */
export const ANOS_DATOS_CLIENTE = 6;

/** Lo que se escribe donde había un dato personal. */
const BORRADO = "—";

/** Cuántas imágenes se borran como mucho en una pasada. */
const MAX_BORRADOS_POR_PASADA = 2000;
const CARPETAS = ["disenos", "retoques", "recortes"] as const;

export type ImagenGuardada = { publicId: string; creadaEn: Date };

/** Dónde viven las imágenes. Cloudinary en la tienda; uno falso en pruebas. */
export interface AlmacenDeImagenes {
  listar(carpeta: string): Promise<ImagenGuardada[]>;
  borrar(publicIds: string[]): Promise<void>;
}

export type ResultadoLimpieza = {
  pedidosBorrados: number;
  /** Pedidos viejos a los que se les han quitado los datos personales. */
  pedidosAnonimizados: number;
  imagenesBorradas: number;
  /** Null si no había almacén configurado (en desarrollo sin Cloudinary). */
  imagenesRevisadas: number | null;
  /** true cuando quedaban más imágenes de las que cabían en esta pasada. */
  quedanImagenes: boolean;
};

export async function limpiar(
  opciones: {
    dias?: number;
    ahora?: Date;
    almacen?: AlmacenDeImagenes | null;
    anosDatosCliente?: number;
  } = {},
): Promise<ResultadoLimpieza> {
  const dias = opciones.dias ?? DIAS_POR_DEFECTO;
  if (!Number.isInteger(dias) || dias < 7) throw new Error("La limpieza necesita al menos 7 días de margen");
  const limite = new Date((opciones.ahora ?? new Date()).getTime() - dias * 24 * 60 * 60 * 1000);

  // 1. Carritos abandonados. Las tres condiciones a la vez: un pedido con
  // fecha de pago o fuera de borrador es un registro contable.
  const { count: pedidosBorrados } = await db.pedido.deleteMany({
    where: { estado: "borrador", pagadoEn: null, cobradoCents: null, actualizadoEn: { lt: limite } },
  });

  // 1b. Datos personales de pedidos viejos (RGPD). El pedido se queda; lo
  // que se va es quién lo hizo.
  const pedidosAnonimizados = await anonimizarViejos(
    opciones.ahora ?? new Date(),
    opciones.anosDatosCliente ?? ANOS_DATOS_CLIENTE,
  );

  const almacen = opciones.almacen === undefined ? almacenCloudinary() : opciones.almacen;
  if (!almacen) {
    return {
      pedidosBorrados,
      pedidosAnonimizados,
      imagenesBorradas: 0,
      imagenesRevisadas: null,
      quedanImagenes: false,
    };
  }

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

  // Con un tope por pasada: el resto cae en la siguiente. Una limpieza que
  // no termina dentro del plazo de la petición no borra nada, y el
  // almacenamiento sigue facturando en silencio.
  const deEstaVez = aBorrar.slice(0, MAX_BORRADOS_POR_PASADA);

  // Cloudinary borra como mucho 100 de una vez.
  for (let i = 0; i < deEstaVez.length; i += 100) {
    await almacen.borrar(deEstaVez.slice(i, i + 100));
  }

  return {
    pedidosBorrados,
    pedidosAnonimizados,
    imagenesBorradas: deEstaVez.length,
    imagenesRevisadas: revisadas,
    quedanImagenes: aBorrar.length > deEstaVez.length,
  };
}

/**
 * Le quita los datos personales a los pedidos cobrados hace mucho.
 *
 * Se reconoce por el correo: un envío ya anonimizado lo tiene vacío, así
 * que la misma pasada repetida no hace nada dos veces.
 */
async function anonimizarViejos(ahora: Date, anos: number): Promise<number> {
  if (anos <= 0) return 0;
  const limite = new Date(ahora.getTime() - anos * 365.25 * 24 * 60 * 60 * 1000);

  const pedidos = await db.pedido.findMany({
    where: { pagadoEn: { lt: limite }, envio: { email: { not: "" } } },
    select: { id: true, usuarioId: true },
  });
  if (pedidos.length === 0) return 0;

  const { count } = await db.envio.updateMany({
    where: { pedidoId: { in: pedidos.map((p) => p.id) } },
    data: {
      nombre: BORRADO,
      email: "",
      telefono: "",
      calle: BORRADO,
      detalle: null,
      numeroSeguimiento: null,
    },
  });

  // Y la ficha del cliente, si no le queda ningún pedido reciente.
  const usuarios = [...new Set(pedidos.map((p) => p.usuarioId).filter((id): id is string => !!id))];
  for (const usuarioId of usuarios) {
    const recientes = await db.pedido.count({
      where: { usuarioId, OR: [{ pagadoEn: { gte: limite } }, { pagadoEn: null }] },
    });
    if (recientes > 0) continue;

    await db.usuario.update({
      where: { id: usuarioId },
      // El correo es único y es la identidad del invitado, así que no se
      // puede dejar vacío: se sustituye por uno que no existe.
      data: { nombre: BORRADO, email: `borrado-${usuarioId}@invalido.local` },
    });
  }

  return count;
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

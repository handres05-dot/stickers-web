import { z } from "zod";
import { db } from "@/lib/db";
import { escaleraDeVolumen } from "@/lib/cantidad/ajustes";
import { configuracionDePrecio } from "@/lib/pricing";
import { ErrorDeCliente } from "@/lib/errores";
import { publicIdValido } from "@/lib/images/publicId";
import { generarCodigo } from "./codigo";
import {
  avisoDeResolucion,
  calcularPliego,
  type AvisoResolucion,
  type CalculoPliego,
} from "./calculo";
import {
  esCodigoPostalValido,
  admitePaquete,
  formaDeEntrega,
  llegaA,
  pesoDelEnvioGramos,
  precioEnvioCents,
  provinciaDeDireccion,
  puntoDeRecogidaActivo,
  zonaDeCodigoPostal,
} from "@/lib/shipping";
import {
  ALTO_MAX_MM,
  ANCHO_MAX_MM,
  BORDE_MAX_MM,
  CLAVES_COLOR_BORDE,
  COLOR_BORDE_INICIAL,
  LARGO_MAXIMO_NOTA,
  MAX_COPIAS_COMPLETAS,
  MAX_COPIAS_DISENO,
  MAX_DISENOS_PLIEGO,
  medidaPermitida,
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
  // Carpeta conocida y nombre de Cloudinary, no texto libre: este
  // identificador acaba dentro de la URL de entrega, y como texto libre se
  // podían colar transformaciones inventadas (ver `lib/images/publicId`).
  publicId: z.string().max(300).refine(publicIdValido, { message: "Imagen no válida" }),
  // Solo viene cuando el cliente ha retocado la imagen a mano (FR-031).
  publicIdOriginal: z
    .string()
    .max(300)
    .refine(publicIdValido, { message: "Imagen no válida" })
    .nullish(),
  sinFondo: z.boolean(),
  sinMargenes: z.boolean(),
  bordeMm: z.number().min(0).max(BORDE_MAX_MM),
  bordeColor: z.enum(CLAVES_COLOR_BORDE).default(COLOR_BORDE_INICIAL),
  anchoPx: z.number().int().min(0).max(30_000),
  altoPx: z.number().int().min(0).max(30_000),
  anchoMm: z.number().int().min(1).max(ANCHO_MAX_MM),
  altoMm: z.number().int().min(1).max(ALTO_MAX_MM),
  copias: z.number().int().min(1).max(MAX_COPIAS_DISENO),
}).refine((d) => medidaPermitida(d.anchoMm, d.altoMm), {
  message: "Cada sticker mide de 3 cm a un A4 (21 × 29,7 cm).",
});

const pliegoSchema = z.object({
  pliegoId: z.string().min(1).max(64).optional(),
  acabadoId: z.string().min(1).max(64),
  copiasCompletas: z.number().int().min(1).max(MAX_COPIAS_COMPLETAS),
  disenos: z.array(disenoSchema).min(1).max(MAX_DISENOS_PLIEGO),
});

// `input`, no `infer`: el color del borde tiene valor por defecto, así que
// quien llama puede no mandarlo (pliegos guardados antes de que existiera).
export type EntradaPliego = z.input<typeof pliegoSchema>;

/**
 * Los datos de envío que escribe el cliente en el paso 3 (HU-6, FR-016).
 *
 * Aquí **no entra ningún precio**: el importe del envío lo calcula el
 * servidor a partir del método elegido y de las hojas que lleva el pedido
 * (constitución, principio IV).
 */
const contactoSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  // Los transportistas piden un teléfono para avisar del reparto, y es el
  // que hará falta para escribirle por WhatsApp (FR-045). También cuando
  // recoge él: el código para abrir el locker llega por SMS.
  telefono: z
    .string()
    .trim()
    .min(9)
    .max(20)
    .refine((valor) => /^\+?[\d\s.-]{9,20}$/.test(valor) && valor.replace(/\D/g, "").length >= 9, {
      message: "Ese teléfono no parece completo",
    }),
  metodoId: z.string().min(1).max(64),
  /** Solo cuando el método elegido es de recogida (FR-018a). */
  puntoId: z.string().trim().max(64).optional(),
});

/**
 * La dirección del cliente. Se valida aparte porque no siempre hace falta:
 * si el pedido se recoge en un locker, la dirección que se guarda es la del
 * punto y al cliente no se le pide la suya.
 */
const direccionSchema = z.object({
  calle: z.string().trim().min(3).max(200),
  detalle: z.string().trim().max(100).optional(),
  codigoPostal: z
    .string()
    .trim()
    .refine(esCodigoPostalValido, { message: "Ese código postal no existe en España" }),
  ciudad: z.string().trim().min(2).max(120),
});

export type EntradaEnvio = z.infer<typeof contactoSchema> &
  Partial<z.infer<typeof direccionSchema>>;

/** El borrador de esta sesión, si lo hay. Un pedido ya pagado no cuenta. */
export function borradorDeSesion(sessionToken: string) {
  return db.pedido.findFirst({
    // Si el taller lo mandó a la papelera, el cliente no debe seguir
    // viéndolo: empieza uno nuevo (FR-046).
    where: { sessionToken, estado: ESTADO_BORRADOR, borradoEn: null },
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
          data: {
            acabadoId: datos.acabadoId,
            copiasCompletas: datos.copiasCompletas,
            // FR-015a: tocar el pliego suelta su precio congelado. El
            // pedido sigue siendo editable después de pasar por la
            // pasarela sin pagar, y cobrar el importe de antes por un
            // pedido que ya es otro sería regalar la diferencia.
            precioCongeladoCents: null,
          },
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

/**
 * Guarda a dónde va el pedido y cómo (HU-6, FR-016, FR-018).
 *
 * El importe del envío lo calcula el servidor con el método elegido y las
 * hojas que lleva el pedido: del navegador solo entran datos de contacto y
 * dirección. El nombre y el precio del método se copian al pedido, para
 * que cambiar la tarifa mañana no mueva lo que se cobró hoy.
 *
 * De paso deja registrado al cliente por su correo (FR-041): es la
 * identidad de quien compra como invitado, y es lo que hace que dos
 * pedidos suyos se reconozcan como de la misma persona.
 */
export async function guardarEnvio(
  sessionToken: string,
  entrada: EntradaEnvio,
): Promise<void> {
  const datos = contactoSchema.parse(entrada);

  const pedido = await borradorDeSesion(sessionToken);
  if (!pedido) throw new ErrorDeCliente("Tu pedido ya no está disponible en este navegador.");

  const resumen = await resumenDePedidoId(pedido.id);
  if (!resumen || resumen.pliegos.length === 0) {
    throw new ErrorDeCliente("Tu pedido está vacío: añade un pliego antes de poner la dirección.");
  }

  const metodo = await db.metodoEnvio.findFirst({
    where: { id: datos.metodoId, activo: true },
  });
  if (!metodo) {
    throw new ErrorDeCliente("Esa forma de envío ya no está disponible. Elige otra.");
  }

  const paquete = {
    hojas: Math.max(1, resumen.hojasTotales),
    gramos: pesoDelEnvioGramos(resumen.areaStickersMm2),
  };
  if (!admitePaquete(metodo, paquete)) {
    throw new ErrorDeCliente("Tu pedido pesa demasiado para esa forma de envío. Elige otra.");
  }
  const precioCents = precioEnvioCents(metodo, paquete);
  const destino =
    formaDeEntrega(metodo.entrega) === "recogida"
      ? await destinoDeRecogida(datos.puntoId)
      : await destinoADomicilio(entrada);

  // Cada método llega a unas zonas: el precio de Correos a Baleares no es el
  // de la península, y a Canarias de momento no se envía.
  if (formaDeEntrega(metodo.entrega) === "domicilio") {
    const zona = zonaDeCodigoPostal(destino.codigoPostal);
    if (!zona || !llegaA(metodo.zonas, zona)) {
      throw new ErrorDeCliente(
        "Esa forma de envío no llega a tu código postal. Elige otra o la recogida en mano.",
      );
    }
  }

  const usuario = await db.usuario.upsert({
    where: { email: datos.email },
    update: { nombre: datos.nombre },
    create: { email: datos.email, nombre: datos.nombre },
  });

  const direccion = {
    nombre: datos.nombre,
    email: datos.email,
    telefono: datos.telefono,
    ...destino,
    pais: "ES",
    metodoId: metodo.id,
    metodoNombre: metodo.nombre,
    precioCents,
  };

  await db.$transaction([
    db.pedido.update({ where: { id: pedido.id }, data: { usuarioId: usuario.id } }),
    db.envio.upsert({
      where: { pedidoId: pedido.id },
      update: direccion,
      create: { pedidoId: pedido.id, ...direccion },
    }),
  ]);
}

/**
 * El destino cuando lo lleva el transportista: la dirección del cliente.
 *
 * La provincia sale del municipio cuando lo reconocemos, y solo si no, de
 * los dos primeros dígitos del código postal: hay códigos que cruzan la
 * frontera provincial (FR-016c).
 */
async function destinoADomicilio(entrada: EntradaEnvio) {
  const datos = direccionSchema.parse(entrada);
  const provincia = await provinciaDeDireccion(datos.codigoPostal, datos.ciudad);

  return {
    calle: datos.calle,
    detalle: datos.detalle && datos.detalle.length > 0 ? datos.detalle : null,
    codigoPostal: datos.codigoPostal.trim(),
    ciudad: datos.ciudad,
    provincia,
    puntoId: null as string | null,
    puntoNombre: null as string | null,
  };
}

/**
 * El destino cuando el cliente va a buscarlo: la dirección del punto
 * (FR-018a).
 *
 * La dirección se **copia** en vez de dejarla solo en la relación, por el
 * mismo motivo que el nombre del método: si mañana ese locker se cierra y
 * se borra de la lista, el pedido tiene que seguir diciendo adónde fue.
 *
 * Y se comprueba que sigue activo aquí, no solo al pintar la lista: entre
 * que el cliente abrió la página y le dio a guardar pueden pasar horas.
 */
async function destinoDeRecogida(puntoId: string | undefined) {
  const punto = puntoId ? await puntoDeRecogidaActivo(puntoId) : null;
  if (!punto) {
    throw new ErrorDeCliente(
      "Elige el punto donde quieres recogerlo: ese ya no está disponible.",
    );
  }

  return {
    calle: punto.calle,
    detalle: punto.detalle,
    codigoPostal: punto.codigoPostal,
    ciudad: punto.ciudad,
    provincia: punto.provincia,
    puntoId: punto.id,
    puntoNombre: punto.nombre,
  };
}

export type DisenoResumen = {
  id: string;
  publicId: string;
  /** De dónde salió, si el cliente la retocó a mano (FR-031). */
  publicIdOriginal: string | null;
  sinFondo: boolean;
  sinMargenes: boolean;
  bordeMm: number;
  bordeColor: string;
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

export type EnvioResumen = {
  nombre: string;
  email: string;
  telefono: string;
  calle: string;
  detalle: string | null;
  codigoPostal: string;
  ciudad: string;
  provincia: string;
  pais: string;
  /** Para que el paso 3 vuelva a marcar lo que ya se eligió. */
  metodoId: string | null;
  metodoNombre: string;
  precioCents: number;
  /**
   * Si esa forma de envío sigue sirviendo para lo que el pedido lleva ahora.
   *
   * Se pone en false cuando el cliente fijó la dirección con un pedido
   * pequeño y después le añadió hojas hasta pasarse del peso del método.
   * El paso 4 lo mira antes de cobrar: mandarlo a elegir otra forma es
   * mejor que cobrar un envío que el transportista no va a aceptar.
   */
  valido: boolean;
  /** Si lo recoge él, cuál es el sitio; si no, null (FR-018a). */
  puntoId: string | null;
  puntoNombre: string | null;
};

export type ResumenPedido = {
  id: string;
  codigo: string;
  estado: string;
  pliegos: PliegoResumen[];
  hojasTotales: number;
  stickersTotales: number;
  /** Superficie de todos los stickers, en mm². Se entregan sueltos. */
  areaStickersMm2: number;
  /** Solo los stickers. */
  totalCents: number;
  /** Stickers más envío. Igual al anterior mientras no haya dirección. */
  totalConEnvioCents: number;
  envio: EnvioResumen | null;
  produccion: { diasMin: number; diasMax: number };
};

/** Todo lo que hace falta para pintar el paso 2 (FR-012). */
export async function resumenDePedido(sessionToken: string): Promise<ResumenPedido | null> {
  const borrador = await borradorDeSesion(sessionToken);
  if (!borrador) return null;
  return resumenDePedidoId(borrador.id);
}

/**
 * Los ajustes que hacen falta para poner precio, leídos una sola vez.
 *
 * El panel pinta veinte pedidos de golpe, y cada resumen pedía por su
 * cuenta los ajustes del taller y la escalera de volumen: cuarenta
 * consultas para traer dos filas que son las mismas para todos. Quien
 * calcula muchos resúmenes seguidos las lee una vez con
 * `contextoDePrecios()` y las pasa.
 */
export type ContextoPrecios = {
  ajustes: Awaited<ReturnType<typeof leerAjustes>>;
  volumen: Awaited<ReturnType<typeof escaleraDeVolumen>>;
};

function leerAjustes() {
  return db.ajustes.findUnique({ where: { id: 1 } });
}

export async function contextoDePrecios(): Promise<ContextoPrecios> {
  const [ajustes, volumen] = await Promise.all([leerAjustes(), escaleraDeVolumen()]);
  return { ajustes, volumen };
}

export type OpcionesResumen = {
  /**
   * Calcula los precios desde cero, como si nada estuviera congelado.
   *
   * Lo usa `congelarPrecios` para no congelar otra vez el número viejo: si
   * releyera el resumen normal, el importe congelado se congelaría a sí
   * mismo y editar el pedido después de pasar por la pasarela saldría
   * gratis.
   */
  ignorarCongelado?: boolean;
  /** Ajustes y escalera ya leídos, para no pedirlos una vez por pedido. */
  contexto?: ContextoPrecios;
};

export async function resumenDePedidoId(
  pedidoId: string,
  opciones: OpcionesResumen = {},
): Promise<ResumenPedido | null> {
  const pedido = await db.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      envio: true,
      pliegos: {
        orderBy: { creadoEn: "asc" },
        include: {
          acabado: true,
          disenos: { orderBy: { orden: "asc" } },
        },
      },
    },
  });
  if (!pedido) return null;

  // Un pedido de muchas hojas se cobra igual vengan de donde vengan: quien
  // encarga veinte hojas en el editor merece el mismo trato que quien pide
  // veinte iguales por el recorrido de cantidad (17-12-2026).
  const { ajustes, volumen } = opciones.contexto ?? (await contextoDePrecios());

  const pliegos: PliegoResumen[] = pedido.pliegos.map((pliego) => {
    const calculo = calcularPliego(
      pliego.disenos.map((d) => ({
        id: d.id,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
      })),
      {
        ...configuracionDePrecio(pliego.acabado, ajustes, volumen),
        copiasCompletas: pliego.copiasCompletas,
        precioCongeladoCents: opciones.ignorarCongelado ? null : pliego.precioCongeladoCents,
      },
    );

    return {
      id: pliego.id,
      acabado: { id: pliego.acabado.id, nombre: pliego.acabado.nombre },
      copiasCompletas: pliego.copiasCompletas,
      nota: pliego.nota,
      precioCongelado: pliego.precioCongeladoCents !== null,
      calculo,
      disenos: pliego.disenos.map((d) => ({
        id: d.id,
        publicId: d.publicId,
        publicIdOriginal: d.publicIdOriginal,
        sinFondo: d.sinFondo,
        sinMargenes: d.sinMargenes,
        bordeMm: d.bordeMm,
        bordeColor: d.bordeColor,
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

  const totalCents = pliegos.reduce((total, p) => total + p.calculo.precioCents, 0);
  const hojasTotales = pliegos.reduce(
    (total, p) => total + p.calculo.hojas.length * p.copiasCompletas,
    0,
  );
  const areaStickersMm2 = pliegos.reduce((total, p) => total + p.calculo.areaStickersMm2, 0);

  // El envío se vuelve a calcular mientras el pedido sea un borrador
  // (FR-016): el cliente pone la dirección en el paso 3 y después puede
  // volver al editor y añadir hojas, y el precio guardado era el de
  // entonces. Una vez pagado manda la copia guardada, que es lo que se
  // cobró y lo que tiene que seguir diciendo la factura.
  const envio = pedido.envio
    ? await envioDelResumen(pedido.envio, pedido.pagadoEn, { hojasTotales, areaStickersMm2 })
    : null;

  return {
    id: pedido.id,
    codigo: pedido.codigo,
    estado: pedido.estado,
    pliegos,
    hojasTotales,
    stickersTotales: pliegos.reduce((total, p) => total + p.calculo.stickersTotales, 0),
    areaStickersMm2,
    totalCents,
    totalConEnvioCents: totalCents + (envio?.precioCents ?? 0),
    envio,
    produccion: {
      diasMin: ajustes?.diasProduccionMin ?? 1,
      diasMax: ajustes?.diasProduccionMax ?? 2,
    },
  };
}

type FilaEnvio = {
  nombre: string;
  email: string;
  telefono: string;
  calle: string;
  detalle: string | null;
  codigoPostal: string;
  ciudad: string;
  provincia: string;
  pais: string;
  metodoId: string | null;
  metodoNombre: string;
  precioCents: number;
  puntoId: string | null;
  puntoNombre: string | null;
};

/**
 * El envío tal y como hay que enseñarlo y cobrarlo hoy.
 *
 * Mientras el pedido es un borrador, el precio sale de volver a aplicar la
 * tarifa del método a las hojas y el peso que lleva **ahora**. Si el pedido
 * ha crecido hasta no caber en esa forma de envío, se devuelve
 * `valido: false` y el paso 4 lo para antes de cobrar.
 */
async function envioDelResumen(
  fila: FilaEnvio,
  pagadoEn: Date | null,
  paqueteAhora: { hojasTotales: number; areaStickersMm2: number },
): Promise<EnvioResumen> {
  const guardado: EnvioResumen = { ...fila, valido: true };
  if (pagadoEn !== null || !fila.metodoId) return guardado;

  const metodo = await db.metodoEnvio.findFirst({
    where: { id: fila.metodoId, activo: true },
  });
  // El método ya no existe o lo han apagado: se deja lo guardado y se
  // marca para que el paso 4 mande a elegir otra vez.
  if (!metodo) return { ...guardado, valido: false };

  const paquete = {
    hojas: Math.max(1, paqueteAhora.hojasTotales),
    gramos: pesoDelEnvioGramos(paqueteAhora.areaStickersMm2),
  };
  if (!admitePaquete(metodo, paquete)) return { ...guardado, valido: false };

  return { ...guardado, precioCents: precioEnvioCents(metodo, paquete) };
}

/**
 * Fija el importe de cada pliego tal y como está ahora (FR-015a).
 *
 * Se llama al cobrar. A partir de ahí, cambiar la escala desde el panel ya
 * no toca lo que este cliente pagó: lo contrario sería reescribir una
 * factura después de emitirla.
 *
 * Se congela el importe del pliego entero, no un precio por copia: cada hoja
 * del juego puede ir a un precio distinto según lo que lleve, así que un solo
 * número por copia no describiría lo cobrado.
 */
export async function congelarPrecios(pedidoId: string): Promise<void> {
  // Desde cero, sin mirar lo que hubiera congelado: si el cliente pasó por
  // la pasarela, volvió al editor y añadió hojas, hay que congelar el
  // pedido que tiene ahora y no el que llevó entonces.
  const resumen = await resumenDePedidoId(pedidoId, { ignorarCongelado: true });
  if (!resumen) throw new Error(`No existe el pedido ${pedidoId}`);

  await db.$transaction([
    ...resumen.pliegos.map((pliego) =>
      db.pliego.update({
        where: { id: pliego.id },
        data: { precioCongeladoCents: pliego.calculo.precioCents },
      }),
    ),
    // El envío también: lo que se congela es el total que el cliente ve.
    ...(resumen.envio
      ? [
          db.envio.update({
            where: { pedidoId },
            data: { precioCents: resumen.envio.precioCents },
          }),
        ]
      : []),
  ]);
}


function esCodigoRepetido(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

/**
 * Apunta en el pedido el idioma en que está comprando el cliente. Se llama
 * justo antes de pagar: es el idioma de sus correos (SDD §8).
 */
export async function guardarIdioma(sessionToken: string, idioma: "es" | "ca"): Promise<void> {
  await db.pedido.updateMany({
    where: { sessionToken, estado: ESTADO_BORRADOR, borradoEn: null },
    data: { idioma },
  });
}

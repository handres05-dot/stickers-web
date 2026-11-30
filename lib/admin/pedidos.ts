import { db } from "@/lib/db";
import { resumenDePedidoId, type ResumenPedido } from "@/lib/orders";
import { costePedidoCents, margenCents } from "@/lib/orders/costes";
import { normalizarCodigo } from "@/lib/orders/codigo";
import { diasHabilesDesde } from "@/lib/fechas";
import { avisarAlCliente, correoDelEstado } from "@/lib/correo/avisos";
import { cobroEnModoReal } from "@/lib/payments";

/**
 * Lo que ve el administrador (FR-026, FR-040, FR-041). Solo servidor: aquí
 * salen los costes del taller, que no deben llegar nunca al navegador de un
 * cliente.
 */

export const ESTADOS = ["borrador", "pagado", "en_produccion", "enviado", "cancelado"] as const;
export type Estado = (typeof ESTADOS)[number];

/**
 * Nombres pensados desde el trabajo, no desde la base de datos. Quien abre
 * el panel no quiere saber en qué estado está un registro: quiere saber si
 * le toca hacer algo con él.
 */
export const NOMBRE_ESTADO: Record<Estado, string> = {
  borrador: "Sin terminar",
  pagado: "Por imprimir",
  en_produccion: "Imprimiendo",
  enviado: "Enviado",
  cancelado: "Cancelado",
};

/** El paso siguiente de cada estado, y cómo se llama el botón que lo da. */
export const SIGUIENTE_PASO: Record<Estado, { estado: Estado; accion: string } | null> = {
  borrador: null,
  pagado: { estado: "en_produccion", accion: "Empezar a imprimir" },
  en_produccion: { estado: "enviado", accion: "Marcar como enviado" },
  enviado: null,
  cancelado: null,
};

export function esEstado(valor: string): valor is Estado {
  return (ESTADOS as readonly string[]).includes(valor);
}

export function estadoDe(valor: string): Estado {
  return esEstado(valor) ? valor : "borrador";
}

/** Lo que está en la papelera no cuenta para nada del trabajo diario. */
const FUERA_DE_LA_PAPELERA = { borradoEn: null };

/**
 * Un pedido que nadie ha pagado: el cliente guardó un pliego y se fue.
 *
 * Son las dos cosas a la vez, no una: un pedido pagado y luego cancelado
 * sigue siendo dinero que entró, y tiene que seguir saliendo en el panel.
 */
const SIN_PAGAR = { estado: "borrador", pagadoEn: null };

/**
 * Si el panel esconde los carritos que nadie ha pagado (julio, 30-11-2026).
 *
 * «Cuando la página esté funcionando de verdad solo quiero que lleguen los
 * pedidos que están pagados», y a la vez «ahora necesito que lleguen para
 * ver su funcionamiento». Son la misma regla en dos momentos distintos, así
 * que no se pregunta: se mira si la tienda está cobrando de verdad.
 *
 * Con las claves del sandbox de Stripe —hoy— el panel sigue enseñando
 * todo, que es lo que hace falta para probar. El día que se pongan las
 * claves de verdad, los carritos a medias dejan de aparecer sin que haya
 * que acordarse de nada.
 *
 * Esconder no es borrar: siguen enteros, en la pestaña «Sin terminar», y
 * buscar un código los encuentra igual.
 */
export function ocultarSinPagar(): boolean {
  if (verSinPagarForzado()) return false;
  return cobroEnModoReal();
}

/**
 * La salida de emergencia: `PANEL_VER_SIN_PAGAR=si` devuelve los carritos a
 * la lista aunque la tienda ya esté cobrando de verdad. Está para el día
 * que haga falta mirar por qué la gente se va sin pagar.
 */
function verSinPagarForzado(): boolean {
  const valor = process.env.PANEL_VER_SIN_PAGAR?.trim().toLowerCase();
  return valor === "si" || valor === "sí" || valor === "1" || valor === "true";
}

export async function conteoPorEstado(): Promise<Record<Estado, number>> {
  const filas = await db.pedido.groupBy({
    by: ["estado"],
    where: FUERA_DE_LA_PAPELERA,
    _count: { _all: true },
  });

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
  estado: Estado;
  email: string | null;
  creadoEn: Date;
  pagadoEn: Date | null;
  pliegos: number;
  /** Lo que se cobró, congelado al pagar. null si todavía es borrador. */
  cobradoCents: number | null;
};

/**
 * Lista de pedidos, de más nuevo a más viejo (FR-026). La búsqueda acepta
 * el código escrito de cualquier manera y también un correo.
 */
export async function listaDePedidos(opciones: {
  estado?: string;
  busqueda?: string;
  limite?: number;
  /**
   * "recientes": lo último que ha entrado, que es lo que se busca al
   * repasar. "cola": lo que lleva más tiempo pagado y sin salir, que es el
   * orden en el que hay que trabajar.
   */
  orden?: "recientes" | "cola";
  /**
   * Si entran los carritos que nadie ha pagado. Por defecto manda
   * `ocultarSinPagar()`, y quien quiera lo contrario lo pide aquí.
   */
  sinPagar?: "incluir" | "ocultar";
}): Promise<FilaPedido[]> {
  const busqueda = opciones.busqueda?.trim() ?? "";
  const codigo = busqueda ? normalizarCodigo(busqueda) : null;

  // Pedir «Sin terminar» o buscar un código son dos formas de preguntar por
  // un carrito a propósito, y a una pregunta directa se contesta. Esconder
  // ahí dejaría al panel diciendo que un pedido no existe.
  const ocultar =
    (opciones.sinPagar ?? (ocultarSinPagar() ? "ocultar" : "incluir")) === "ocultar" &&
    opciones.estado !== "borrador" &&
    !busqueda;

  const pedidos = await db.pedido.findMany({
    where: {
      ...FUERA_DE_LA_PAPELERA,
      ...(ocultar ? { NOT: SIN_PAGAR } : {}),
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
    orderBy:
      opciones.orden === "cola"
        ? [{ pagadoEn: "asc" }, { creadoEn: "asc" }]
        : [{ creadoEn: "desc" }],
    take: opciones.limite ?? 100,
    include: { usuario: true, _count: { select: { pliegos: true } } },
  });

  return pedidos.map((pedido) => ({
    codigo: pedido.codigo,
    estado: estadoDe(pedido.estado),
    email: pedido.usuario?.email ?? null,
    creadoEn: pedido.creadoEn,
    pagadoEn: pedido.pagadoEn,
    pliegos: pedido._count.pliegos,
    cobradoCents: pedido.cobradoCents,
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
  estado: Estado;
  /** Nombre del cliente; vacío hasta que el paso de envío lo recoja. */
  nombre: string | null;
  email: string | null;
  creadoEn: Date;
  pagadoEn: Date | null;
  /** Días laborables que lleva esperando desde que se pagó (FR-019). */
  diasEsperando: number;
  /** Ha pasado del plazo prometido al cliente. */
  conRetraso: boolean;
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
    include: { usuario: true, pliegos: { include: { acabado: true } } },
  });
  if (!pedido) return null;

  const resumen = await resumenDePedidoId(pedido.id);
  if (!resumen) return null;

  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  const costeFijoPedidoCents = ajustes?.costeFijoPedidoCents ?? 0;

  // El coste de cada pliego ya viene calculado: `calcularPliego` es quien sabe
  // cómo quedaron acomodadas las piezas y cuánto perímetro hay que cortar.
  const costeTotal = costePedidoCents(
    resumen.pliegos.map((pliego) => pliego.calculo.costeCents),
    costeFijoPedidoCents,
  );

  const estado = estadoDe(pedido.estado);
  const diasEsperando = pedido.pagadoEn ? diasHabilesDesde(pedido.pagadoEn) : 0;

  return {
    resumen,
    estado,
    nombre: pedido.usuario?.nombre ?? null,
    email: pedido.usuario?.email ?? null,
    creadoEn: pedido.creadoEn,
    pagadoEn: pedido.pagadoEn,
    diasEsperando,
    // Solo tiene sentido hablar de retraso mientras el pedido sigue en el
    // taller: una vez enviado, el plazo ya se cumplió o no, pero no hay
    // nada que hacer con ese aviso.
    conRetraso:
      (estado === "pagado" || estado === "en_produccion") &&
      diasEsperando > resumen.produccion.diasMax,
    desglose: resumen.pliegos.map((pliego) => ({
      id: pliego.id,
      acabado: pliego.acabado.nombre,
      hojasPorJuego: pliego.calculo.hojas.length,
      stickersPorJuego: pliego.calculo.stickersPorJuego,
      copiasCompletas: pliego.copiasCompletas,
      cobradoCents: pliego.calculo.precioCents,
      costeCents: pliego.calculo.costeCents,
    })),
    costeCents: costeTotal,
    margenCents: margenCents(resumen.totalCents, costeTotal),
    costeFijoCents: costeFijoPedidoCents,
  };
}

/**
 * Los pedidos de un estado, con todo lo que hace falta para pintarlos y
 * para actuar sobre ellos. Es lo que alimenta la pantalla de trabajo.
 */
export async function colaDeTrabajo(estado: Estado, limite = 20): Promise<DetallePedido[]> {
  const filas = await listaDePedidos({ estado, limite, orden: "cola" });
  const detalles = await Promise.all(filas.map((fila) => detalleDePedido(fila.codigo)));
  return detalles.filter((detalle): detalle is DetallePedido => detalle !== null);
}

export type FilaCliente = {
  email: string;
  pedidos: number;
  gastadoCents: number;
  ultimoEn: Date;
};

/**
 * Clientes agrupados por correo (FR-041).
 *
 * La identidad es el correo, no una cuenta: se compra como invitado, así
 * que dos pedidos del mismo correo son la misma persona aunque nunca se
 * haya registrado. Si algún día crea cuenta, su historial ya está aquí.
 *
 * Solo cuenta lo que se ha pagado: un carrito abandonado no es un cliente.
 */
export async function listaDeClientes(): Promise<FilaCliente[]> {
  const pedidos = await db.pedido.findMany({
    where: { ...FUERA_DE_LA_PAPELERA, estado: { not: "borrador" }, usuario: { isNot: null } },
    include: { usuario: true },
    orderBy: { creadoEn: "desc" },
  });

  const porCorreo = new Map<string, { pedidos: string[]; ultimoEn: Date }>();
  for (const pedido of pedidos) {
    const email = pedido.usuario?.email;
    if (!email) continue;

    const ficha = porCorreo.get(email);
    if (ficha) {
      ficha.pedidos.push(pedido.id);
      if (pedido.creadoEn > ficha.ultimoEn) ficha.ultimoEn = pedido.creadoEn;
    } else {
      porCorreo.set(email, { pedidos: [pedido.id], ultimoEn: pedido.creadoEn });
    }
  }

  const clientes = await Promise.all(
    [...porCorreo.entries()].map(async ([email, ficha]) => {
      const resumenes = await Promise.all(ficha.pedidos.map(resumenDePedidoId));
      return {
        email,
        pedidos: ficha.pedidos.length,
        gastadoCents: resumenes.reduce((total, r) => total + (r?.totalCents ?? 0), 0),
        ultimoEn: ficha.ultimoEn,
      };
    }),
  );

  // Primero quien más ha gastado: es a quien más cuida un taller pequeño.
  return clientes.sort((a, b) => b.gastadoCents - a.gastadoCents);
}

/**
 * Cambio de estado desde el panel (FR-026).
 *
 * Al llegar a un estado con correo (pagado, imprimiendo, enviado), se le
 * manda al cliente. Cada correo sale una vez: volver atrás y adelante no lo
 * repite. El número de seguimiento se guarda antes de mandar el de
 * «enviado», que es donde va.
 */
export async function cambiarEstado(
  codigo: string,
  estado: Estado,
  opciones: { numeroSeguimiento?: string } = {},
): Promise<void> {
  const normalizado = normalizarCodigo(codigo);
  if (!normalizado) throw new Error("Código de pedido no válido");

  const pedido = await db.pedido.findUnique({ where: { codigo: normalizado } });
  if (!pedido) throw new Error(`No existe el pedido ${normalizado}`);

  // Cancelar va siempre junto con devolver el dinero (lib/admin/reembolsos):
  // un botón de estado no puede dejar a un cliente sin pedido y sin dinero.
  if (estado === "cancelado") throw new Error("Para cancelar, usa «Devolver dinero» con «Cancelar el pedido»");
  if (pedido.estado === "cancelado") throw new Error("Un pedido cancelado no cambia de estado");

  const seguimiento = limpiarSeguimiento(opciones.numeroSeguimiento);
  if (seguimiento) {
    await db.envio.updateMany({ where: { pedidoId: pedido.id }, data: { numeroSeguimiento: seguimiento } });
  }

  await db.pedido.update({
    where: { codigo: normalizado },
    data: {
      estado,
      // El reloj del plazo arranca cuando entra el dinero, y solo la
      // primera vez: volver a marcar "pagado" no le regala días al taller.
      ...(estado === "pagado" && pedido.pagadoEn === null ? { pagadoEn: new Date() } : {}),
    },
  });

  const correo = correoDelEstado(estado);
  if (correo) await avisarAlCliente(pedido.id, correo);
}

/** «pk 123 456 es» → «PK123456ES». Vacío o solo espacios: nada. */
export function limpiarSeguimiento(texto: string | undefined): string | null {
  const limpio = (texto ?? "").replace(/\s+/g, "").toUpperCase();
  if (!limpio) return null;
  if (!/^[A-Z0-9-]{4,40}$/.test(limpio)) throw new Error("Número de seguimiento no válido");
  return limpio;
}

export type FilaPapelera = {
  codigo: string;
  estado: Estado;
  email: string | null;
  pliegos: number;
  creadoEn: Date;
  borradoEn: Date;
  /** Se pagó alguna vez, así que ya no se puede destruir (FR-046). */
  esRegistroContable: boolean;
};

/**
 * La papelera (FR-046).
 *
 * Mandar un pedido aquí no lo destruye: lo quita de en medio. Sigue
 * entero —pliegos, diseños, dirección— y vuelve como estaba.
 */
export async function moverAPapelera(codigo: string): Promise<void> {
  const pedido = await buscarPorCodigo(codigo);
  if (pedido.borradoEn) return;

  await db.pedido.update({
    where: { id: pedido.id },
    data: { borradoEn: new Date() },
  });
}

export async function restaurarDePapelera(codigo: string): Promise<void> {
  const pedido = await buscarPorCodigo(codigo);

  await db.pedido.update({ where: { id: pedido.id }, data: { borradoEn: null } });
}

export async function pedidosEnPapelera(): Promise<FilaPapelera[]> {
  const pedidos = await db.pedido.findMany({
    where: { borradoEn: { not: null } },
    orderBy: { borradoEn: "desc" },
    include: { usuario: true, _count: { select: { pliegos: true } } },
  });

  return pedidos.map((pedido) => ({
    codigo: pedido.codigo,
    estado: estadoDe(pedido.estado),
    email: pedido.usuario?.email ?? null,
    pliegos: pedido._count.pliegos,
    creadoEn: pedido.creadoEn,
    borradoEn: pedido.borradoEn!,
    esRegistroContable: esRegistroContable(pedido.estado, pedido.pagadoEn),
  }));
}

/**
 * Destruir un pedido de verdad, sin vuelta atrás.
 *
 * Solo para lo que nunca llegó a pagarse: un carrito abandonado no le
 * importa a nadie. Un pedido cobrado es un registro contable —en España
 * las facturas se conservan años— y el panel no puede ofrecer un botón
 * que lo haga desaparecer.
 */
export async function borrarDefinitivamente(codigo: string): Promise<void> {
  const pedido = await buscarPorCodigo(codigo);

  if (!pedido.borradoEn) {
    throw new Error("Antes de borrarlo del todo tiene que estar en la papelera");
  }
  if (esRegistroContable(pedido.estado, pedido.pagadoEn)) {
    throw new Error(
      "Este pedido llegó a pagarse: es un registro contable y no se puede destruir",
    );
  }

  // Los pliegos, sus diseños y el envío se van con él: el esquema los
  // tiene en cascada.
  await db.pedido.delete({ where: { id: pedido.id } });
}

function esRegistroContable(estado: string, pagadoEn: Date | null): boolean {
  return pagadoEn !== null || estado !== "borrador";
}

async function buscarPorCodigo(codigo: string) {
  const normalizado = normalizarCodigo(codigo);
  if (!normalizado) throw new Error("Código de pedido no válido");

  const pedido = await db.pedido.findUnique({ where: { codigo: normalizado } });
  if (!pedido) throw new Error(`No existe el pedido ${normalizado}`);

  return pedido;
}

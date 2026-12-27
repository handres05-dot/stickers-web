import { db } from "@/lib/db";
import { ErrorDeCliente } from "@/lib/errores";
import { formatearEuros } from "@/lib/money";
import {
  modoDePruebas,
  pasarela as pasarelaPorDefecto,
  type PagoConfirmado,
  type PasarelaDePago,
} from "@/lib/payments";
import { borradorDeSesion, congelarPrecios, resumenDePedidoId } from "./index";
import { avisarAlCliente } from "@/lib/correo/avisos";

/**
 * El cobro de un pedido (HU-7, FR-020, FR-021, FR-022).
 *
 * Dos momentos, y conviene no confundirlos:
 *
 * 1. **Preparar** abre la sesión de pago y manda al cliente a la página del
 *    proveedor. Aquí se congela el precio, porque es lo que el cliente está
 *    viendo cuando decide pagar.
 * 2. **Confirmar** marca el pedido como pagado, y solo ocurre cuando llega
 *    un aviso firmado del proveedor. La vuelta del navegador no vale: esa
 *    dirección la puede escribir cualquiera (constitución, principio V).
 */

export type Consentimientos = {
  condiciones: boolean;
  sinDesistimiento: boolean;
};

/**
 * Lo menos que Stripe deja cobrar con tarjeta en euros (0,50 €).
 *
 * Por debajo de eso la sesión de pago se rechaza, así que se para antes y
 * con un mensaje que se entiende, en vez de dejar al cliente delante de un
 * "inténtalo otra vez" que no va a funcionar nunca.
 */
const IMPORTE_MINIMO_CENTS = 50;

export type UrlsDeVuelta = {
  /** Puede llevar `{codigo}`, que se sustituye por el del pedido. */
  urlVuelta: string;
  urlCancelacion: string;
};

export type PagoPreparado = {
  codigo: string;
  referencia: string;
  url: string;
  importeCents: number;
};

export async function prepararPago(
  sessionToken: string,
  consentimientos: Consentimientos,
  urls: UrlsDeVuelta,
  pasarela: PasarelaDePago = pasarelaPorDefecto(),
): Promise<PagoPreparado> {
  if (!consentimientos.condiciones) {
    throw new ErrorDeCliente("Hay que aceptar las condiciones de venta para poder pagar.");
  }
  if (!consentimientos.sinDesistimiento) {
    throw new ErrorDeCliente(
      "Hay que confirmar que entiendes que un pliego hecho a medida no se puede devolver.",
    );
  }

  const borrador = await borradorDeSesion(sessionToken);
  if (!borrador) throw new ErrorDeCliente("Tu pedido ya no está disponible en este navegador.");

  const resumen = await resumenDePedidoId(borrador.id);
  if (!resumen || resumen.pliegos.length === 0) {
    throw new ErrorDeCliente("Tu pedido está vacío.");
  }
  if (!resumen.envio) {
    throw new ErrorDeCliente("Falta la dirección de envío.");
  }

  // Si el pedido ha crecido hasta no caber en la forma de envío que el
  // cliente eligió en el paso 3, no se cobra: se le manda a elegir otra.
  // Cobrar un envío que el transportista va a rechazar es peor negocio
  // que pedirle que vuelva un paso atrás.
  if (!resumen.envio.valido) {
    throw new ErrorDeCliente(
      "Tu pedido ya no cabe en la forma de envío que elegiste. Vuelve al paso de envío y elige otra.",
    );
  }

  // FR-015a: se congela ahora, que es cuando el cliente ve el importe y
  // decide. Lo que vea es lo que se le cobra. Incluye el envío, que se
  // recalcula con las hojas que el pedido tiene en este momento.
  await congelarPrecios(borrador.id);
  const congelado = await resumenDePedidoId(borrador.id);
  if (!congelado?.envio) throw new Error("El pedido perdió su envío al congelar precios");

  const importeCents = congelado.totalConEnvioCents;
  if (importeCents < IMPORTE_MINIMO_CENTS) {
    throw new ErrorDeCliente(
      "El importe de este pedido es demasiado pequeño para cobrarlo con tarjeta. Escríbenos y lo resolvemos.",
    );
  }

  // Si ya había una sesión de pago abierta de un intento anterior, se
  // cierra antes de abrir la nueva: dos sesiones vivas del mismo pedido
  // son dos importes distintos que el cliente puede pagar, y solo uno es
  // el que está viendo.
  await cerrarSesionAnterior(borrador.id, pasarela);

  const cobro = await pasarela.iniciar({
    codigo: congelado.codigo,
    importeCents,
    email: congelado.envio.email,
    conceptos: [
      {
        descripcion: `Stickers · ${congelado.stickersTotales} en ${congelado.hojasTotales} ${
          congelado.hojasTotales === 1 ? "hoja" : "hojas"
        }`,
        importeCents: congelado.totalCents,
      },
      {
        descripcion: `Envío · ${congelado.envio.metodoNombre}`,
        importeCents: congelado.envio.precioCents,
      },
    ],
    urlVuelta: urls.urlVuelta.replace("{codigo}", congelado.codigo),
    urlCancelacion: urls.urlCancelacion,
  });

  const ahora = new Date();
  await db.pedido.update({
    where: { id: borrador.id },
    data: {
      referenciaPago: cobro.referencia,
      cobradoCents: importeCents,
      // Con la hora: en una reclamación hay que poder enseñar que el
      // cliente aceptó antes de pagar, no después.
      aceptoCondicionesEn: ahora,
      aceptoSinDesistimientoEn: ahora,
    },
  });

  return {
    codigo: congelado.codigo,
    referencia: cobro.referencia,
    url: cobro.url,
    importeCents,
  };
}

/**
 * Cierra en el proveedor la sesión de pago que quedó abierta de un intento
 * anterior, si la hay y si el proveedor sabe cerrarlas.
 *
 * Es de mejor esfuerzo a propósito: que no se pueda cerrar la vieja no es
 * motivo para dejar al cliente sin pagar. Si falla, el aviso de la sesión
 * vieja se sigue encajando por el código del pedido (`confirmarPago`).
 */
async function cerrarSesionAnterior(pedidoId: string, pasarela: PasarelaDePago): Promise<void> {
  if (!pasarela.cancelar) return;

  const pedido = await db.pedido.findUnique({
    where: { id: pedidoId },
    select: { referenciaPago: true, pagadoEn: true },
  });
  if (!pedido?.referenciaPago || pedido.pagadoEn !== null) return;

  try {
    await pasarela.cancelar(pedido.referenciaPago);
  } catch (error) {
    console.warn(`[pago] no se pudo cerrar la sesión ${pedido.referenciaPago}:`, error);
  }
}

export type ResultadoConfirmacion = { yaEstaba: boolean; codigo: string };

/**
 * Marca el pedido como pagado. Es el único sitio donde eso ocurre.
 *
 * Aguanta que el mismo aviso llegue varias veces (principio VI): los
 * proveedores reintentan cuando no reciben respuesta a tiempo, y si esto
 * moviera algo, el reloj del plazo de producción se reiniciaría solo.
 */
export async function confirmarPago(pago: PagoConfirmado): Promise<ResultadoConfirmacion> {
  // Se busca primero por la referencia, y si no aparece, por el código del
  // pedido. Hace falta el segundo camino: el cliente puede haber abierto
  // varias sesiones de pago y `referenciaPago` solo guarda la última, así
  // que un pago hecho en una pestaña vieja no encaja por referencia. Sin
  // esta red, ese pedido se quedaba cobrado y en borrador para siempre.
  const pedido =
    (await db.pedido.findUnique({ where: { referenciaPago: pago.referencia } })) ??
    (await db.pedido.findUnique({ where: { codigo: pago.codigo } }));

  if (!pedido) {
    throw new Error(`No hay ningún pedido con la referencia de pago ${pago.referencia}`);
  }
  if (pedido.codigo !== pago.codigo) {
    throw new Error(
      `La referencia ${pago.referencia} dice ser del pedido ${pago.codigo} pero es del ${pedido.codigo}`,
    );
  }

  if (pedido.pagadoEn !== null) {
    return { yaEstaba: true, codigo: pedido.codigo };
  }

  // Si el importe no cuadra con lo que se congeló, queda escrito en el
  // registro **y** en el pedido: lo que se apunta como cobrado es lo que
  // el proveedor dice haber cobrado de verdad, que es lo que tiene que
  // llegar al CSV del gestor y a la cuota de IVA.
  const descuadre = pedido.cobradoCents !== null && pago.importeCents !== pedido.cobradoCents;
  if (descuadre) {
    console.error(
      `[pago] ${pedido.codigo}: esperábamos ${formatearEuros(pedido.cobradoCents ?? 0)} y el proveedor dice ${formatearEuros(pago.importeCents)}`,
    );
  }

  // `updateMany` con `pagadoEn: null` en la condición, no `update`: el
  // proveedor reintenta el aviso cuando no recibe respuesta a tiempo, y
  // dos avisos a la vez pasarían los dos la comprobación de arriba. Así la
  // base de datos deja pasar solo al primero, y el segundo no mueve el
  // reloj del plazo de producción (principio VI).
  const escrito = await db.pedido.updateMany({
    where: { id: pedido.id, pagadoEn: null },
    data: {
      estado: "pagado",
      pagadoEn: new Date(),
      cobradoCents: pago.importeCents,
      referenciaPago: pago.referencia,
    },
  });
  if (escrito.count === 0) {
    return { yaEstaba: true, codigo: pedido.codigo };
  }

  // El correo de confirmación. Si falla, el pago sigue confirmado: el
  // correo se apunta en el registro y nunca deshace un cobro.
  await avisarAlCliente(pedido.id, "pagado");

  return { yaEstaba: false, codigo: pedido.codigo };
}

/**
 * Atiende un aviso de pago venido del proveedor.
 *
 * Primero se comprueba la firma —si no cuadra, esto lanza y el pedido no se
 * toca— y solo después se confirma. Es el mismo camino con Stripe y con la
 * simulación de desarrollo, a propósito: lo que se prueba en local es
 * exactamente lo que va a correr en producción.
 */
export async function procesarAviso(
  cuerpo: string,
  firma: string | null,
  pasarela: PasarelaDePago = pasarelaPorDefecto(),
): Promise<ResultadoConfirmacion | null> {
  const pago = await pasarela.verificarAviso(cuerpo, firma);
  if (!pago) return null;

  return confirmarPago(pago);
}

/** Estado de un pedido para la pantalla de vuelta del pago. */
export async function estadoDelPago(codigo: string): Promise<{
  pagado: boolean;
  cobradoCents: number | null;
} | null> {
  const pedido = await db.pedido.findUnique({
    where: { codigo },
    select: { pagadoEn: true, cobradoCents: true },
  });
  if (!pedido) return null;

  return { pagado: pedido.pagadoEn !== null, cobradoCents: pedido.cobradoCents };
}

/**
 * Completa un pedido en un clic, sin pasar por la pasarela.
 *
 * Existe para poder probar el circuito entero —pedido, panel, archivos de
 * producción— sin tener cuenta de pago. **No es un atajo:** por dentro hace
 * exactamente lo mismo que el pago de verdad (congela precios, abre la
 * sesión, confirma con un aviso firmado), para que lo que se prueba sea el
 * camino que va a correr en producción y no otro parecido.
 *
 * Se niega a funcionar si la tienda está publicada o si ya hay pasarela
 * configurada. Ese candado se comprueba aquí, no solo al pintar el botón:
 * una Server Action es una dirección pública.
 */
export async function completarSinPagar(sessionToken: string): Promise<PagoPreparado> {
  if (!modoDePruebas()) {
    throw new Error(
      "Completar sin pagar solo existe en modo de pruebas, sin pasarela configurada",
    );
  }

  const preparado = await prepararPago(
    sessionToken,
    { condiciones: true, sinDesistimiento: true },
    { urlVuelta: "/pago/vuelta?pedido={codigo}", urlCancelacion: "/envio" },
  );

  await confirmarPago({
    referencia: preparado.referencia,
    codigo: preparado.codigo,
    importeCents: preparado.importeCents,
  });

  return preparado;
}

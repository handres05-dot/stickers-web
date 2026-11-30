import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { guardarPliego } from "@/lib/orders";
import { listaDePedidos, ocultarSinPagar } from "./pedidos";
import { esClaveDePruebas } from "@/lib/payments/stripe";

/**
 * Solo los pedidos pagados llegan al panel cuando la tienda cobra de verdad
 * (julio, 30-11-2026).
 *
 * Lo que se prueba aquí no es tanto el filtro como el interruptor: que hoy,
 * con el sandbox de Stripe, siga viéndose todo —que es lo que julio pidió
 * para poder probar— y que el día de las claves de verdad cambie solo.
 */

const SESION = "sesion-sin-pagar";
let acabadoId = "";

/** Claves con la forma de las de verdad, pero inventadas. */
const CLAVE_REAL = "sk_live_noesunaclavedeverdad";
const CLAVE_PRUEBAS = "sk_test_noesunaclavedeverdad";
const SECRETO = "whsec_noesunsecretodeverdad";

async function carrito(sesion = SESION) {
  const { pedidoId } = await guardarPliego(sesion, {
    acabadoId,
    copiasCompletas: 1,
    disenos: [
      {
        publicId: "disenos/gato",
        sinFondo: false,
        sinMargenes: false,
        bordeMm: 0,
        anchoPx: 1200,
        altoPx: 1200,
        anchoMm: 40,
        altoMm: 40,
        copias: 4,
      },
    ],
  });

  return db.pedido.findUniqueOrThrow({ where: { id: pedidoId } });
}

/** Un carrito que sí se pagó, como lo deja el aviso de Stripe. */
async function pedidoPagado(sesion: string) {
  const pedido = await carrito(sesion);
  return db.pedido.update({
    where: { id: pedido.id },
    data: { estado: "pagado", pagadoEn: new Date(), cobradoCents: 3000 },
  });
}

/** Cobrando de verdad: claves sin `_test_`. */
function tiendaCobrandoDeVerdad() {
  vi.stubEnv("STRIPE_CLAVE_SECRETA", CLAVE_REAL);
  vi.stubEnv("STRIPE_SECRETO_WEBHOOK", SECRETO);
}

beforeEach(async () => {
  vi.unstubAllEnvs();
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.acabado.deleteMany();

  const acabado = await db.acabado.create({
    data: { nombre: "Brillante", materialCents: 1000, precioHojaCents: 3000 },
  });
  acabadoId = acabado.id;
});

describe("de quién son las claves de Stripe", () => {
  it("las del sandbox llevan _test_ en el prefijo", () => {
    expect(esClaveDePruebas(CLAVE_PRUEBAS)).toBe(true);
    expect(esClaveDePruebas("rk_test_restringida")).toBe(true);
  });

  it("las de verdad, no", () => {
    expect(esClaveDePruebas(CLAVE_REAL)).toBe(false);
    expect(esClaveDePruebas("rk_live_restringida")).toBe(false);
  });

  // Una clave rara se da por real: así se esconde algo que no hacía falta
  // esconder, en vez de enseñar carritos en una tienda en marcha.
  it("una clave que no se reconoce se da por real", () => {
    expect(esClaveDePruebas("vete-a-saber")).toBe(false);
  });
});

describe("el interruptor del panel", () => {
  it("con el sandbox de Stripe no esconde nada: hay que poder probar", () => {
    vi.stubEnv("STRIPE_CLAVE_SECRETA", CLAVE_PRUEBAS);
    vi.stubEnv("STRIPE_SECRETO_WEBHOOK", SECRETO);

    expect(ocultarSinPagar()).toBe(false);
  });

  it("sin pasarela puesta, tampoco", () => {
    expect(ocultarSinPagar()).toBe(false);
  });

  it("con las claves de verdad, esconde", () => {
    tiendaCobrandoDeVerdad();

    expect(ocultarSinPagar()).toBe(true);
  });

  it("y PANEL_VER_SIN_PAGAR los devuelve a la lista", () => {
    tiendaCobrandoDeVerdad();
    vi.stubEnv("PANEL_VER_SIN_PAGAR", "si");

    expect(ocultarSinPagar()).toBe(false);
  });
});

describe("la lista de pedidos del panel", () => {
  it("hoy enseña los carritos a medias junto con los pagados", async () => {
    await carrito("sesion-a");
    await pedidoPagado("sesion-b");

    expect(await listaDePedidos({})).toHaveLength(2);
  });

  it("con la tienda cobrando de verdad, solo los pagados", async () => {
    await carrito("sesion-a");
    const pagado = await pedidoPagado("sesion-b");
    tiendaCobrandoDeVerdad();

    const lista = await listaDePedidos({});

    expect(lista).toHaveLength(1);
    expect(lista[0].codigo).toBe(pagado.codigo);
  });

  // Un pedido cobrado y luego devuelto es dinero que entró: tiene que
  // seguir estando, aunque ya no se imprima.
  it("un pedido cancelado sigue estando, porque se pagó", async () => {
    const pedido = await pedidoPagado("sesion-b");
    await db.pedido.update({
      where: { id: pedido.id },
      data: { estado: "cancelado", canceladoEn: new Date() },
    });
    tiendaCobrandoDeVerdad();

    expect(await listaDePedidos({})).toHaveLength(1);
  });

  it("pero la pestaña «Sin terminar» los sigue enseñando", async () => {
    const abandonado = await carrito("sesion-a");
    await pedidoPagado("sesion-b");
    tiendaCobrandoDeVerdad();

    const lista = await listaDePedidos({ estado: "borrador" });

    expect(lista).toHaveLength(1);
    expect(lista[0].codigo).toBe(abandonado.codigo);
  });

  // El cliente llama con su código en la mano: el panel no puede contestar
  // que ese pedido no existe.
  it("y buscar su código también", async () => {
    const abandonado = await carrito("sesion-a");
    tiendaCobrandoDeVerdad();

    const lista = await listaDePedidos({ busqueda: abandonado.codigo });

    expect(lista).toHaveLength(1);
    expect(lista[0].codigo).toBe(abandonado.codigo);
  });

  it("quien pida las dos cosas a la vez, las tiene", async () => {
    await carrito("sesion-a");
    await pedidoPagado("sesion-b");
    tiendaCobrandoDeVerdad();

    expect(await listaDePedidos({ sinPagar: "incluir" })).toHaveLength(2);
    expect(await listaDePedidos({ sinPagar: "ocultar" })).toHaveLength(1);
  });

  // La cola de trabajo nunca tuvo carritos dentro, y esto no la cambia.
  it("la cola de trabajo sigue igual", async () => {
    await carrito("sesion-a");
    await pedidoPagado("sesion-b");

    expect(await listaDePedidos({ estado: "pagado", orden: "cola" })).toHaveLength(1);
  });
});

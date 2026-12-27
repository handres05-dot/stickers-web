import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { guardarEnvio, guardarPliego, resumenDePedido } from "./index";
import { completarSinPagar, confirmarPago, prepararPago } from "./pago";
import { PasarelaSimulada } from "@/lib/payments/simulacion";

const SESION = "sesion-de-pago";
let acabadoId = "";
let metodoId = "";

const URLS = {
  urlVuelta: "http://localhost:3000/pago/vuelta",
  urlCancelacion: "http://localhost:3000/pago",
};

const CONSENTIMIENTOS = { condiciones: true, sinDesistimiento: true };

const DIRECCION = {
  nombre: "Marta Ruiz",
  email: "marta@ejemplo.es",
  telefono: "612345678",
  calle: "Calle Mayor 14",
  codigoPostal: "28013",
  ciudad: "Madrid",
};

const pasarela = new PasarelaSimulada();

async function pedidoListoParaPagar() {
  await guardarPliego(SESION, {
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
        copias: 6,
      },
    ],
  });
  await guardarEnvio(SESION, { ...DIRECCION, metodoId });
}

beforeEach(async () => {
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.pedido.deleteMany();
  await db.metodoEnvio.deleteMany();
  await db.usuario.deleteMany();
  await db.acabado.deleteMany();

  const acabado = await db.acabado.create({
    data: {
      nombre: "Brillante",
      materialCents: 1000,
      precioHojaCents: 3000,
    },
  });
  acabadoId = acabado.id;

  const metodo = await db.metodoEnvio.create({
    data: {
      nombre: "Estándar",
      descripcion: "48-72 h",
      precioBaseCents: 495,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 25,
    },
  });
  metodoId = metodo.id;
});

describe("preparar el pago (HU-7)", () => {
  it("devuelve a dónde mandar al cliente y guarda la referencia", async () => {
    await pedidoListoParaPagar();
    const { url, codigo } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    expect(url).toContain("http");

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.referenciaPago).not.toBeNull();
    // Todavía no está pagado: solo hemos abierto la sesión de pago.
    expect(pedido.estado).toBe("borrador");
    expect(pedido.pagadoEn).toBeNull();
  });

  // FR-015a: lo que el cliente vio es lo que se le cobra, pase lo que pase
  // después con los precios del catálogo.
  it("congela el precio: una hoja a 30,00 € más 4,95 € de envío", async () => {
    await pedidoListoParaPagar();
    const { codigo } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.cobradoCents).toBe(3000 + 495);

    await db.acabado.updateMany({ data: { precioHojaCents: 9900 } });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalConEnvioCents).toBe(3000 + 495);
  });

  it("deja constancia de los consentimientos, con la hora", async () => {
    await pedidoListoParaPagar();
    const { codigo } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.aceptoCondicionesEn).toBeInstanceOf(Date);
    expect(pedido.aceptoSinDesistimientoEn).toBeInstanceOf(Date);
  });

  it("no cobra sin aceptar las condiciones ni la renuncia a devolverlo", async () => {
    await pedidoListoParaPagar();

    await expect(
      prepararPago(SESION, { condiciones: false, sinDesistimiento: true }, URLS, pasarela),
    ).rejects.toThrow();
    await expect(
      prepararPago(SESION, { condiciones: true, sinDesistimiento: false }, URLS, pasarela),
    ).rejects.toThrow();
  });

  it("no cobra un pedido vacío ni uno sin dirección", async () => {
    await expect(prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela)).rejects.toThrow();

    await guardarPliego(SESION, {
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
          copias: 6,
        },
      ],
    });

    await expect(prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela)).rejects.toThrow();
  });
});

describe("confirmar el pago (FR-020)", () => {
  it("es lo único que marca el pedido como pagado", async () => {
    await pedidoListoParaPagar();
    const { codigo, referencia } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const resultado = await confirmarPago({ referencia, codigo, importeCents: 3495 });

    expect(resultado.yaEstaba).toBe(false);
    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.estado).toBe("pagado");
    expect(pedido.pagadoEn).toBeInstanceOf(Date);
  });

  /**
   * Principio VI. Los proveedores de pago reintentan sus avisos cuando no
   * reciben respuesta a tiempo: el mismo pago puede llegar tres veces. Si
   * eso moviera algo, el reloj del plazo de producción se reiniciaría solo.
   */
  it("aguanta que el mismo aviso llegue varias veces", async () => {
    await pedidoListoParaPagar();
    const { codigo, referencia } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    await confirmarPago({ referencia, codigo, importeCents: 3495 });
    const pagadoEn = (await db.pedido.findUniqueOrThrow({ where: { codigo } })).pagadoEn;

    const segunda = await confirmarPago({ referencia, codigo, importeCents: 3495 });
    const tercera = await confirmarPago({ referencia, codigo, importeCents: 3495 });

    expect(segunda.yaEstaba).toBe(true);
    expect(tercera.yaEstaba).toBe(true);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.pagadoEn).toEqual(pagadoEn);
  });

  it("no confirma un pago cuya referencia no conocemos", async () => {
    await expect(
      confirmarPago({ referencia: "sim_inventada", codigo: "ZZZZ-ZZZZ", importeCents: 100 }),
    ).rejects.toThrow();
  });

  // Un pago rechazado no deshace nada: el pliego sigue montado y se puede
  // volver a intentar (FR-022).
  it("un pedido sin confirmar sigue siendo editable", async () => {
    await pedidoListoParaPagar();
    await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const resumen = await resumenDePedido(SESION);
    expect(resumen).not.toBeNull();
    expect(resumen!.pliegos).toHaveLength(1);
  });

  // El agujero de la revisión del 27-12-2026: el precio se congelaba al
  // pasar por la pasarela y no se soltaba nunca, así que volver atrás y
  // ampliar el pedido salía al precio del pedido pequeño.
  it("al ampliar el pliego después de pasar por la pasarela, se cobra lo nuevo", async () => {
    await pedidoListoParaPagar();
    const primero = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);
    expect(primero.importeCents).toBe(3000 + 495);

    // El cliente vuelve al editor y pide diez copias de la hoja.
    const pliego = await db.pliego.findFirstOrThrow({
      where: { pedido: { sessionToken: SESION } },
      include: { disenos: true },
    });
    await guardarPliego(SESION, {
      pliegoId: pliego.id,
      acabadoId,
      copiasCompletas: 10,
      disenos: pliego.disenos.map((d) => ({
        publicId: d.publicId,
        sinFondo: d.sinFondo,
        sinMargenes: d.sinMargenes,
        bordeMm: d.bordeMm,
        anchoPx: d.anchoPx,
        altoPx: d.altoPx,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
      })),
    });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalCents).toBe(3000 * 10);

    const segundo = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);
    expect(segundo.importeCents).toBe(30_000 + 495);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo: segundo.codigo } });
    expect(pedido.cobradoCents).toBe(30_000 + 495);
  });

  // Lo mismo con el envío: la tarifa cobra 0,25 € por hoja a partir de la
  // décima, y se fijaba en el paso 3 con el pedido de entonces.
  it("el envío se recalcula con las hojas que el pedido tiene al cobrar", async () => {
    await pedidoListoParaPagar();

    const pliego = await db.pliego.findFirstOrThrow({
      where: { pedido: { sessionToken: SESION } },
      include: { disenos: true },
    });
    await guardarPliego(SESION, {
      pliegoId: pliego.id,
      acabadoId,
      copiasCompletas: 20,
      disenos: pliego.disenos.map((d) => ({
        publicId: d.publicId,
        sinFondo: d.sinFondo,
        sinMargenes: d.sinMargenes,
        bordeMm: d.bordeMm,
        anchoPx: d.anchoPx,
        altoPx: d.altoPx,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
      })),
    });

    // 20 hojas: 10 incluidas y 10 a 0,25 €.
    const esperado = 495 + 10 * 25;
    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.precioCents).toBe(esperado);

    const { codigo } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);
    const envio = await db.envio.findFirstOrThrow({ where: { pedido: { codigo } } });
    expect(envio.precioCents).toBe(esperado);
  });

  // Dos sesiones de pago abiertas: la vieja ya no encaja por referencia,
  // pero el código del pedido viene firmado en el aviso y sí encaja. Sin
  // esto el cliente pagaba y el pedido se quedaba en borrador.
  it("confirma un pago hecho en una sesión vieja, por el código del pedido", async () => {
    await pedidoListoParaPagar();
    const viejo = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);
    await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const resultado = await confirmarPago({
      referencia: viejo.referencia,
      codigo: viejo.codigo,
      importeCents: viejo.importeCents,
    });

    expect(resultado.yaEstaba).toBe(false);
    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo: viejo.codigo } });
    expect(pedido.estado).toBe("pagado");
    // Y se apunta lo que de verdad se cobró, no lo que esperábamos cobrar.
    expect(pedido.cobradoCents).toBe(viejo.importeCents);
  });
});

describe("completar sin pagar, solo en pruebas", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("deja el pedido pagado, pasando por el mismo camino que el cobro real", async () => {
    await pedidoListoParaPagar();
    const { codigo } = await completarSinPagar(SESION);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.estado).toBe("pagado");
    expect(pedido.pagadoEn).toBeInstanceOf(Date);
    // El precio se congeló igual que en el pago de verdad.
    expect(pedido.cobradoCents).toBe(3000 + 495);
    expect(pedido.referenciaPago).not.toBeNull();
  });

  /**
   * El candado importa más que la función. Una Server Action es una
   * dirección pública: si esto solo se comprobara al pintar el botón,
   * cualquiera podría completar pedidos sin pagar en la tienda publicada.
   */
  it("se niega en cuanto hay pasarela de pago configurada", async () => {
    vi.stubEnv("STRIPE_CLAVE_SECRETA", "sk_de_mentira");
    vi.stubEnv("STRIPE_SECRETO_WEBHOOK", "whsec_de_mentira");

    await pedidoListoParaPagar();
    await expect(completarSinPagar(SESION)).rejects.toThrow();
  });

  it("se niega si la tienda está en producción", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await pedidoListoParaPagar();
    await expect(completarSinPagar(SESION)).rejects.toThrow();
  });
});

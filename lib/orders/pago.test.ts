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
  await db.tramoPrecio.deleteMany();
  await db.acabado.deleteMany();

  const acabado = await db.acabado.create({
    data: {
      nombre: "Brillante",
      tramos: { create: [{ desdeStickers: 1, precioPorCopiaCents: 500 }] },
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
  it("congela el precio: 6 stickers a 5,00 € más 4,95 € de envío", async () => {
    await pedidoListoParaPagar();
    const { codigo } = await prepararPago(SESION, CONSENTIMIENTOS, URLS, pasarela);

    const pedido = await db.pedido.findUniqueOrThrow({ where: { codigo } });
    expect(pedido.cobradoCents).toBe(3000 + 495);

    await db.tramoPrecio.updateMany({ data: { precioPorCopiaCents: 900 } });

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

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  borradorDeSesion,
  congelarPrecios,
  eliminarPliego,
  guardarEnvio,
  guardarNota,
  guardarPliego,
  pedidoBorrador,
  resumenDePedido,
  LARGO_MAXIMO_NOTA,
  type EntradaPliego,
} from "./index";

const SESION = "sesion-de-prueba";
const OTRA_SESION = "sesion-de-otro";

let acabadoId = "";

async function sembrarAcabado() {
  const acabado = await db.acabado.create({
    data: {
      nombre: "Brillante",
      // Una hoja de 10,00 € de papel por el multiplicador ×3 son 30,00 €.
      // Sin corte ni manipulación: estas pruebas son de fontanería del
      // pedido, no de la fórmula de precios.
      materialCents: 1000,
      multiplicadorPorMil: 3000,
      precioMinimoHojaCents: 0,
    },
  });
  return acabado.id;
}

function entrada(parcial: Partial<EntradaPliego> = {}): EntradaPliego {
  return {
    acabadoId,
    copiasCompletas: 1,
    disenos: [
      {
        publicId: "disenos/gato",
        sinFondo: true,
        sinMargenes: false,
        bordeMm: 0,
        anchoPx: 1200,
        altoPx: 1200,
        anchoMm: 40,
        altoMm: 40,
        copias: 6,
      },
    ],
    ...parcial,
  };
}

beforeEach(async () => {
  // Cada prueba empieza con la base vacía: si una depende de lo que dejó
  // otra, deja de probar lo que dice probar.
  await db.disenoEnPliego.deleteMany();
  await db.pliego.deleteMany();
  await db.envio.deleteMany();
  await db.puntoDeRecogida.deleteMany();
  await db.pedido.deleteMany();
  await db.metodoEnvio.deleteMany();
  await db.usuario.deleteMany();
  await db.acabado.deleteMany();
  acabadoId = await sembrarAcabado();
});

describe("pedido borrador (FR-014)", () => {
  it("crea un pedido con código al guardar el primer pliego", async () => {
    const pedido = await pedidoBorrador(SESION);

    expect(pedido.codigo).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(pedido.estado).toBe("borrador");
  });

  it("la misma sesión vuelve al mismo pedido, no crea uno nuevo", async () => {
    const primero = await pedidoBorrador(SESION);
    const segundo = await pedidoBorrador(SESION);

    expect(segundo.id).toBe(primero.id);
    expect(await db.pedido.count()).toBe(1);
  });

  it("cada sesión tiene su propio pedido", async () => {
    const mio = await pedidoBorrador(SESION);
    const ajeno = await pedidoBorrador(OTRA_SESION);

    expect(ajeno.id).not.toBe(mio.id);
  });

  it("un pedido ya pagado no se reutiliza como borrador", async () => {
    const pedido = await pedidoBorrador(SESION);
    await db.pedido.update({ where: { id: pedido.id }, data: { estado: "pagado" } });

    expect(await borradorDeSesion(SESION)).toBeNull();

    const nuevo = await pedidoBorrador(SESION);
    expect(nuevo.id).not.toBe(pedido.id);
  });
});

describe("pliegos del pedido (FR-013)", () => {
  it("guarda el pliego con sus diseños y sus medidas", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());

    const guardado = await db.pliego.findUniqueOrThrow({
      where: { id: pliegoId },
      include: { disenos: true },
    });

    expect(guardado.disenos).toHaveLength(1);
    expect(guardado.disenos[0]).toMatchObject({
      publicId: "disenos/gato",
      sinFondo: true,
      anchoMm: 40,
      altoMm: 40,
      copias: 6,
      anchoPx: 1200,
    });
  });

  it("editar un pliego sustituye sus diseños, no los suma", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await guardarPliego(
      SESION,
      entrada({
        pliegoId,
        disenos: [
          {
            publicId: "disenos/perro",
            sinFondo: false,
            sinMargenes: true,
            bordeMm: 1,
            anchoPx: 900,
            altoPx: 600,
            anchoMm: 60,
            altoMm: 40,
            copias: 3,
          },
        ],
      }),
    );

    const disenos = await db.disenoEnPliego.findMany({ where: { pliegoId } });
    expect(disenos).toHaveLength(1);
    expect(disenos[0].publicId).toBe("disenos/perro");
    expect(await db.pliego.count()).toBe(1);
  });

  it("quitar un pliego lo borra con todos sus diseños", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await eliminarPliego(SESION, pliegoId);

    expect(await db.pliego.count()).toBe(0);
    expect(await db.disenoEnPliego.count()).toBe(0);
  });

  it("nadie puede tocar el pliego de otra sesión", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());

    await expect(eliminarPliego(OTRA_SESION, pliegoId)).rejects.toThrow();
    expect(await db.pliego.count()).toBe(1);
  });

  it("no acepta un pliego vacío ni medidas imposibles", async () => {
    await expect(guardarPliego(SESION, entrada({ disenos: [] }))).rejects.toThrow();
    await expect(
      guardarPliego(SESION, entrada({ copiasCompletas: 0 })),
    ).rejects.toThrow();
    await expect(
      guardarPliego(
        SESION,
        entrada({ disenos: [{ ...entrada().disenos[0], anchoMm: 999 }] }),
      ),
    ).rejects.toThrow();
  });

  it("no acepta un acabado que no existe o está desactivado", async () => {
    await expect(
      guardarPliego(SESION, entrada({ acabadoId: "no-existe" })),
    ).rejects.toThrow();

    await db.acabado.update({ where: { id: acabadoId }, data: { activo: false } });
    await expect(guardarPliego(SESION, entrada())).rejects.toThrow();
  });
});

describe("importes del pedido (principio IV)", () => {
  it("el total del resumen es el que sale de recalcular en el servidor", async () => {
    await guardarPliego(SESION, entrada());
    const resumen = await resumenDePedido(SESION);

    expect(resumen).not.toBeNull();
    expect(resumen!.pliegos).toHaveLength(1);

    const pliego = resumen!.pliegos[0];
    // Una hoja de 10,00 € de papel por el multiplicador ×3 = 30,00 €.
    expect(pliego.calculo.stickersPorJuego).toBe(6);
    expect(pliego.calculo.preciosPorHojaCents).toEqual([3000]);
    expect(pliego.calculo.precioCents).toBe(3000);
    expect(resumen!.totalCents).toBe(3000);
  });

  it("suma varios pliegos", async () => {
    await guardarPliego(SESION, entrada());
    await guardarPliego(SESION, entrada({ copiasCompletas: 2 }));

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos).toHaveLength(2);
    expect(resumen!.totalCents).toBe(3000 + 6000);
  });

  // FR-015a: lo que se cobró no puede moverse porque el taller cambie los
  // precios al día siguiente.
  it("una vez congelado, el precio ya no cambia aunque cambien los precios", async () => {
    const { pedidoId } = await guardarPliego(SESION, entrada());
    await congelarPrecios(pedidoId);

    await db.acabado.update({ where: { id: acabadoId }, data: { multiplicadorPorMil: 100 } });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalCents).toBe(3000);
  });

  it("mientras es borrador, el precio sigue al catálogo", async () => {
    await guardarPliego(SESION, entrada());
    await db.acabado.update({ where: { id: acabadoId }, data: { multiplicadorPorMil: 3600 } });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.totalCents).toBe(3600);
  });

  it("avisa de la imagen que no da resolución (FR-039)", async () => {
    await guardarPliego(
      SESION,
      entrada({
        disenos: [{ ...entrada().disenos[0], anchoPx: 300, altoPx: 300 }],
      }),
    );

    const resumen = await resumenDePedido(SESION);
    const aviso = resumen!.pliegos[0].disenos[0].aviso;

    expect(aviso).not.toBeNull();
    // 300 px a 300 ppp dan 25,4 mm.
    expect(aviso!.ladoMaximoMm).toBe(25);
  });
});

describe("nota del cliente en un pliego (FR-044)", () => {
  it("se guarda y se ve en el resumen", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await guardarNota(SESION, pliegoId, "El gato va para una botella, que aguante agua");

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos[0].nota).toBe(
      "El gato va para una botella, que aguante agua",
    );
  });

  it("se puede borrar dejándola vacía", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await guardarNota(SESION, pliegoId, "algo");
    await guardarNota(SESION, pliegoId, "   ");

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos[0].nota).toBeNull();
  });

  // Editar el pliego en el editor no debe llevarse por delante lo que el
  // cliente escribió en el paso 2.
  it("sobrevive a que se edite el pliego", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await guardarNota(SESION, pliegoId, "importante");
    await guardarPliego(SESION, entrada({ pliegoId, copiasCompletas: 4 }));

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.pliegos[0].nota).toBe("importante");
    expect(resumen!.pliegos[0].copiasCompletas).toBe(4);
  });

  it("no acepta una nota interminable", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await expect(
      guardarNota(SESION, pliegoId, "x".repeat(LARGO_MAXIMO_NOTA + 1)),
    ).rejects.toThrow();
  });

  it("nadie puede escribir en el pliego de otra sesión", async () => {
    const { pliegoId } = await guardarPliego(SESION, entrada());
    await expect(guardarNota(OTRA_SESION, pliegoId, "hola")).rejects.toThrow();
  });
});

const DIRECCION = {
  nombre: "Marta Ruiz",
  email: "marta.ruiz@ejemplo.es",
  telefono: "612 345 678",
  calle: "Calle Mayor 14",
  detalle: "3º B",
  codigoPostal: "28013",
  ciudad: "Madrid",
};

async function sembrarMetodo(parcial = {}) {
  return db.metodoEnvio.create({
    data: {
      nombre: "Correos 48-72 h",
      descripcion: "En sobre rígido, sin doblar",
      precioBaseCents: 495,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 25,
      diasMin: 2,
      diasMax: 3,
      ...parcial,
    },
  });
}

describe("datos de envío (HU-6, FR-016, FR-018)", () => {
  it("guarda la dirección y calcula el precio en el servidor", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();

    await guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio).not.toBeNull();
    expect(resumen!.envio!.ciudad).toBe("Madrid");
    // La provincia sale del código postal: el cliente no la escribe.
    expect(resumen!.envio!.provincia).toBe("Madrid");
    expect(resumen!.envio!.precioCents).toBe(495);
    expect(resumen!.totalConEnvioCents).toBe(resumen!.totalCents + 495);
  });

  // Principio IV: del navegador solo entran datos, nunca importes.
  it("ignora cualquier precio que venga del navegador", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();

    await guardarEnvio(SESION, {
      ...DIRECCION,
      metodoId: metodo.id,
      // @ts-expect-error justo lo que no se debe aceptar
      precioCents: 1,
    });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.precioCents).toBe(495);
  });

  it("se puede cambiar de dirección sin duplicar el envío", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();

    await guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id });
    await guardarEnvio(SESION, {
      ...DIRECCION,
      metodoId: metodo.id,
      ciudad: "Sevilla",
      codigoPostal: "41001",
    });

    expect(await db.envio.count()).toBe(1);
    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.ciudad).toBe("Sevilla");
    expect(resumen!.envio!.provincia).toBe("Sevilla");
  });

  it("rechaza una dirección incompleta o imposible", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();

    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id, codigoPostal: "99999" }),
    ).rejects.toThrow();
    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id, email: "no-es-un-correo" }),
    ).rejects.toThrow();
    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id, nombre: "" }),
    ).rejects.toThrow();
    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id, telefono: "123" }),
    ).rejects.toThrow();
  });

  it("no acepta un método de envío que no existe o está desactivado", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo({ activo: false });

    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id }),
    ).rejects.toThrow();
    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: "no-existe" }),
    ).rejects.toThrow();
  });

  it("no deja poner dirección a un pedido vacío", async () => {
    const metodo = await sembrarMetodo();
    await expect(
      guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id }),
    ).rejects.toThrow();
  });

  it("el cliente queda registrado por su correo, con su nombre (FR-041)", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();

    await guardarEnvio(SESION, { ...DIRECCION, metodoId: metodo.id });

    const usuario = await db.usuario.findUnique({
      where: { email: "marta.ruiz@ejemplo.es" },
    });
    expect(usuario?.nombre).toBe("Marta Ruiz");
  });
});

/**
 * Recogida en un punto: el cliente va a buscarlo y paga menos (FR-018a).
 *
 * Lo que se prueba aquí no es el precio —eso ya lo cubre `precioEnvioCents`—
 * sino que la dirección que se guarda es la del punto y no la que venga del
 * navegador. Si eso fallara, el paquete saldría hacia la casa del cliente
 * con la tarifa de recogida, o peor: hacia una dirección inventada.
 */
describe("recogida en un punto (FR-018a)", () => {
  async function sembrarPunto(parcial = {}) {
    return db.puntoDeRecogida.create({
      data: {
        nombre: "Citypaq Atocha",
        calle: "Glorieta del Emperador Carlos V, 1",
        detalle: "Vestíbulo",
        codigoPostal: "28012",
        ciudad: "Madrid",
        provincia: "Madrid",
        ...parcial,
      },
    });
  }

  it("guarda la dirección del punto, no la del cliente", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo({ nombre: "Recogida", entrega: "recogida" });
    const punto = await sembrarPunto();

    await guardarEnvio(SESION, {
      nombre: "Marta Ruiz",
      email: "marta.ruiz@ejemplo.es",
      telefono: "612 345 678",
      metodoId: metodo.id,
      puntoId: punto.id,
    });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.puntoNombre).toBe("Citypaq Atocha");
    expect(resumen!.envio!.calle).toBe("Glorieta del Emperador Carlos V, 1");
    expect(resumen!.envio!.detalle).toBe("Vestíbulo");
    expect(resumen!.envio!.codigoPostal).toBe("28012");
    expect(resumen!.envio!.ciudad).toBe("Madrid");
    expect(resumen!.envio!.provincia).toBe("Madrid");
    // El contacto sigue siendo el suyo: es quien lo va a recoger.
    expect(resumen!.envio!.nombre).toBe("Marta Ruiz");
  });

  it("ignora la dirección que venga del navegador", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo({ nombre: "Recogida", entrega: "recogida" });
    const punto = await sembrarPunto();

    // Una petición hecha a mano puede traer las dos cosas. Manda el punto.
    await guardarEnvio(SESION, {
      ...DIRECCION,
      metodoId: metodo.id,
      puntoId: punto.id,
    });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.calle).toBe("Glorieta del Emperador Carlos V, 1");
    expect(resumen!.envio!.ciudad).toBe("Madrid");
  });

  it("no deja elegir recogida sin decir dónde", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo({ nombre: "Recogida", entrega: "recogida" });
    await sembrarPunto();

    await expect(
      guardarEnvio(SESION, {
        nombre: "Marta Ruiz",
        email: "marta.ruiz@ejemplo.es",
        telefono: "612 345 678",
        metodoId: metodo.id,
      }),
    ).rejects.toThrow();
  });

  it("no deja elegir un punto apagado", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo({ nombre: "Recogida", entrega: "recogida" });
    const apagado = await sembrarPunto({ activo: false });

    await expect(
      guardarEnvio(SESION, {
        nombre: "Marta Ruiz",
        email: "marta.ruiz@ejemplo.es",
        telefono: "612 345 678",
        metodoId: metodo.id,
        puntoId: apagado.id,
      }),
    ).rejects.toThrow();
  });

  it("un envío a domicilio sigue exigiendo la dirección del cliente", async () => {
    await guardarPliego(SESION, entrada());
    const metodo = await sembrarMetodo();
    const punto = await sembrarPunto();

    // Mandar un punto no convierte un envío a casa en una recogida.
    await expect(
      guardarEnvio(SESION, {
        nombre: "Marta Ruiz",
        email: "marta.ruiz@ejemplo.es",
        telefono: "612 345 678",
        metodoId: metodo.id,
        puntoId: punto.id,
      }),
    ).rejects.toThrow();
  });

  it("cambiar de recogida a domicilio borra el punto del pedido", async () => {
    await guardarPliego(SESION, entrada());
    const recogida = await sembrarMetodo({ nombre: "Recogida", entrega: "recogida" });
    const aCasa = await sembrarMetodo({ nombre: "Estándar" });
    const punto = await sembrarPunto();

    await guardarEnvio(SESION, {
      nombre: "Marta Ruiz",
      email: "marta.ruiz@ejemplo.es",
      telefono: "612 345 678",
      metodoId: recogida.id,
      puntoId: punto.id,
    });
    await guardarEnvio(SESION, { ...DIRECCION, metodoId: aCasa.id });

    const resumen = await resumenDePedido(SESION);
    expect(resumen!.envio!.puntoNombre).toBeNull();
    expect(resumen!.envio!.calle).toBe("Calle Mayor 14");
  });
});

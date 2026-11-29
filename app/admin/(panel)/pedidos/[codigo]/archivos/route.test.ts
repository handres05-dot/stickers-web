import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * La descarga de todos los archivos de un pedido.
 *
 * Lo que se comprueba aquí es lo que no se ve al mirar la pantalla: que la
 * dirección pide sesión (lleva los archivos de un cliente), y que dentro
 * del zip está todo lo que hay que imprimir, con nombres que se entienden
 * en la carpeta de descargas.
 */

const haySesionAdmin = vi.fn();
const detalleDePedido = vi.fn();
const pdfDeMaterial = vi.fn();
const cortesDeMaterial = vi.fn();

vi.mock("@/lib/admin/acceso", () => ({ haySesionAdmin }));
vi.mock("@/lib/admin/pedidos", () => ({ detalleDePedido }));
vi.mock("@/lib/production/pdf", async () => {
  // `materialesDePedido` es cálculo puro: se usa el de verdad.
  const real = await vi.importActual<typeof import("@/lib/production/pdf")>(
    "@/lib/production/pdf",
  );
  return { materialesDePedido: real.materialesDePedido, pdfDeMaterial, cortesDeMaterial };
});

const { GET } = await import("./route");
const { crc32 } = await import("@/lib/production/zip");

/** Lo que hay dentro del zip, sin descomprimir: nombres y tamaños. */
function nombresDelZip(zip: Buffer): string[] {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const cuantos = zip.readUInt16LE(fin + 10);
  let cursor = zip.readUInt32LE(fin + 16);
  const nombres: string[] = [];

  for (let i = 0; i < cuantos; i += 1) {
    const largoNombre = zip.readUInt16LE(cursor + 28);
    nombres.push(zip.subarray(cursor + 46, cursor + 46 + largoNombre).toString("utf8"));
    cursor +=
      46 + largoNombre + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32);
  }

  return nombres;
}

/** Un pliego con las dos hojas, lo justo para que la ruta lo recorra. */
function pliego(id: string, acabadoId: string, nombre: string, hojas: number) {
  return {
    id,
    acabado: { id: acabadoId, nombre },
    copiasCompletas: 1,
    calculo: {
      hojas: Array.from({ length: hojas }, () => ({ colocadas: [] })),
      stickersPorJuego: 4,
      stickersTotales: 4,
    },
    disenos: [],
  };
}

function pedidoCon(pliegos: ReturnType<typeof pliego>[]) {
  return {
    resumen: { codigo: "H6AQ-GYJX", pliegos },
    nombre: "Marta Puig Serra",
    email: "marta@example.com",
    pagadoEn: new Date("2026-11-28T10:00:00Z"),
    creadoEn: new Date("2026-11-27T10:00:00Z"),
  };
}

const peticion = new Request("http://localhost/admin/pedidos/H6AQ-GYJX/archivos");
const params = Promise.resolve({ codigo: "H6AQ-GYJX" });

beforeEach(() => {
  vi.clearAllMocks();
  haySesionAdmin.mockResolvedValue(true);
  pdfDeMaterial.mockResolvedValue(Buffer.from("%PDF-1.7 de prueba"));
  cortesDeMaterial.mockImplementation(async (_resumen, _pedido, acabadoId: string) => [
    { medioCorteDxf: `medio de ${acabadoId}`, perforadoDxf: `perforado de ${acabadoId}`, svg: "" },
  ]);
});

describe("GET /admin/pedidos/[codigo]/archivos", () => {
  it("no da los archivos a quien no ha entrado al panel", async () => {
    haySesionAdmin.mockResolvedValue(false);
    detalleDePedido.mockResolvedValue(pedidoCon([pliego("p1", "mate", "Vinilo mate", 1)]));

    const respuesta = await GET(peticion, { params });

    expect(respuesta.status).toBe(401);
    // Y no se ha llegado ni a mirar el pedido.
    expect(detalleDePedido).not.toHaveBeenCalled();
  });

  it("dice que no existe cuando el código no es de nadie", async () => {
    detalleDePedido.mockResolvedValue(null);
    expect((await GET(peticion, { params })).status).toBe(404);
  });

  it("dice que no hay nada cuando el pedido está vacío", async () => {
    detalleDePedido.mockResolvedValue(pedidoCon([]));
    expect((await GET(peticion, { params })).status).toBe(404);
  });

  it("mete el PDF y los dos cortes de cada material, en su carpeta", async () => {
    detalleDePedido.mockResolvedValue(
      pedidoCon([
        pliego("p1", "mate", "Vinilo blanco mate", 1),
        pliego("p2", "holo", "Vinilo holográfico", 1),
      ]),
    );

    const respuesta = await GET(peticion, { params });
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Content-Type")).toBe("application/zip");
    expect(respuesta.headers.get("Content-Disposition")).toBe(
      'attachment; filename="H6AQ-GYJX-archivos.zip"',
    );
    // El zip se rehace en cada descarga: nada de guardarlo en caché.
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");

    const zip = Buffer.from(await respuesta.arrayBuffer());
    expect(nombresDelZip(zip)).toEqual([
      "H6AQ-GYJX/Vinilo-blanco-mate/H6AQ-GYJX-Vinilo-blanco-mate.pdf",
      "H6AQ-GYJX/Vinilo-blanco-mate/H6AQ-GYJX-Vinilo-blanco-mate-1-medio-corte.dxf",
      "H6AQ-GYJX/Vinilo-blanco-mate/H6AQ-GYJX-Vinilo-blanco-mate-1-perforado.dxf",
      "H6AQ-GYJX/Vinilo-holografico/H6AQ-GYJX-Vinilo-holografico.pdf",
      "H6AQ-GYJX/Vinilo-holografico/H6AQ-GYJX-Vinilo-holografico-1-medio-corte.dxf",
      "H6AQ-GYJX/Vinilo-holografico/H6AQ-GYJX-Vinilo-holografico-1-perforado.dxf",
    ]);

    // La fecha del pedido que se estampa en el archivo es la del pago.
    expect(pdfDeMaterial.mock.calls[0][1]).toMatchObject({
      codigo: "H6AQ-GYJX",
      fechaPedido: new Date("2026-11-28T10:00:00Z"),
    });
  });

  it("con un solo material no mete carpeta de material", async () => {
    detalleDePedido.mockResolvedValue(
      pedidoCon([pliego("p1", "papel", "Papel adhesivo", 2)]),
    );

    const zip = Buffer.from(await (await GET(peticion, { params })).arrayBuffer());
    expect(nombresDelZip(zip)).toEqual([
      "H6AQ-GYJX/H6AQ-GYJX-Papel-adhesivo.pdf",
      "H6AQ-GYJX/H6AQ-GYJX-Papel-adhesivo-1-medio-corte.dxf",
      "H6AQ-GYJX/H6AQ-GYJX-Papel-adhesivo-1-perforado.dxf",
    ]);
  });

  it("avisa sin romperse cuando no se puede generar un archivo", async () => {
    detalleDePedido.mockResolvedValue(pedidoCon([pliego("p1", "mate", "Vinilo mate", 1)]));
    pdfDeMaterial.mockRejectedValue(new Error("Cloudinary no contesta"));
    const callado = vi.spyOn(console, "error").mockImplementation(() => {});

    expect((await GET(peticion, { params })).status).toBe(500);
    callado.mockRestore();
  });

  it("deja el contenido entero: el CRC del zip cuadra con lo que se metió", async () => {
    detalleDePedido.mockResolvedValue(pedidoCon([pliego("p1", "mate", "Vinilo mate", 1)]));

    const zip = Buffer.from(await (await GET(peticion, { params })).arrayBuffer());
    const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    const primero = zip.readUInt32LE(fin + 16);

    expect(zip.readUInt32LE(primero + 16)).toBe(crc32(Buffer.from("%PDF-1.7 de prueba")));
  });
});

import { describe, expect, it } from "vitest";
import { inflateRawSync } from "node:zlib";
import { crc32, hacerZip, nombreLimpio } from "./zip";

/**
 * Un zip mal escrito no se nota al generarlo: se nota cuando Julio lo
 * descarga y Windows dice que está dañado. Así que aquí se abre de verdad,
 * leyendo el directorio central como lo lee un descompresor.
 */

/** Lee un zip y devuelve lo que hay dentro, nombre a nombre. */
function abrirZip(zip: Buffer): Map<string, Buffer> {
  // Final del directorio central: la firma, al final del archivo.
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(fin).toBeGreaterThan(-1);

  const cuantos = zip.readUInt16LE(fin + 10);
  let cursor = zip.readUInt32LE(fin + 16);
  const dentro = new Map<string, Buffer>();

  for (let i = 0; i < cuantos; i += 1) {
    expect(zip.readUInt32LE(cursor)).toBe(0x02014b50);
    const metodo = zip.readUInt16LE(cursor + 10);
    const crc = zip.readUInt32LE(cursor + 16);
    const comprimido = zip.readUInt32LE(cursor + 20);
    const crudo = zip.readUInt32LE(cursor + 24);
    const largoNombre = zip.readUInt16LE(cursor + 28);
    const largoExtra = zip.readUInt16LE(cursor + 30);
    const largoComentario = zip.readUInt16LE(cursor + 32);
    const donde = zip.readUInt32LE(cursor + 42);
    const nombre = zip.subarray(cursor + 46, cursor + 46 + largoNombre).toString("utf8");

    // La cabecera local tiene que estar donde dice el directorio central.
    expect(zip.readUInt32LE(donde)).toBe(0x04034b50);
    const nombreLocal = zip.readUInt16LE(donde + 26);
    const extraLocal = zip.readUInt16LE(donde + 28);
    expect(zip.subarray(donde + 30, donde + 30 + nombreLocal).toString("utf8")).toBe(nombre);

    const inicio = donde + 30 + nombreLocal + extraLocal;
    const cuerpo = zip.subarray(inicio, inicio + comprimido);
    const contenido = metodo === 8 ? inflateRawSync(cuerpo) : Buffer.from(cuerpo);

    expect(contenido.length).toBe(crudo);
    expect(crc32(contenido)).toBe(crc);
    dentro.set(nombre, contenido);
    cursor += 46 + largoNombre + largoExtra + largoComentario;
  }

  return dentro;
}

describe("crc32", () => {
  it("da el valor conocido de una cadena de prueba", () => {
    // Valor publicado para "123456789" con el CRC-32 del zip.
    expect(crc32(Buffer.from("123456789", "utf8"))).toBe(0xcbf43926);
  });

  it("de nada es cero", () => {
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("hacerZip", () => {
  it("devuelve cada archivo tal como entró", () => {
    const texto = "0 SECTION\n2 ENTITIES\n".repeat(200);
    const binario = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0x7f]);

    const zip = hacerZip([
      { nombre: "A1B2/A1B2-Brillante.pdf", contenido: binario },
      { nombre: "A1B2/A1B2-Brillante-1-medio-corte.dxf", contenido: Buffer.from(texto, "utf8") },
    ]);

    expect(zip.subarray(0, 2).toString("latin1")).toBe("PK");

    const dentro = abrirZip(zip);
    expect([...dentro.keys()]).toEqual([
      "A1B2/A1B2-Brillante.pdf",
      "A1B2/A1B2-Brillante-1-medio-corte.dxf",
    ]);
    expect(dentro.get("A1B2/A1B2-Brillante.pdf")).toEqual(binario);
    expect(dentro.get("A1B2/A1B2-Brillante-1-medio-corte.dxf")!.toString("utf8")).toBe(texto);
  });

  it("aprieta el DXF, que es texto repetido, y no engorda lo que ya viene comprimido", () => {
    const texto = Buffer.from("0 SECTION\n".repeat(500), "utf8");
    const zipTexto = hacerZip([{ nombre: "c.dxf", contenido: texto }]);
    expect(zipTexto.length).toBeLessThan(texto.length / 2);

    // Siete bytes que no se pueden comprimir: el zip no puede crecer más
    // que las cabeceras y los datos tal cual.
    const corto = Buffer.from([1, 2, 3, 4, 5, 6, 7]);
    const zipCorto = hacerZip([{ nombre: "c.bin", contenido: corto }]);
    expect(abrirZip(zipCorto).get("c.bin")).toEqual(corto);
  });

  it("escribe un zip vacío legible cuando no hay archivos", () => {
    expect(abrirZip(hacerZip([])).size).toBe(0);
  });

  it("guarda archivos grandes sin cortarlos", () => {
    // Un PDF de producción pesa megas: los desplazamientos tienen que
    // seguir cuadrando cuando el archivo no cabe en una cabecera.
    const grande = Buffer.alloc(3 * 1024 * 1024);
    for (let i = 0; i < grande.length; i += 1) grande[i] = (i * 31) % 251;

    const dentro = abrirZip(
      hacerZip([
        { nombre: "uno.bin", contenido: grande },
        { nombre: "dos.txt", contenido: Buffer.from("después del grande", "utf8") },
      ]),
    );

    expect(dentro.get("uno.bin")).toEqual(grande);
    expect(dentro.get("dos.txt")!.toString("utf8")).toBe("después del grande");
  });
});

describe("nombreLimpio", () => {
  it("deja un nombre que cualquier sistema acepta", () => {
    expect(nombreLimpio("Vinilo holográfico")).toBe("Vinilo-holografico");
    expect(nombreLimpio("  papel / adhesivo  ")).toBe("papel-adhesivo");
  });
});

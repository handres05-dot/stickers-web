import { deflateRawSync } from "node:zlib";

/**
 * Un .zip, escrito a mano (Julio, 29-11-2026).
 *
 * El panel necesitaba un enlace que se baje de una vez todo lo de un
 * pedido: el PDF de cada material y los dos DXF de cada página. Bajarlos de
 * uno en uno eran seis o siete clics por pedido.
 *
 * No se mete una dependencia para esto: el formato zip que necesitamos son
 * tres cabeceras y un CRC. Solo se escribe, nunca se lee, y los archivos se
 * tienen enteros en memoria (un pedido son unos pocos megas), así que no
 * hace falta ni streaming ni zip64.
 *
 * Referencia del formato: APPNOTE 6.3.10 de PKWARE, apartado 4.3.
 */

export type ArchivoZip = {
  /** Cómo se llama dentro del zip. Solo ASCII y `/` para carpetas. */
  nombre: string;
  contenido: Uint8Array;
};

/** Tabla del CRC-32 (polinomio 0xEDB88320), la que usa el zip. */
const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let bit = 0; bit < 8; bit += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tabla[i] = c >>> 0;
  }
  return tabla;
})();

export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < datos.length; i += 1) {
    c = TABLA_CRC[(c ^ datos[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * La fecha y la hora en el formato MS-DOS que guarda el zip: dos campos de
 * 16 bits, con la hora a dos segundos y el año desde 1980.
 */
function fechaDos(cuando: Date): { fecha: number; hora: number } {
  const anio = Math.max(1980, cuando.getFullYear());
  return {
    fecha: ((anio - 1980) << 9) | ((cuando.getMonth() + 1) << 5) | cuando.getDate(),
    hora:
      (cuando.getHours() << 11) |
      (cuando.getMinutes() << 5) |
      Math.floor(cuando.getSeconds() / 2),
  };
}

/**
 * Empaqueta los archivos en un zip.
 *
 * Cada archivo se guarda comprimido (deflate) si así ocupa menos, y tal
 * cual si no: un PDF ya viene comprimido y volver a apretarlo lo engorda.
 */
export function hacerZip(archivos: ArchivoZip[], cuando = new Date()): Buffer {
  const { fecha, hora } = fechaDos(cuando);
  const locales: Buffer[] = [];
  const central: Buffer[] = [];
  let desplazamiento = 0;

  for (const archivo of archivos) {
    const nombre = Buffer.from(archivo.nombre, "utf8");
    const crudo = Buffer.from(archivo.contenido);
    const comprimido = deflateRawSync(crudo, { level: 9 });
    const apretar = comprimido.length < crudo.length;
    const cuerpo = apretar ? comprimido : crudo;
    const metodo = apretar ? 8 : 0;
    const crc = crc32(crudo);

    const cabecera = Buffer.alloc(30);
    cabecera.writeUInt32LE(0x04034b50, 0); // firma de cabecera local
    cabecera.writeUInt16LE(20, 4); // versión necesaria: 2.0
    cabecera.writeUInt16LE(0x0800, 6); // bandera: el nombre va en UTF-8
    cabecera.writeUInt16LE(metodo, 8);
    cabecera.writeUInt16LE(hora, 10);
    cabecera.writeUInt16LE(fecha, 12);
    cabecera.writeUInt32LE(crc, 14);
    cabecera.writeUInt32LE(cuerpo.length, 18);
    cabecera.writeUInt32LE(crudo.length, 22);
    cabecera.writeUInt16LE(nombre.length, 26);
    cabecera.writeUInt16LE(0, 28); // sin campos extra
    locales.push(cabecera, nombre, cuerpo);

    const entrada = Buffer.alloc(46);
    entrada.writeUInt32LE(0x02014b50, 0); // firma del directorio central
    entrada.writeUInt16LE(0x031e, 4); // creado en Unix, versión 3.0
    entrada.writeUInt16LE(20, 6);
    entrada.writeUInt16LE(0x0800, 8);
    entrada.writeUInt16LE(metodo, 10);
    entrada.writeUInt16LE(hora, 12);
    entrada.writeUInt16LE(fecha, 14);
    entrada.writeUInt32LE(crc, 16);
    entrada.writeUInt32LE(cuerpo.length, 20);
    entrada.writeUInt32LE(crudo.length, 24);
    entrada.writeUInt16LE(nombre.length, 28);
    entrada.writeUInt16LE(0, 30); // extra
    entrada.writeUInt16LE(0, 32); // comentario
    entrada.writeUInt16LE(0, 34); // disco
    entrada.writeUInt16LE(0, 36); // atributos internos
    entrada.writeUInt32LE((0o100644 << 16) >>> 0, 38); // permisos de lectura
    entrada.writeUInt32LE(desplazamiento, 42);
    central.push(entrada, nombre);

    desplazamiento += cabecera.length + nombre.length + cuerpo.length;
  }

  const cuerpoCentral = Buffer.concat(central);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); // firma del final del directorio
  fin.writeUInt16LE(0, 4); // disco
  fin.writeUInt16LE(0, 6); // disco donde empieza el directorio
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(cuerpoCentral.length, 12);
  fin.writeUInt32LE(desplazamiento, 16);
  fin.writeUInt16LE(0, 20); // sin comentario

  return Buffer.concat([...locales, cuerpoCentral, fin]);
}

/**
 * El nombre de un material o de un pedido, dejado en algo que cualquier
 * sistema acepta como nombre de archivo: sin tildes, sin espacios y sin
 * signos.
 */
export function nombreLimpio(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

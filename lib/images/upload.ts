import { configCloudinary, firmar } from "./cloudinary";
import { ErrorDeCliente } from "@/lib/errores";

// FR-001: una o varias imágenes, JPG/PNG/WEBP, hasta 10 MB cada una.
//
// El tope no lo ponemos nosotros: Cloudinary rechaza con "File size too
// large. Got X. Maximum is 10485760" cualquier imagen de más de 10 MB en el
// plan actual. Se comprueba aquí para decírselo al cliente antes de que
// espere una subida que iba a fallar igual.
// Constitución, principio IX: el límite se comprueba en el navegador por
// cortesía, y se vuelve a comprobar aquí porque es donde de verdad cuenta.

export const FORMATOS_ACEPTADOS = ["image/jpeg", "image/png", "image/webp"] as const;
export const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024;

export type ImagenSubida = {
  publicId: string;
  url: string;
  anchoPx: number;
  altoPx: number;
};

/**
 * Dónde vive cada imagen en Cloudinary.
 *
 * Los retoques hechos a mano van aparte (FR-031) para poder distinguir de
 * un vistazo lo que subió el cliente de lo que salió de la goma. Es una
 * Los recortes hechos por la IA en el navegador del cliente van a
 * "recortes": ya vienen sin fondo, y la carpeta es lo que le dice a
 * `urlPieza` que no vuelva a pedírselo a Cloudinary.
 *
 * Es una lista cerrada y no un texto libre: la carpeta viaja firmada hasta
 * Cloudinary y no tiene por qué poder decidirla nadie desde fuera.
 */
export type Carpeta = "disenos" | "retoques" | "recortes";

/**
 * Lo más grande que se acepta en píxeles, mida lo que mida el archivo.
 *
 * Un PNG de dos megas puede declarar 20.000 × 20.000 píxeles: al abrirlo,
 * el servidor reserva cuatro bytes por píxel —1,6 GB— y el contenedor
 * muere, llevándose por delante a los demás clientes. Con este tope cabe de
 * sobra un A4 a 300 ppp (2.480 × 3.508 = 8,7 millones).
 */
export const MAX_PIXELES = 25_000_000;
export const LADO_MAXIMO_PX = 10_000;

/**
 * Lo que de verdad es el archivo, leído de sus primeros bytes.
 *
 * El `type` que trae un `File` lo decide quien lo manda, así que no prueba
 * nada: sin esto, la última palabra la tenía Cloudinary, después de haberse
 * subido el archivo entero.
 */
export function formatoDeLosBytes(bytes: Uint8Array): "png" | "jpeg" | "webp" | null {
  if (bytes.length < 12) return null;

  const empieza = (...valores: number[]) => valores.every((v, i) => bytes[i] === v);

  if (empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (empieza(0xff, 0xd8, 0xff)) return "jpeg";
  if (
    empieza(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

/**
 * Las medidas que declara la cabecera de un PNG (IHDR), sin abrirlo.
 *
 * Son los bytes 16 a 24, siempre en el mismo sitio: se leen antes de
 * decodificar nada, que es justo lo que hace falta para no reservar la
 * memoria de una imagen imposible.
 */
export function medidasDePng(bytes: Uint8Array): { ancho: number; alto: number } | null {
  if (bytes.length < 24 || formatoDeLosBytes(bytes) !== "png") return null;

  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { ancho: vista.getUint32(16), alto: vista.getUint32(20) };
}

/**
 * Comprueba las medidas antes de abrir el archivo. Lanza si no caben.
 */
export function asegurarMedidas(ancho: number, alto: number): void {
  if (ancho <= 0 || alto <= 0) {
    throw new ErrorDeCliente("Esa imagen no se puede leer. Prueba con otra.");
  }
  if (ancho > LADO_MAXIMO_PX || alto > LADO_MAXIMO_PX || ancho * alto > MAX_PIXELES) {
    throw new ErrorDeCliente(
      "Esa imagen tiene demasiados píxeles. Prueba con una algo más pequeña.",
    );
  }
}

export function validarArchivo(archivo: { type: string; size: number }): void {
  if (!FORMATOS_ACEPTADOS.includes(archivo.type as (typeof FORMATOS_ACEPTADOS)[number])) {
    throw new ErrorDeCliente("Ese formato no vale. Sube una imagen JPG, PNG o WEBP.");
  }
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    throw new ErrorDeCliente("La imagen pesa más de 10 MB. Prueba con una más ligera.");
  }
  if (archivo.size === 0) {
    throw new ErrorDeCliente("El archivo está vacío.");
  }
}

/**
 * Mira los bytes del archivo antes de mandarlo a ningún sitio: que sea una
 * imagen de verdad, de un formato que aceptamos, y que no tenga más
 * píxeles de los que se pueden abrir sin tirar el servidor.
 */
export async function validarContenido(archivo: Blob): Promise<Uint8Array> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());

  if (formatoDeLosBytes(bytes) === null) {
    throw new ErrorDeCliente("Ese archivo no es una imagen JPG, PNG o WEBP.");
  }

  const medidas = medidasDePng(bytes);
  if (medidas) asegurarMedidas(medidas.ancho, medidas.alto);

  return bytes;
}

export async function subirImagen(
  archivo: File,
  carpeta: Carpeta = "disenos",
): Promise<ImagenSubida> {
  validarArchivo(archivo);
  await validarContenido(archivo);

  const { cloudName, apiKey, apiSecret } = configCloudinary();
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const firmados = { folder: carpeta, timestamp };
  const formulario = new FormData();
  formulario.append("file", archivo);
  formulario.append("folder", carpeta);
  formulario.append("timestamp", timestamp);
  formulario.append("api_key", apiKey);
  formulario.append("signature", firmar(firmados, apiSecret));

  const respuesta = await conReintento(() =>
    fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: formulario,
      // Con plazo: sin él, una subida que Cloudinary deja colgada se queda
      // con los megas del archivo en memoria hasta que el propio servicio
      // corta la petición, minutos después.
      signal: AbortSignal.timeout(PLAZO_SUBIDA_MS),
    }),
  );

  if (!respuesta.ok) {
    // El motivo de Cloudinary se queda en el registro del servidor: sin él,
    // "falló la subida" no se puede diagnosticar. Al cliente le llega el
    // mensaje genérico de siempre (principio XI).
    throw new Error(
      `Cloudinary rechazó la subida (${respuesta.status}): ${await motivoDelError(respuesta)}`,
    );
  }

  const datos = (await respuesta.json()) as {
    public_id: string;
    secure_url: string;
    width: number;
    height: number;
  };

  return {
    publicId: datos.public_id,
    url: datos.secure_url,
    anchoPx: datos.width,
    altoPx: datos.height,
  };
}

const PLAZO_SUBIDA_MS = 30_000;

/**
 * Vuelve a intentarlo una vez cuando el fallo puede ser pasajero: la red o
 * un 5xx de Cloudinary. Un 4xx no se reintenta, porque la respuesta va a
 * ser la misma y lo único que se consigue es que el cliente espere el
 * doble.
 */
async function conReintento(pedir: () => Promise<Response>): Promise<Response> {
  try {
    const respuesta = await pedir();
    if (respuesta.status < 500) return respuesta;

    console.warn(`[subida] Cloudinary respondió ${respuesta.status}, se reintenta`);
    await respuesta.body?.cancel().catch(() => {});
  } catch (error) {
    console.warn("[subida] la subida falló, se reintenta:", error);
  }

  return pedir();
}

async function motivoDelError(respuesta: Response): Promise<string> {
  try {
    const cuerpo = (await respuesta.json()) as { error?: { message?: string } };
    return cuerpo.error?.message ?? "sin detalle";
  } catch {
    return "respuesta ilegible";
  }
}

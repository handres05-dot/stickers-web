import { createHash } from "node:crypto";

// Configuración de Cloudinary (ADR-001). Se habla con su API REST
// directamente: la subida es un POST firmado y las transformaciones son
// simples URLs, así que no hace falta añadir su SDK como dependencia.

export type ConfigCloudinary = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export function configCloudinary(): ConfigCloudinary {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Faltan credenciales de Cloudinary: define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET (ver .env.example)",
    );
  }

  return { cloudName, apiKey, apiSecret };
}

/** Firma de los parámetros de subida, según el esquema de Cloudinary. */
export function firmar(params: Record<string, string>, apiSecret: string): string {
  const aFirmar = Object.keys(params)
    .sort()
    .map((clave) => `${clave}=${params[clave]}`)
    .join("&");

  return createHash("sha1").update(aFirmar + apiSecret).digest("hex");
}

export function urlEntrega(
  cloudName: string,
  transformaciones: string[],
  publicId: string,
  extension = "png",
): string {
  const cadena = transformaciones.filter(Boolean).join("/");
  const ruta = cadena ? `${cadena}/${publicId}` : publicId;
  return `https://res.cloudinary.com/${cloudName}/image/upload/${ruta}.${extension}`;
}

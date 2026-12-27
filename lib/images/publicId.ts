// El identificador con el que vive una imagen en Cloudinary, comprobado.
//
// Función pura, sin credenciales ni variables de entorno: la usan el zod del
// pedido y las Server Actions del editor.

import { ErrorDeCliente } from "@/lib/errores";

/** Las tres carpetas que usa la tienda, y no hay más (ver `upload.ts`). */
export const CARPETAS = ["disenos", "retoques", "recortes"] as const;

/**
 * Carpeta conocida, una barra, y un nombre de los que pone Cloudinary:
 * letras, números, guion y guion bajo. Nada más.
 *
 * Esto es lo que impide que el identificador, que llega del navegador, se
 * cuele en la URL de entrega como si fuera una transformación. Sin la
 * comprobación se podían pedir renders inventados —y un recorte con IA
 * cuesta cuota cada vez— o subir «..» hasta salirse de la carpeta.
 */
const FORMA = new RegExp(`^(${CARPETAS.join("|")})/[A-Za-z0-9_-]{1,120}$`);

export function publicIdValido(publicId: string): boolean {
  return FORMA.test(publicId);
}

/**
 * El mismo control, pero lanzando el error que ya sabe enseñar el editor.
 * Se usa en las acciones, donde el identificador llega de fuera.
 */
export function asegurarPublicId(publicId: unknown): string {
  if (typeof publicId !== "string" || !publicIdValido(publicId)) {
    throw new ErrorDeCliente("Esa imagen ya no está disponible. Vuelve a subirla.");
  }
  return publicId;
}

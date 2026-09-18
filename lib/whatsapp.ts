/**
 * Enlace para escribirle por WhatsApp al cliente de un pedido (FR-045).
 *
 * WhatsApp solo entiende el número en formato internacional y sin signos.
 * El cliente escribe el suyo como quiere —"612 34 56 78", "+34 612345678"—,
 * así que aquí se normaliza antes de armar el enlace.
 */

/** España. El día que se venda fuera, esto sale de la dirección del envío. */
const PREFIJO_POR_DEFECTO = "34";

export function telefonoInternacional(
  telefono: string,
  prefijo = PREFIJO_POR_DEFECTO,
): string | null {
  const soloDigitos = telefono.replace(/\D/g, "");
  if (soloDigitos.length < 9) return null;

  // Ya viene con prefijo internacional, con o sin el signo delante.
  if (telefono.trim().startsWith("+")) return soloDigitos;
  if (soloDigitos.length > 9 && soloDigitos.startsWith(prefijo)) return soloDigitos;

  if (soloDigitos.length !== 9) return null;
  return prefijo + soloDigitos;
}

/**
 * El enlace, con el mensaje ya escrito.
 *
 * Se manda el saludo hecho a propósito: quien atiende el taller no debería
 * tener que redactar de cero para preguntar una cosa, y al cliente le llega
 * un mensaje que se entiende sin contexto.
 */
export function enlaceWhatsApp(telefono: string, mensaje: string): string | null {
  const numero = telefonoInternacional(telefono);
  if (!numero) return null;

  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function mensajeParaPedido(codigo: string, nombre: string | null): string {
  const saludo = nombre ? `Hola ${nombre.split(" ")[0]}` : "Hola";
  return `${saludo}, te escribimos de PliegoStickers por tu pedido ${codigo}.`;
}

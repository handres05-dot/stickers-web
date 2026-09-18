import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Sesión del administrador (ADR-004, enmienda de 2026-09-18).
 *
 * La ficha de sesión es "hasta cuándo vale" más una firma de ese mismo
 * dato. La firma se calcula con un secreto que solo conoce el servidor,
 * así que se puede comprobar que la ficha la hemos emitido nosotros sin
 * guardar ninguna lista de sesiones abiertas.
 *
 * Lo que esto impide, que es lo importante: cambiar la caducidad para no
 * salir nunca. La caducidad va firmada, así que si se toca, la firma deja
 * de cuadrar.
 */

export function crearFicha(secreto: string, duracionSegundos: number): string {
  const caducidad = Date.now() + duracionSegundos * 1000;
  return `${caducidad}.${firmar(String(caducidad), secreto)}`;
}

export function verificarFicha(ficha: string, secreto: string): boolean {
  const partes = ficha.split(".");
  if (partes.length !== 2) return false;

  const [caducidadTexto, firma] = partes;
  const caducidad = Number(caducidadTexto);
  if (!Number.isSafeInteger(caducidad)) return false;

  const esperada = firmar(caducidadTexto, secreto);
  if (firma.length !== esperada.length) return false;
  if (!timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return false;

  return caducidad > Date.now();
}

function firmar(texto: string, secreto: string): string {
  return createHmac("sha256", secreto).update(texto).digest("base64url");
}

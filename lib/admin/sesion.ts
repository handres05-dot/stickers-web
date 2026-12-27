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
 *
 * Y lleva un número de versión, también firmado, para poder echar de golpe
 * a todas las sesiones abiertas: si la cookie se escapa —queda en un
 * registro, en un ordenador prestado—, vale ocho horas y no había forma de
 * cortarla sin cambiar el secreto entero y tener que volver a configurar el
 * panel. Basta con subir `ADMIN_SESION_VERSION` en Cloud Run.
 */

/** Sesiones emitidas con otra versión dejan de valer al momento. */
export function versionDeSesion(): string {
  const valor = process.env.ADMIN_SESION_VERSION?.trim();
  return valor && /^[0-9]{1,6}$/.test(valor) ? valor : "1";
}

export function crearFicha(secreto: string, duracionSegundos: number): string {
  const caducidad = Date.now() + duracionSegundos * 1000;
  const version = versionDeSesion();
  return `${version}.${caducidad}.${firmar(`${version}.${caducidad}`, secreto)}`;
}

export function verificarFicha(ficha: string, secreto: string): boolean {
  const partes = ficha.split(".");
  if (partes.length !== 3) return false;

  const [version, caducidadTexto, firma] = partes;
  if (version !== versionDeSesion()) return false;

  const caducidad = Number(caducidadTexto);
  if (!Number.isSafeInteger(caducidad)) return false;

  const esperada = firmar(`${version}.${caducidadTexto}`, secreto);
  if (firma.length !== esperada.length) return false;
  if (!timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return false;

  return caducidad > Date.now();
}

function firmar(texto: string, secreto: string): string {
  return createHmac("sha256", secreto).update(texto).digest("base64url");
}

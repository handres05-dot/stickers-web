import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";

/**
 * Identifica al cliente que compra como invitado (FR-014).
 *
 * Es un número al azar guardado en una cookie: no lleva nombre, ni correo,
 * ni nada que identifique a una persona, solo sirve para volver a encontrar
 * su pedido cuando vuelva. Va como `httpOnly`, así que ningún script de la
 * página puede leerla — si se pudiera, cualquier script de terceros metido
 * en la web podría hacerse pasar por el cliente y ver su pedido.
 */

const NOMBRE_COOKIE = "pedido_sesion";
const DURACION_SEGUNDOS = 30 * 24 * 60 * 60;

/** Lee la sesión sin crearla. Sirve en páginas, donde no se puede escribir. */
export async function leerTokenDeSesion(): Promise<string | null> {
  const almacen = await cookies();
  return almacen.get(NOMBRE_COOKIE)?.value ?? null;
}

/**
 * La sesión del cliente, creándola si aún no tenía.
 *
 * Solo se puede llamar desde una Server Action o un route handler: Next no
 * deja escribir cookies mientras se dibuja una página.
 */
export async function asegurarTokenDeSesion(): Promise<string> {
  const almacen = await cookies();
  const existente = almacen.get(NOMBRE_COOKIE)?.value;
  if (existente) return existente;

  const token = randomBytes(32).toString("base64url");
  almacen.set(NOMBRE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_SEGUNDOS,
  });

  return token;
}

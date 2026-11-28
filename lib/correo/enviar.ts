/**
 * Quién lleva los correos (SDD: Resend). Se llama a su API con `fetch`, sin
 * librería: son cuatro campos y así no hay una dependencia más que vigilar.
 *
 * Mientras no haya clave, el correo no sale: se escribe en el registro del
 * servidor y se da por enviado. Es lo mismo que hace el pago sin claves de
 * Stripe, y permite probar todo el flujo en local sin mandar nada a nadie.
 *
 * Variables de entorno:
 *   RESEND_API_KEY   la clave de Resend. Vacía: modo simulado.
 *   CORREO_REMITENTE «Visual <pedidos@visualstickers.es>». El dominio tiene
 *                    que estar verificado en Resend.
 *   CORREO_RESPONDER_A a dónde van las respuestas del cliente (opcional).
 */

import type { Correo } from "./plantillas";

export type Envio = { para: string; correo: Correo; idempotencia: string };
export type Resultado = { ok: true; simulado: boolean } | { ok: false; error: string };

export type Cartero = (envio: Envio) => Promise<Resultado>;

const URL_RESEND = "https://api.resend.com/emails";

export const carteroResend: Cartero = async ({ para, correo, idempotencia }) => {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) {
    console.info(`[correo] (simulado, sin RESEND_API_KEY) a ${para}: ${correo.asunto}`);
    return { ok: true, simulado: true };
  }

  const remitente = process.env.CORREO_REMITENTE;
  if (!remitente) return { ok: false, error: "Falta CORREO_REMITENTE" };

  try {
    const respuesta = await fetch(URL_RESEND, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clave}`,
        "Content-Type": "application/json",
        // Si el mismo aviso se manda dos veces, Resend lo envía una.
        "Idempotency-Key": idempotencia,
      },
      body: JSON.stringify({
        from: remitente,
        to: [para],
        subject: correo.asunto,
        html: correo.html,
        text: correo.texto,
        ...(process.env.CORREO_RESPONDER_A ? { reply_to: process.env.CORREO_RESPONDER_A } : {}),
      }),
    });
    if (!respuesta.ok) {
      return { ok: false, error: `Resend respondió ${respuesta.status}: ${await respuesta.text()}` };
    }
    return { ok: true, simulado: false };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

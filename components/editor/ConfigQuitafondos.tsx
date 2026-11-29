"use client";

import { configurarQuitafondos } from "@/lib/fondo";

/**
 * Le pasa al quitafondos del navegador dónde está el modelo, leído por el
 * servidor al servir la página (ver `configurarQuitafondos`). No pinta nada.
 * Va antes del editor para que la configuración esté puesta cuando este
 * empiece a precargar el modelo.
 */
export function ConfigQuitafondos({ urlModelo, urlMotor }: { urlModelo: string; urlMotor: string }) {
  if (typeof window !== "undefined") configurarQuitafondos({ urlModelo, urlMotor });
  return null;
}

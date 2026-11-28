"use client";

import { createContext, useContext } from "react";
import type { Idioma } from "@/lib/idioma";

const ContextoIdioma = createContext<Idioma>("es");

/** Lo pone el layout con el idioma que ha decidido el servidor. */
export function ProveedorIdioma({ idioma, children }: { idioma: Idioma; children: React.ReactNode }) {
  return <ContextoIdioma.Provider value={idioma}>{children}</ContextoIdioma.Provider>;
}

/** El idioma en un componente del navegador. */
export function useIdioma(): Idioma {
  return useContext(ContextoIdioma);
}

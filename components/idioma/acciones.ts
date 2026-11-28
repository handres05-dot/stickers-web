"use server";

import { cookies } from "next/headers";
import { COOKIE_IDIOMA, idiomaDe } from "@/lib/idioma";

/** Guarda el idioma elegido en el selector durante un año. */
export async function elegirIdioma(valor: string): Promise<void> {
  (await cookies()).set(COOKIE_IDIOMA, idiomaDe(valor), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

/**
 * Los dos idiomas de la tienda (SDD: web, correos y avisos en español y
 * catalán, con selector visible).
 *
 * El idioma va en una cookie, no en la dirección: las páginas son las
 * mismas y cambian de texto. Si no hay cookie, se mira el idioma del
 * navegador; y si tampoco dice nada, castellano.
 *
 * Este archivo lo pueden usar el servidor y el navegador: no lee cookies.
 */

export type Idioma = "es" | "ca";
export const IDIOMAS: readonly Idioma[] = ["es", "ca"];
export const COOKIE_IDIOMA = "idioma";

/** Nombre de cada idioma escrito en su propio idioma, para el selector. */
export const NOMBRE_IDIOMA: Record<Idioma, string> = { es: "Castellano", ca: "Català" };

export function idiomaDe(valor: string | null | undefined): Idioma {
  return valor === "ca" ? "ca" : "es";
}

/**
 * Lo que pide el navegador en «Accept-Language». Gana el primero de la
 * lista que sea castellano o catalán: «ca-ES,ca;q=0.9,es;q=0.8» → ca.
 */
export function idiomaDelNavegador(cabecera: string | null | undefined): Idioma {
  for (const parte of (cabecera ?? "").split(",")) {
    const codigo = parte.split(";")[0].trim().toLowerCase().split("-")[0];
    if (codigo === "ca") return "ca";
    if (codigo === "es") return "es";
  }
  return "es";
}

/** Un juego de textos por idioma, con la misma forma en los dos. */
export type Textos<T> = Record<Idioma, T>;

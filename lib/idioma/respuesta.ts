import { idiomaActual } from "./servidor";
import { errorEnIdioma } from "./errores";

/** Un mensaje de error para el cliente, en el idioma en que está mirando. */
export async function enSuIdioma(mensaje: string): Promise<string> {
  return errorEnIdioma(mensaje, await idiomaActual());
}

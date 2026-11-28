import { cookies, headers } from "next/headers";
import { COOKIE_IDIOMA, idiomaDe, idiomaDelNavegador, type Idioma } from "./index";

/**
 * El idioma de quien está mirando, en el servidor: el que eligió en el
 * selector y, si nunca eligió, el de su navegador.
 */
export async function idiomaActual(): Promise<Idioma> {
  const guardado = (await cookies()).get(COOKIE_IDIOMA)?.value;
  if (guardado) return idiomaDe(guardado);
  return idiomaDelNavegador((await headers()).get("accept-language"));
}

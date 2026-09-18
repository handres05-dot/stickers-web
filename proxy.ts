import { NextResponse, type NextRequest } from "next/server";
import { claveCorrecta, claveDeLaCabecera, claveDeVisita, necesitaPuerta } from "@/lib/puerta";

/**
 * Lo primero que toca cualquier petición que llega a la tienda (el archivo
 * que Next 16 llama `proxy` y antes se llamaba `middleware`).
 *
 * Mientras exista `TIENDA_CLAVE_VISITA`, la tienda está cerrada y pide
 * contraseña. Sin esa variable —que es lo que pasa en un ordenador de
 * desarrollo— esto no hace nada y la tienda funciona como siempre.
 *
 * La lógica está en `lib/puerta.ts`, con sus pruebas. Aquí solo se conecta.
 *
 * Se llama `proxy` y no `middleware` porque Next 16 renombró el invento: el
 * nombre viejo sigue funcionando, pero avisa de que está de retirada.
 */
export async function proxy(peticion: NextRequest) {
  const esperada = claveDeVisita();
  if (!esperada) return NextResponse.next();

  if (!necesitaPuerta(peticion.nextUrl.pathname)) return NextResponse.next();

  const recibida = claveDeLaCabecera(peticion.headers.get("authorization"));

  if (await claveCorrecta(recibida, esperada)) {
    const respuesta = NextResponse.next();
    // Aunque se cuele el enlace, que no acabe en los buscadores.
    respuesta.headers.set("X-Robots-Tag", "noindex, nofollow");
    return respuesta;
  }

  /**
   * Por qué se ha rechazado, sin decir nunca qué se recibió.
   *
   * La diferencia importa al depurar: "sin cabecera" suele significar que
   * algo por el camino la está quitando, y "clave distinta" que el que
   * llama se equivoca. Sin esto, las dos averías se ven idénticas desde
   * fuera: un 401 y a callar.
   */
  console.warn(
    `[puerta] rechazada · ${recibida === null ? "no llego cabecera" : "clave distinta"} · ${peticion.nextUrl.pathname}`,
  );

  return new NextResponse("Esta tienda todavía no está abierta.", {
    status: 401,
    headers: {
      // Esto es lo que hace que el navegador enseñe su ventanita pidiendo
      // usuario y contraseña, sin tener que escribir ninguna pantalla.
      "WWW-Authenticate": 'Basic realm="Tienda en pruebas", charset="UTF-8"',
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export const config = {
  /**
   * Todo menos lo que Next sirve por su cuenta. El filtro de verdad está en
   * `necesitaPuerta`, que es el que se puede probar; esto solo evita que el
   * middleware se despierte para cada archivo estático.
   */
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

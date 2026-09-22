import { NextResponse, type NextRequest } from "next/server";
import {
  claveCorrecta,
  claveDeLaCabecera,
  claveDeVisita,
  necesitaPuerta,
  tiendaAbierta,
} from "@/lib/puerta";

/**
 * Lo primero que toca cualquier petición que llega a la tienda (el archivo
 * que Next 16 llama `proxy` y antes se llamaba `middleware`).
 *
 * Hace dos cosas que conviene no confundir:
 *
 * 1. **La contraseña de visita.** Mientras exista `TIENDA_CLAVE_VISITA`,
 *    la tienda pide contraseña. Sin esa variable —que es lo que pasa en un
 *    ordenador de desarrollo— no pide nada.
 * 2. **Mantenerla fuera de los buscadores** mientras no pueda vender, con
 *    o sin contraseña. Son cosas distintas: quitar la contraseña para poder
 *    enseñar la tienda no debería meterla en Google con el aviso legal a
 *    medias y Stripe en pruebas.
 *
 * La lógica está en `lib/puerta.ts`, con sus pruebas. Aquí solo se conecta.
 *
 * Se llama `proxy` y no `middleware` porque Next 16 renombró el invento: el
 * nombre viejo sigue funcionando, pero avisa de que está de retirada.
 */
export async function proxy(peticion: NextRequest) {
  // Lo que no pasa por la puerta tampoco necesita nada de esto: son
  // archivos que sirve Next, y el aviso de pago que llama Stripe.
  if (!necesitaPuerta(peticion.nextUrl.pathname)) return NextResponse.next();

  const esperada = claveDeVisita();
  if (!esperada) return sinBuscadores(NextResponse.next());

  const recibida = claveDeLaCabecera(peticion.headers.get("authorization"));

  if (await claveCorrecta(recibida, esperada)) {
    return sinBuscadores(NextResponse.next());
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

  return sinBuscadores(
    new NextResponse("Esta tienda todavía no está abierta.", {
      status: 401,
      headers: {
        // Esto es lo que hace que el navegador enseñe su ventanita pidiendo
        // usuario y contraseña, sin tener que escribir ninguna pantalla.
        "WWW-Authenticate": 'Basic realm="Tienda en pruebas", charset="UTF-8"',
      },
    }),
  );
}

/**
 * Pide a los buscadores que no la guarden mientras no pueda vender.
 *
 * Va en la cabecera y no solo en `robots.txt` porque son dos cosas
 * distintas: el archivo pide que no la rastreen, y esta cabecera pide que
 * no la guarden aunque lleguen por un enlace que alguien haya compartido.
 */
function sinBuscadores(respuesta: NextResponse): NextResponse {
  if (!tiendaAbierta()) {
    respuesta.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return respuesta;
}

export const config = {
  /**
   * Todo menos lo que Next sirve por su cuenta. El filtro de verdad está en
   * `necesitaPuerta`, que es el que se puede probar; esto solo evita que el
   * middleware se despierte para cada archivo estático.
   */
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

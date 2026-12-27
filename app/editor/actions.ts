"use server";

import { pedirCuandoEsteLista } from "@/lib/images/esperar";
import { redirect } from "next/navigation";
import { PNG } from "pngjs";
import { quitarRestos } from "@/lib/images/restos";
import { asegurarMedidas, medidasDePng, subirImagen, validarArchivo } from "@/lib/images/upload";
import { asegurarPublicId } from "@/lib/images/publicId";
import { frenarAccion } from "@/lib/freno";
import { urlVistaPrevia } from "@/lib/images/resolution";
import { mensajeParaCliente } from "@/lib/errores";
import { enSuIdioma } from "@/lib/idioma/respuesta";
import { guardarPliego, type EntradaPliego } from "@/lib/orders";
import { asegurarTokenDeSesion } from "@/lib/orders/sesion";

// Server Actions del editor. Todo lo que toca credenciales o cuesta dinero
// pasa por aquí: el navegador nunca habla con Cloudinary directamente.
//
// Y por eso todas empiezan igual: con la sesión del cliente y con un freno.
// Una Server Action es una dirección pública que cualquiera puede llamar en
// bucle, y aquí cada llamada se paga —el almacenamiento de Cloudinary, y 75
// unidades de cuota por cada recorte con IA—. Sin esto, la factura la
// escribe quien quiera (revisión del 27-12-2026).

/**
 * Lo que cabe hacer desde un mismo navegador en una hora. Son números
 * holgados para quien está diseñando de verdad: un pliego admite 30
 * imágenes, así que con 80 subidas caben dos pliegos llenos y las pruebas.
 */
const SUBIDAS_POR_SESION = { veces: 80, ventanaMs: 60 * 60 * 1000 };
const SUBIDAS_POR_RED = { veces: 300, ventanaMs: 60 * 60 * 1000 };
/** Los recortes con IA son los que cuestan cuota, así que van más cortos. */
const RENDERS_POR_SESION = { veces: 150, ventanaMs: 60 * 60 * 1000 };
const RENDERS_POR_RED = { veces: 500, ventanaMs: 60 * 60 * 1000 };

/**
 * La sesión del cliente, con el freno de esta acción ya aplicado.
 *
 * La sesión no identifica a nadie —es un número al azar en una cookie—,
 * pero sirve para contar por navegador en vez de por el mundo entero.
 */
async function sesionConFreno(accion: "subida" | "render"): Promise<string> {
  const sesion = await asegurarTokenDeSesion();
  await frenarAccion(
    accion,
    sesion,
    accion === "subida" ? SUBIDAS_POR_SESION : RENDERS_POR_SESION,
    accion === "subida" ? SUBIDAS_POR_RED : RENDERS_POR_RED,
  );
  return sesion;
}

export type RespuestaSubida =
  | { ok: true; publicId: string; url: string; anchoPx: number; altoPx: number }
  | { ok: false; error: string };

export async function subirDiseno(formulario: FormData): Promise<RespuestaSubida> {
  const archivo = formulario.get("archivo");

  if (!(archivo instanceof File)) {
    return { ok: false, error: await enSuIdioma("No se recibió ninguna imagen.") };
  }

  try {
    await sesionConFreno("subida");
    // Principio IX: se revalida en el servidor lo que el navegador ya
    // comprobó, porque la comprobación del navegador es una cortesía.
    validarArchivo(archivo);
    const subida = await subirImagen(archivo);

    return {
      ok: true,
      publicId: subida.publicId,
      url: urlVistaPrevia(subida.publicId, { sinFondo: false, sinMargenes: false }),
      // Los píxeles del original viajan con la respuesta: son los que
      // permiten avisar en el paso 2 si la imagen no da para el tamaño
      // pedido (FR-039).
      anchoPx: subida.anchoPx,
      altoPx: subida.altoPx,
    };
  } catch (error) {
    // El detalle técnico se queda en el servidor (principio XI); al cliente
    // solo le llega lo que puede entender y corregir.
    console.error("[subida] fallo al subir un diseño:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "No hemos podido subir tu imagen. Inténtalo otra vez en un momento.",
      )),
    };
  }
}

/**
 * Guarda la imagen que el cliente ha retocado a mano (FR-031).
 *
 * Llega ya con lo borrado cocido en la transparencia, porque la goma
 * trabaja sobre píxeles y no sobre una transformación de Cloudinary. Va a
 * su propia carpeta para poder distinguir de un vistazo lo que subió el
 * cliente de lo que salió de la goma; el original no se toca (constitución
 * VII) y quien llama se queda con su identificador para poder volver.
 */
export async function subirRetoque(formulario: FormData): Promise<RespuestaSubida> {
  const archivo = formulario.get("archivo");

  if (!(archivo instanceof File)) {
    return { ok: false, error: await enSuIdioma("No se recibió la imagen retocada.") };
  }

  try {
    await sesionConFreno("subida");
    validarArchivo(archivo);
    const subida = await subirImagen(archivo, "retoques");

    return {
      ok: true,
      publicId: subida.publicId,
      // Se pide sin herramientas: el recorte y los márgenes ya están
      // dentro del archivo. Volver a pasarle el quitafondos a un PNG que
      // ya es transparente cuesta cuota y no arregla nada.
      url: urlVistaPrevia(subida.publicId, { sinFondo: false, sinMargenes: false }),
      anchoPx: subida.anchoPx,
      altoPx: subida.altoPx,
    };
  } catch (error) {
    console.error("[retoque] fallo al subir la imagen retocada:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "No hemos podido guardar tu retoque. Inténtalo otra vez en un momento.",
      )),
    };
  }
}

/**
 * Guarda el recorte que hizo la IA en el navegador del cliente (SDD §4).
 *
 * Va a la carpeta "recortes", que es lo que le dice a `urlPieza` que esa
 * imagen ya no tiene fondo y no hay que pedírselo a Cloudinary otra vez.
 * El original no se toca (constitución VII).
 */
export async function subirRecorte(formulario: FormData): Promise<RespuestaSubida> {
  const archivo = formulario.get("archivo");

  if (!(archivo instanceof File)) {
    return { ok: false, error: await enSuIdioma("No se recibió el recorte.") };
  }

  try {
    await sesionConFreno("subida");
    validarArchivo(archivo);
    // Lo que sobra del recorte (manchas sueltas) se quita antes de guardar.
    const limpio = await sinRestos(archivo);
    const subida = await subirImagen(limpio ?? archivo, "recortes");

    return {
      ok: true,
      publicId: subida.publicId,
      url: urlVistaPrevia(subida.publicId, { sinFondo: true, sinMargenes: false }),
      anchoPx: subida.anchoPx,
      altoPx: subida.altoPx,
    };
  } catch (error) {
    console.error("[recorte] fallo al subir el recorte del navegador:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "No hemos podido guardar el recorte. Inténtalo otra vez en un momento.",
      )),
    };
  }
}

export type OpcionesVista = { sinFondo: boolean; sinMargenes: boolean };

export type RespuestaVista = { ok: true; url: string } | { ok: false; error: string };

/**
 * Genera una versión de la imagen con las herramientas aplicadas y espera a
 * que Cloudinary la tenga lista. Cada combinación se pide una sola vez: el
 * navegador guarda la URL y no vuelve a pedirla, porque quitar el fondo
 * cuesta cuota cada vez que se genera algo nuevo.
 *
 * FR-002: solo corre cuando el cliente pulsa una herramienta.
 * FR-003: si falla, quien llama se queda con lo que ya tenía.
 */
export async function generarVista(
  publicId: string,
  opciones: OpcionesVista,
): Promise<RespuestaVista> {
  let url: string;
  try {
    await sesionConFreno("render");
    url = urlVistaPrevia(asegurarPublicId(publicId), opciones);
  } catch (error) {
    console.error("[vista] llamada rechazada:", error);
    return {
      ok: false,
      error: await enSuIdioma(
        mensajeParaCliente(error, "No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está."),
      ),
    };
  }

  try {
    // NFR-01: el 95 % debe responder en menos de 8 s; se corta a los 20.
    // Si el recorte con IA aún se está haciendo, se espera a que salga.
    // Solo interesa saber que ya está lista: el PNG lo pedirá el navegador.
    const respuesta = await pedirCuandoEsteLista(url, { plazoMs: 20_000, soloComprobar: true });

    if (!respuesta.ok) {
      throw new Error(`Cloudinary respondió ${respuesta.status}`);
    }

    return { ok: true, url };
  } catch (error) {
    console.error(`[vista] publicId=${publicId}`, opciones, error);
    return {
      ok: false,
      error: await enSuIdioma("No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está."),
    };
  }
}

export type RespuestaPedido = { ok: false; error: string };

/**
 * Guarda el pliego en el pedido y lleva al paso 2 (FR-012, FR-013).
 *
 * Del navegador llegan medidas y cantidades; el acomodo y el precio los
 * rehace el servidor (constitución, principio IV). Si todo va bien esta
 * función no devuelve nada: redirige. Solo contesta cuando hay un problema
 * que el cliente pueda entender.
 */
export async function anadirAlPedido(entrada: EntradaPliego): Promise<RespuestaPedido> {
  try {
    const sesion = await asegurarTokenDeSesion();
    await guardarPliego(sesion, entrada);
  } catch (error) {
    // `redirect` funciona lanzando: si se tragara aquí, el cliente se
    // quedaría en el editor sin saber por qué.
    if (esRedireccion(error)) throw error;

    console.error("[pedido] no se pudo guardar el pliego:", error);
    return {
      ok: false,
      error: await enSuIdioma(mensajeParaCliente(
        error,
        "No hemos podido guardar tu pliego. Inténtalo otra vez en un momento.",
      )),
    };
  }

  redirect("/pedido");
}

function esRedireccion(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}


/**
 * Le quita a un PNG los restos sueltos que deja el quitafondos (ver
 * lib/images/restos). Devuelve el archivo limpio, o null si no sobraba nada
 * (o no se pudo leer: entonces se sigue con el que había).
 */
async function sinRestos(archivo: Blob): Promise<File | null> {
  try {
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    // Las medidas se comprueban en la cabecera **antes** de decodificar: un
    // PNG de dos megas puede declarar 20.000 × 20.000 y abrirlo pide 1,6 GB,
    // más de lo que tiene el contenedor entero.
    const medidas = medidasDePng(bytes);
    if (medidas) asegurarMedidas(medidas.ancho, medidas.alto);

    const png = PNG.sync.read(Buffer.from(bytes));
    const resultado = quitarRestos(png.data, png.width, png.height);
    if (resultado.pixelesBorrados === 0) return null;
    console.info(
      `[restos] ${resultado.borrados} de ${resultado.trozos} trozos borrados, ${resultado.pixelesBorrados} px`,
    );
    return new File([new Uint8Array(PNG.sync.write(png))], "recorte.png", { type: "image/png" });
  } catch (error) {
    console.warn("[restos] no se pudo limpiar el recorte:", error);
    return null;
  }
}

export type RespuestaFondoLimpio =
  | { ok: true; url: string; nuevo: null }
  | {
      ok: true;
      url: string;
      nuevo: { publicId: string; anchoPx: number; altoPx: number };
    }
  | { ok: false; error: string };

/**
 * Quita el fondo en Cloudinary y, si deja restos sueltos, los borra.
 *
 * Si no sobra nada, es lo mismo que `generarVista`. Si sobra, la imagen
 * limpia se guarda en "recortes" (ya sin fondo, como las del navegador) y
 * quien llama pasa a usarla, guardando la original para poder volver.
 */
export async function quitarFondoLimpio(
  publicId: string,
  sinMargenes: boolean,
): Promise<RespuestaFondoLimpio> {
  let urlSinFondo: string;
  try {
    await sesionConFreno("render");
    urlSinFondo = urlVistaPrevia(asegurarPublicId(publicId), {
      sinFondo: true,
      sinMargenes: false,
    });
  } catch (error) {
    console.error("[fondo limpio] llamada rechazada:", error);
    return {
      ok: false,
      error: await enSuIdioma(
        mensajeParaCliente(error, "No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está."),
      ),
    };
  }

  try {
    const respuesta = await pedirCuandoEsteLista(urlSinFondo, { plazoMs: 20_000 });
    if (!respuesta.ok) throw new Error(`Cloudinary respondió ${respuesta.status}`);

    const limpio = await sinRestos(new Blob([await respuesta.arrayBuffer()]));
    if (!limpio) {
      if (!sinMargenes) return { ok: true, url: urlSinFondo, nuevo: null };
      const vista = await generarVista(publicId, { sinFondo: true, sinMargenes: true });
      return vista.ok ? { ok: true, url: vista.url, nuevo: null } : vista;
    }

    const subida = await subirImagen(limpio, "recortes");
    let url = urlVistaPrevia(subida.publicId, { sinFondo: true, sinMargenes: false });
    if (sinMargenes) {
      const vista = await generarVista(subida.publicId, { sinFondo: true, sinMargenes: true });
      if (vista.ok) url = vista.url;
    }
    return {
      ok: true,
      url,
      nuevo: { publicId: subida.publicId, anchoPx: subida.anchoPx, altoPx: subida.altoPx },
    };
  } catch (error) {
    console.error(`[fondo limpio] publicId=${publicId}`, error);
    return {
      ok: false,
      error: await enSuIdioma("No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está."),
    };
  }
}

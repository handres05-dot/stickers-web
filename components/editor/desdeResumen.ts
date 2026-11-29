import { claveVariante, nivelDeBorde, type DisenoEditor } from "./diseno";
import { colorDeBorde } from "@/lib/piezas/limites";
import { urlVistaPrevia } from "@/lib/images/resolution";
import type { DisenoResumen } from "@/lib/orders";

/**
 * Convierte un diseño guardado en el pedido a la forma que manejan el
 * editor y la vista de la hoja.
 *
 * Existe para que haya una sola manera de dibujar un pliego: si el paso 2
 * y el editor lo construyeran cada uno por su cuenta, un día enseñarían
 * cosas distintas del mismo pedido.
 *
 * Solo sirve en el servidor: la URL de la imagen se arma con el nombre de
 * la nube, que se lee de la configuración.
 */
export function disenoEditorDesde(diseno: DisenoResumen): DisenoEditor {
  const url = urlVistaPrevia(diseno.publicId, {
    sinFondo: diseno.sinFondo,
    sinMargenes: diseno.sinMargenes,
  });

  return {
    id: diseno.id,
    publicId: diseno.publicId,
    publicIdOriginal: diseno.publicIdOriginal,
    urlLocal: url,
    // Se guarda bajo su combinación de herramientas: si el cliente la
    // cambia y vuelve, esta no se vuelve a pedir a Cloudinary.
    variantes: { [claveVariante(diseno.sinFondo, diseno.sinMargenes)]: url },
    sinFondo: diseno.sinFondo,
    sinMargenes: diseno.sinMargenes,
    bordeMm: diseno.bordeMm,
    bordeNivel: nivelDeBorde(diseno.bordeMm, diseno.anchoMm, diseno.altoMm),
    bordeColor: colorDeBorde(diseno.bordeColor),
    // La pieza ya tiene la forma del dibujo (FR-007), así que la proporción
    // sale de las medidas con las que se guardó.
    proporcion: diseno.anchoMm / diseno.altoMm,
    anchoMm: diseno.anchoMm,
    altoMm: diseno.altoMm,
    copias: diseno.copias,
    anchoPx: diseno.anchoPx,
    altoPx: diseno.altoPx,
    enPliego: true,
    estado: "listo",
    aviso: null,
  };
}

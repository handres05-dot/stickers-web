import type { Idioma } from "./index";

/**
 * Los mensajes de error que ve el cliente, en catalán.
 *
 * Se escriben en castellano donde nacen (ErrorDeCliente y las acciones del
 * servidor) y se traducen justo antes de devolverlos. Así la lógica no
 * cambia, y un mensaje nuevo que se olvide aquí sale en castellano en vez
 * de romper nada. Una prueba comprueba que todos los que hay están aquí.
 */
const EN_CATALAN: Record<string, string> = {
  // Imágenes
  "Ese formato no vale. Sube una imagen JPG, PNG o WEBP.": "Aquest format no serveix. Puja una imatge JPG, PNG o WEBP.",
  "La imagen pesa más de 10 MB. Prueba con una más ligera.": "La imatge pesa més de 10 MB. Prova amb una de més lleugera.",
  "El archivo está vacío.": "El fitxer és buit.",
  "No se recibió ninguna imagen.": "No s'ha rebut cap imatge.",
  "No se recibió la imagen retocada.": "No s'ha rebut la imatge retocada.",
  "No se recibió el recorte.": "No s'ha rebut el retall.",
  "No hemos podido subir tu imagen. Inténtalo otra vez en un momento.":
    "No hem pogut pujar la teva imatge. Torna-ho a provar d'aquí a un moment.",
  "No hemos podido guardar tu retoque. Inténtalo otra vez en un momento.":
    "No hem pogut desar el teu retoc. Torna-ho a provar d'aquí a un moment.",
  "No hemos podido guardar el recorte. Inténtalo otra vez en un momento.":
    "No hem pogut desar el retall. Torna-ho a provar d'aquí a un moment.",
  "No hemos podido aplicar ese cambio. Puedes seguir con la imagen como está.":
    "No hem pogut aplicar aquest canvi. Pots continuar amb la imatge tal com està.",
  "No hemos podido guardar tu pliego. Inténtalo otra vez en un momento.":
    "No hem pogut desar el teu full. Torna-ho a provar d'aquí a un moment.",
  // Pedido
  "Ese acabado ya no está disponible. Elige otro para seguir.":
    "Aquest acabat ja no està disponible. Tria'n un altre per continuar.",
  "Ese pliego ya no está en tu pedido.": "Aquest full ja no és a la teva comanda.",
  "La nota es demasiado larga: caben 500 caracteres.": "La nota és massa llarga: hi caben 500 caràcters.",
  "Esa nota es demasiado larga.": "Aquesta nota és massa llarga.",
  "Tu pedido ya no está disponible en este navegador.": "La teva comanda ja no està disponible en aquest navegador.",
  "No hemos podido quitar ese pliego. Prueba otra vez.": "No hem pogut treure aquest full. Torna-ho a provar.",
  "No hemos podido guardar tu nota. Prueba otra vez.": "No hem pogut desar la teva nota. Torna-ho a provar.",
  // Envío
  "Tu pedido está vacío: añade un pliego antes de poner la dirección.":
    "La teva comanda és buida: afegeix-hi un full abans de posar l'adreça.",
  "Esa forma de envío ya no está disponible. Elige otra.": "Aquesta forma d'enviament ja no està disponible. Tria'n una altra.",
  "Tu pedido pesa demasiado para esa forma de envío. Elige otra.":
    "La teva comanda pesa massa per a aquesta forma d'enviament. Tria'n una altra.",
  "Esa forma de envío no llega a tu código postal. Elige otra o la recogida en mano.":
    "Aquesta forma d'enviament no arriba al teu codi postal. Tria'n una altra o la recollida en mà.",
  "Elige el punto donde quieres recogerlo: ese ya no está disponible.":
    "Tria el punt on el vols recollir: aquest ja no està disponible.",
  "Revisa los datos: hay algo que no hemos podido guardar.": "Revisa les dades: hi ha alguna cosa que no hem pogut desar.",
  "Esto solo funciona mientras no haya cobro configurado.": "Això només funciona mentre no hi hagi cobrament configurat.",
  "No se ha podido completar. Comprueba que la dirección está guardada.":
    "No s'ha pogut completar. Comprova que l'adreça està desada.",
  // Pago
  "Hay que aceptar las condiciones de venta para poder pagar.": "Cal acceptar les condicions de venda per poder pagar.",
  "Hay que confirmar que entiendes que un pliego hecho a medida no se puede devolver.":
    "Cal confirmar que entens que un full fet a mida no es pot retornar.",
  "Tu pedido está vacío.": "La teva comanda és buida.",
  "Falta la dirección de envío.": "Falta l'adreça d'enviament.",
  "No hemos podido abrir el pago. Inténtalo otra vez.": "No hem pogut obrir el pagament. Torna-ho a provar.",
  // Imágenes
  "Ese archivo no es una imagen JPG, PNG o WEBP.": "Aquest fitxer no és una imatge JPG, PNG o WEBP.",
  "Esa imagen tiene demasiados píxeles. Prueba con una algo más pequeña.":
    "Aquesta imatge té massa píxels. Prova amb una una mica més petita.",
  "Esa imagen no se puede leer. Prueba con otra.": "Aquesta imatge no es pot llegir. Prova amb una altra.",
  "Esa imagen ya no está disponible. Vuelve a subirla.":
    "Aquesta imatge ja no està disponible. Torna-la a pujar.",
  "Has hecho muchos cambios seguidos. Espera un momento y vuelve a probar.":
    "Has fet molts canvis seguits. Espera un moment i torna-ho a provar.",
  "Tu pedido ya no cabe en la forma de envío que elegiste. Vuelve al paso de envío y elige otra.":
    "La teva comanda ja no hi cap en la forma d'enviament que vas triar. Torna al pas d'enviament i tria'n una altra.",
  "El importe de este pedido es demasiado pequeño para cobrarlo con tarjeta. Escríbenos y lo resolvemos.":
    "L'import d'aquesta comanda és massa petit per cobrar-lo amb targeta. Escriu-nos i ho resolem.",
};

/** Un mensaje para el cliente en su idioma. */
export function errorEnIdioma(mensaje: string, idioma: Idioma): string {
  return idioma === "ca" ? (EN_CATALAN[mensaje] ?? mensaje) : mensaje;
}

/** Para la prueba que vigila que no falte ninguno. */
export const MENSAJES_TRADUCIDOS = new Set(Object.keys(EN_CATALAN));

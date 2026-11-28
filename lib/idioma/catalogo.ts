import type { Idioma } from "./index";

/**
 * Los textos del catálogo (materiales y formas de envío) se escriben en el
 * panel, en castellano. Los de la tienda tienen aquí su versión en catalán.
 * Uno nuevo que no esté en la lista sale tal y como se escribió: se ve en
 * castellano, pero no se rompe nada.
 *
 * [PENDIENTE: si algún día el dueño crea materiales a menudo, pasar esto a
 * un campo «en catalán» en el panel.]
 */
const EN_CATALAN: Record<string, string> = {
  // Materiales
  "Papel adhesivo": "Paper adhesiu",
  "Vinilo blanco mate": "Vinil blanc mat",
  "Vinilo blanco brillante": "Vinil blanc brillant",
  "Vinilo transparente": "Vinil transparent",
  "Vinilo holográfico": "Vinil hologràfic",
  "Sin reflejos, tacto suave. Se lee bien de cerca.": "Sense reflexos, tacte suau. Es llegeix bé de prop.",
  "Color vivo y superficie satinada. El acabado de siempre.": "Color viu i superfície setinada. L'acabat de sempre.",
  "Se ve lo que hay debajo. Ideal para cristal y portátiles.": "Es veu el que hi ha a sota. Ideal per a vidre i portàtils.",
  "Base iridiscente que cambia con la luz.": "Base iridescent que canvia amb la llum.",
  "Mate y económico. Para etiquetas, cajas y sobres.": "Mat i econòmic. Per a etiquetes, capses i sobres.",
  // Formas de envío
  "Tus stickers sueltos en sobre, con seguimiento. Entrega en tu dirección.":
    "Els teus adhesius solts en un sobre, amb seguiment. Entrega a la teva adreça.",
  "Tus stickers sueltos en sobre. Sin seguimiento.": "Els teus adhesius solts en un sobre. Sense seguiment.",
  "Tus stickers sueltos, más rápido y con seguimiento.": "Els teus adhesius solts, més ràpid i amb seguiment.",
  "Sin envío: lo recoges tú cuando esté listo.": "Sense enviament: el reculls tu quan estigui a punt.",
  "Recogida en mano en Barcelona": "Recollida en mà a Barcelona",
  "Correos carta ordinaria": "Correos carta ordinària",
};

/** Un texto del catálogo en el idioma pedido. */
export function delCatalogo(texto: string, idioma: Idioma): string {
  return idioma === "ca" ? (EN_CATALAN[texto] ?? texto) : texto;
}

/** Igual que `delCatalogo`; con este nombre se lee mejor donde va un material. */
export const nombreDeMaterial = delCatalogo;

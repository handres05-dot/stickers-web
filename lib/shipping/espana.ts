/**
 * Geografía postal española, en dos funciones puras.
 *
 * Sirven para dos cosas distintas y las dos importan: rellenarle la
 * provincia al cliente para que teclee menos, y saber a qué zona va el
 * paquete — porque Canarias, Ceuta y Melilla están fuera del territorio
 * aduanero y del IVA peninsular, y eso cambia el precio, el plazo y el
 * papeleo del envío.
 */

/** Provincia por los dos primeros dígitos del código postal. */
const PROVINCIAS: Record<string, string> = {
  "01": "Álava", "02": "Albacete", "03": "Alicante", "04": "Almería",
  "05": "Ávila", "06": "Badajoz", "07": "Illes Balears", "08": "Barcelona",
  "09": "Burgos", "10": "Cáceres", "11": "Cádiz", "12": "Castellón",
  "13": "Ciudad Real", "14": "Córdoba", "15": "A Coruña", "16": "Cuenca",
  "17": "Girona", "18": "Granada", "19": "Guadalajara", "20": "Gipuzkoa",
  "21": "Huelva", "22": "Huesca", "23": "Jaén", "24": "León",
  "25": "Lleida", "26": "La Rioja", "27": "Lugo", "28": "Madrid",
  "29": "Málaga", "30": "Murcia", "31": "Navarra", "32": "Ourense",
  "33": "Asturias", "34": "Palencia", "35": "Las Palmas", "36": "Pontevedra",
  "37": "Salamanca", "38": "Santa Cruz de Tenerife", "39": "Cantabria",
  "40": "Segovia", "41": "Sevilla", "42": "Soria", "43": "Tarragona",
  "44": "Teruel", "45": "Toledo", "46": "València", "47": "Valladolid",
  "48": "Bizkaia", "49": "Zamora", "50": "Zaragoza", "51": "Ceuta",
  "52": "Melilla",
};

export type ZonaDeEnvio = "peninsula" | "baleares" | "canarias" | "ceuta-melilla";

/**
 * Provincia por su número de dos dígitos.
 *
 * Sirve para el código postal y también para el código de municipio del
 * INE, que empieza igual. Y esa distinción importa: hay códigos postales
 * que cruzan la frontera provincial —el 01211 es de Álava pero cubre
 * Condado de Treviño, que es de Burgos—, así que cuando se sabe el
 * municipio, manda el municipio.
 */
export function provinciaDePrefijo(dosDigitos: string): string | null {
  return PROVINCIAS[dosDigitos] ?? null;
}

export function provinciaDeMunicipioIne(municipioId: string): string | null {
  const limpio = municipioId.trim();
  if (!/^\d{5}$/.test(limpio)) return null;
  return provinciaDePrefijo(limpio.slice(0, 2));
}

/**
 * El INE escribe los artículos al final: "Gineta, La", "Bonillo, El".
 * Es correcto para ordenar una lista alfabéticamente, pero nadie llama así
 * a su pueblo. Aquí se le da la vuelta para enseñárselo al cliente.
 */
export function nombreLegible(nombre: string): string {
  const partes = nombre.split(",");
  if (partes.length !== 2) return nombre.trim();

  const articulo = partes[1].trim();
  const resto = partes[0].trim();
  if (!articulo || !resto) return nombre.trim();

  return `${articulo} ${resto}`;
}

export function esCodigoPostalValido(codigo: string): boolean {
  return prefijo(codigo) !== null;
}

/** La provincia que corresponde a ese código postal, o null si no existe. */
export function provinciaDeCodigoPostal(codigo: string): string | null {
  const dos = prefijo(codigo);
  return dos ? PROVINCIAS[dos] : null;
}

/**
 * A qué zona va el paquete.
 *
 * No es una curiosidad geográfica: fuera de la península el transportista
 * cobra otra tarifa y tarda más, y a Canarias, Ceuta y Melilla el envío
 * sale del territorio del IVA español y necesita documentación de aduanas.
 */
export function zonaDeCodigoPostal(codigo: string): ZonaDeEnvio | null {
  const dos = prefijo(codigo);
  if (!dos) return null;

  if (dos === "07") return "baleares";
  if (dos === "35" || dos === "38") return "canarias";
  if (dos === "51" || dos === "52") return "ceuta-melilla";
  return "peninsula";
}

function prefijo(codigo: string): string | null {
  const limpio = codigo.trim();
  if (!/^\d{5}$/.test(limpio)) return null;

  const dos = limpio.slice(0, 2);
  return dos in PROVINCIAS ? dos : null;
}

/**
 * Si un método llega a esa zona. La lista va separada por comas y "*" vale
 * para todas: la recogida en mano sirve venga de donde venga el cliente.
 */
export function llegaA(zonas: string, zona: ZonaDeEnvio): boolean {
  const lista = zonas.split(",").map((z) => z.trim());
  return lista.includes("*") || lista.includes(zona);
}

import { db } from "@/lib/db";
import { provinciaDeCodigoPostal } from "./espana";

/**
 * Municipios por código postal (FR-016c).
 *
 * Solo servidor: los datos del INE son casi catorce mil filas y no tienen
 * por qué viajar al navegador. El formulario pregunta por uno cuando el
 * cliente termina de escribir su código postal.
 */

export type Municipio = {
  nombre: string;
  provincia: string;
};

export async function municipiosDeCodigoPostal(codigo: string): Promise<Municipio[]> {
  const limpio = codigo.trim();
  if (!/^\d{5}$/.test(limpio)) return [];

  const filas = await db.codigoPostal.findMany({
    where: { codigo: limpio },
    orderBy: { municipio: "asc" },
    select: { municipio: true, provincia: true },
  });

  return filas.map((fila) => ({ nombre: fila.municipio, provincia: fila.provincia }));
}

/**
 * La provincia que de verdad le toca a una dirección.
 *
 * Si la ciudad escrita es uno de los municipios de ese código postal, manda
 * ese municipio: hay códigos que cruzan la frontera provincial y sacar la
 * provincia de los dos primeros dígitos pondría la equivocada en la
 * etiqueta. Si no lo reconocemos, se cae a los dos dígitos, que acierta en
 * todos los demás casos.
 */
export async function provinciaDeDireccion(
  codigoPostal: string,
  ciudad: string,
): Promise<string> {
  const municipios = await municipiosDeCodigoPostal(codigoPostal);
  const buscada = paraComparar(ciudad);

  const encontrado = municipios.find((m) => paraComparar(m.nombre) === buscada);
  if (encontrado) return encontrado.provincia;

  return provinciaDeCodigoPostal(codigoPostal) ?? "";
}

/** Sin tildes, sin mayúsculas y sin espacios de sobra: "A Coruña" = "a coruna". */
function paraComparar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

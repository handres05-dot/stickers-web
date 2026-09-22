/**
 * Los puntos donde el cliente puede ir a recoger su pedido (FR-018a).
 *
 * Un locker es una taquilla automática en la calle —Citypaq de Correos,
 * InPost, el punto de conveniencia de un estanco— donde el transportista
 * deja el paquete y el cliente lo saca con un código cuando le viene bien.
 * Sale más barato que llevarlo a casa porque el repartidor hace una sola
 * parada para muchos paquetes, y ese ahorro es el que se le pasa al cliente.
 *
 * La lista **no** es el directorio de todos los lockers de España: son los
 * sitios a los que este taller manda de verdad, y los escribe el dueño en el
 * panel. El día que se conecte la API de un transportista, su lista de
 * puntos entrará por aquí en vez de por la tabla, y el resto no se entera.
 */

import { db } from "@/lib/db";
import type { FormaDeEntrega } from "./tarifas";

export type PuntoDeRecogida = {
  id: string;
  nombre: string;
  calle: string;
  detalle: string | null;
  codigoPostal: string;
  ciudad: string;
  provincia: string;
  /** "24 h", "L-V de 9 a 20"… Texto libre; puede no haberlo. */
  horario: string | null;
};

/**
 * Lo que venga de la base de datos puede ser cualquier cosa: la columna es
 * un texto y no un enum, para que el mismo esquema sirva en SQLite y en
 * PostgreSQL. Ante la duda, a domicilio — es lo que no rompe nada.
 */
export function formaDeEntrega(valor: string | null | undefined): FormaDeEntrega {
  return valor === "recogida" ? "recogida" : "domicilio";
}

/** La dirección del punto en una línea, para enseñarla o para la etiqueta. */
export function direccionDelPunto(punto: PuntoDeRecogida): string {
  const calle = punto.detalle ? `${punto.calle}, ${punto.detalle}` : punto.calle;
  return `${calle} · ${punto.codigoPostal} ${punto.ciudad} (${punto.provincia})`;
}

const CAMPOS = {
  id: true,
  nombre: true,
  calle: true,
  detalle: true,
  codigoPostal: true,
  ciudad: true,
  provincia: true,
  horario: true,
} as const;

/** Los puntos que el cliente puede elegir hoy, en el orden del panel. */
export async function puntosDeRecogidaActivos(): Promise<PuntoDeRecogida[]> {
  return db.puntoDeRecogida.findMany({
    where: { activo: true },
    orderBy: [{ orden: "asc" }, { ciudad: "asc" }, { nombre: "asc" }],
    select: CAMPOS,
  });
}

/**
 * Un punto concreto, y solo si sigue activo.
 *
 * Se comprueba al guardar el pedido, no solo al pintar la lista: entre que
 * el cliente abre la página y le da a guardar pueden pasar horas, y el punto
 * puede haberse dado de baja por el camino.
 */
export async function puntoDeRecogidaActivo(id: string): Promise<PuntoDeRecogida | null> {
  if (!id) return null;
  return db.puntoDeRecogida.findFirst({ where: { id, activo: true }, select: CAMPOS });
}

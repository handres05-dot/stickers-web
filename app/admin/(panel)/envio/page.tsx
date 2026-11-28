import { db } from "@/lib/db";
import { VentanaEnvio } from "./VentanaEnvio";

export const metadata = { title: "Envío — Panel" };

/**
 * La ventana de Envío (FR-018): tarifas por forma de envío y puntos de
 * recogida. Separada del panel de costes y precio de la hoja (2026-09-22):
 * son dos negocios distintos y no comparten pantalla.
 */
export default async function Envio() {
  const [envios, puntos] = await Promise.all([
    db.metodoEnvio.findMany({ orderBy: [{ orden: "asc" }, { nombre: "asc" }] }),
    // Aquí sí entran los apagados: el panel es donde se vuelven a encender.
    db.puntoDeRecogida.findMany({ orderBy: [{ orden: "asc" }, { nombre: "asc" }] }),
  ]);

  return (
    <VentanaEnvio
      envios={envios.map((envio) => ({
        id: envio.id,
        nombre: envio.nombre,
        activo: envio.activo,
        entrega: envio.entrega === "recogida" ? "recogida" : "domicilio",
        precioBaseCents: envio.precioBaseCents,
        pliegosIncluidos: envio.pliegosIncluidos,
        precioPorPliegoExtraCents: envio.precioPorPliegoExtraCents,
        precioPasadoCorteCents: envio.precioPasadoCorteCents,
        zonas: envio.zonas,
        hojasMaximas: envio.hojasMaximas,
        diasMin: envio.diasMin,
        diasMax: envio.diasMax,
      }))}
      puntos={puntos.map((punto) => ({
        id: punto.id,
        nombre: punto.nombre,
        activo: punto.activo,
        orden: punto.orden,
        calle: punto.calle,
        detalle: punto.detalle ?? "",
        codigoPostal: punto.codigoPostal,
        ciudad: punto.ciudad,
        provincia: punto.provincia,
        horario: punto.horario ?? "",
      }))}
    />
  );
}

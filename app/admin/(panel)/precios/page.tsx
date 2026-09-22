import { db } from "@/lib/db";
import { VentanaCostes } from "./VentanaCostes";

export const metadata = { title: "Costes — Panel" };

/**
 * La ventana de Costes y precio (FR-025, FR-040).
 *
 * Once partidas, cada una independiente: el dueño escribe lo que de verdad
 * cuesta cada cosa y el panel enseña, al lado de cada una, lo que representa
 * sobre una hoja llena. Lo que se cobra lo sigue calculando el servidor
 * (principio IV): de aquí solo salen costes y el multiplicador, nunca un
 * precio ya hecho.
 */
export default async function Precios() {
  const [materiales, ajustes] = await Promise.all([
    db.acabado.findMany({ orderBy: [{ orden: "asc" }, { nombre: "asc" }] }),
    db.ajustes.findUnique({ where: { id: 1 } }),
  ]);

  return (
    <VentanaCostes
      materiales={materiales.map((material) => ({
        id: material.id,
        nombre: material.nombre,
        descripcion: material.descripcion,
        muestra: material.muestra,
        activo: material.activo,
        orden: material.orden,
        materialCents: material.materialCents,
        tintaCents: material.tintaCents,
        laminadoCents: material.laminadoCents,
        multiplicadorPorMil: material.multiplicadorPorMil,
        precioMinimoHojaCents: material.precioMinimoHojaCents,
      }))}
      taller={{
        manoDeObraCents: ajustes?.manoDeObraCents ?? 100,
        corteCentsPor100Piezas: ajustes?.corteCentsPor100Piezas ?? 150,
        retirarCentsPor100Piezas: ajustes?.retirarCentsPor100Piezas ?? 42,
        embalajeCents: ajustes?.embalajeCents ?? 3,
        energiaPor100HojasCents: ajustes?.energiaPor100HojasCents ?? 45,
        amortizacionPor100HojasCents: ajustes?.amortizacionPor100HojasCents ?? 1350,
        mermaCents: ajustes?.mermaCents ?? 2,
        gastosGeneralesCents: ajustes?.gastosGeneralesCents ?? 23,
      }}
    />
  );
}

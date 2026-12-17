import { db } from "@/lib/db";
import {
  CANTIDAD_APAGADA,
  filaDeCantidad,
  leerTamanos,
  tablaDeCantidadLista,
} from "@/lib/cantidad/ajustes";
import { TRAMOS_CORTE_INICIALES } from "@/lib/pricing";
import { VentanaCostes } from "./VentanaCostes";

export const metadata = { title: "Costes — Panel" };

/**
 * La ventana de Costes y precio (FR-025, FR-040).
 *
 * Once partidas, cada una independiente: el dueño escribe lo que de verdad
 * cuesta cada cosa y el panel enseña, al lado de cada una, lo que representa
 * sobre una hoja llena. Lo que se cobra lo sigue calculando el servidor
 * (principio IV): de aquí salen costes, el precio de la hoja de cada
 * material y los tramos del suplemento de corte.
 */
export default async function Precios() {
  const [materiales, ajustes, cantidad] = await Promise.all([
    db.acabado.findMany({ orderBy: [{ orden: "asc" }, { nombre: "asc" }] }),
    db.ajustes.findUnique({ where: { id: 1 } }),
    filaDeCantidad(),
  ]);
  const hayTablaCantidad = cantidad !== null || (await tablaDeCantidadLista());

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
        precioHojaCents: material.precioHojaCents,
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
      tramos={{
        corteTramo1Desde: ajustes?.corteTramo1Desde ?? TRAMOS_CORTE_INICIALES.corteTramo1Desde,
        corteTramo1Cents: ajustes?.corteTramo1Cents ?? TRAMOS_CORTE_INICIALES.corteTramo1Cents,
        corteTramo2Desde: ajustes?.corteTramo2Desde ?? TRAMOS_CORTE_INICIALES.corteTramo2Desde,
        corteTramo2Cents: ajustes?.corteTramo2Cents ?? TRAMOS_CORTE_INICIALES.corteTramo2Cents,
        corteTramo3Desde: ajustes?.corteTramo3Desde ?? TRAMOS_CORTE_INICIALES.corteTramo3Desde,
        corteTramo3Cents: ajustes?.corteTramo3Cents ?? TRAMOS_CORTE_INICIALES.corteTramo3Cents,
      }}
      ivaPorMil={ajustes?.ivaPorMil ?? 210}
      cantidad={{
        activa: cantidad?.activa ?? false,
        tamanosMm: cantidad
          ? leerTamanos(cantidad.tamanosMm)
          : CANTIDAD_APAGADA.tamanosMm,
        minimoHojas: cantidad?.minimoHojas ?? 1,
        volumenTramo1Desde: cantidad?.volumenTramo1Desde ?? 2,
        volumenTramo1PorMil: cantidad?.volumenTramo1PorMil ?? 0,
        volumenTramo2Desde: cantidad?.volumenTramo2Desde ?? 5,
        volumenTramo2PorMil: cantidad?.volumenTramo2PorMil ?? 0,
        volumenTramo3Desde: cantidad?.volumenTramo3Desde ?? 10,
        volumenTramo3PorMil: cantidad?.volumenTramo3PorMil ?? 0,
        volumenTramo4Desde: cantidad?.volumenTramo4Desde ?? 25,
        volumenTramo4PorMil: cantidad?.volumenTramo4PorMil ?? 0,
      }}
      cantidadSinTabla={!hayTablaCantidad}
    />
  );
}

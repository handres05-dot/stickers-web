import { notFound } from "next/navigation";
import { Cantidad } from "@/components/cantidad/Cantidad";
import { StepBar } from "@/components/StepBar";
import { acabadosActivos } from "@/lib/catalog";
import { ajustesDeCantidad } from "@/lib/cantidad/ajustes";
import { db } from "@/lib/db";
import { configuracionDePrecio } from "@/lib/pricing";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";

/**
 * "Stickers por cantidad": un diseño repetido hasta llenar la hoja.
 *
 * Mientras el dueño no lo encienda en Panel › Costes, esta dirección no
 * existe: el producto se publica con el interruptor apagado y se abre
 * cuando los tramos de precio están puestos.
 */
export default async function CantidadPage() {
  const ajustesCantidad = await ajustesDeCantidad();
  if (!ajustesCantidad.activa) notFound();

  const [acabados, ajustes, idioma] = await Promise.all([
    acabadosActivos(),
    db.ajustes.findUnique({ where: { id: 1 } }),
    idiomaActual(),
  ]);

  return (
    <>
      <StepBar pasoActual={1} />
      <div className="contenedor">
        <Cantidad
          acabados={acabados.map((acabado) => ({
            id: acabado.id,
            nombre: delCatalogo(acabado.nombre, idioma),
            precio: configuracionDePrecio(acabado, ajustes, ajustesCantidad.tramos),
          }))}
          tamanosMm={ajustesCantidad.tamanosMm}
          minimoHojas={ajustesCantidad.minimoHojas}
        />
      </div>
    </>
  );
}

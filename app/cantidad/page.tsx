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
 * Funciona siempre, con los tamaños de serie y sin descuento, aunque nadie
 * haya configurado nada todavía: es uno de los dos productos de la tienda,
 * no un extra que haya que encender (Julio, 17-12-2026).
 */
export default async function CantidadPage() {
  const ajustesCantidad = await ajustesDeCantidad();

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

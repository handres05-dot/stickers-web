import { haySesionAdmin } from "@/lib/admin/acceso";
import { detalleDePedido } from "@/lib/admin/pedidos";
import { archivosDeMaterial, materialesDePedido } from "@/lib/production/pdf";
import { hacerZip, nombreLimpio, type ArchivoZip } from "@/lib/production/zip";

/**
 * Todo lo que hay que imprimir y cortar de un pedido, en un solo .zip
 * (Julio, 29-11-2026): el PDF de cada material y, por página, los dos DXF
 * de corte. Antes eran seis o siete descargas por pedido.
 *
 * Igual que el PDF y el corte, **comprueba la sesión ella misma**: es una
 * dirección que devuelve un archivo y no hereda la protección del panel.
 * Sin esto, cualquiera con el código de un pedido se bajaría el trabajo.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _peticion: Request,
  { params }: { params: Promise<{ codigo: string }> },
) {
  if (!(await haySesionAdmin())) {
    return new Response("Hay que entrar al panel para ver esto.", { status: 401 });
  }

  const { codigo } = await params;
  const detalle = await detalleDePedido(codigo);
  if (!detalle) return new Response("Ese pedido no existe.", { status: 404 });

  const materiales = materialesDePedido(detalle.resumen.pliegos);
  if (materiales.length === 0) {
    return new Response("Ese pedido no tiene nada que imprimir.", { status: 404 });
  }

  const pedido = {
    codigo: detalle.resumen.codigo,
    nombre: detalle.nombre,
    email: detalle.email,
    // La fecha del pedido es la del pago; mientras no lo esté, la de cuando
    // el cliente lo empezó.
    fechaPedido: detalle.pagadoEn ?? detalle.creadoEn,
  };

  try {
    const archivos: ArchivoZip[] = [];

    for (const material of materiales) {
      const nombreMaterial = nombreLimpio(material.nombre);
      // Una carpeta por material: lo de un material se imprime y se corta
      // junto, y así no se mezcla con el otro al descomprimir.
      const carpeta =
        materiales.length > 1 ? `${pedido.codigo}/${nombreMaterial}/` : `${pedido.codigo}/`;

      // Un solo plan para los dos archivos: calcularlo dos veces volvía a
      // descargar y a trazar todas las piezas del pedido.
      const { pdf, cortes } = await archivosDeMaterial(
        detalle.resumen,
        pedido,
        material.acabadoId,
      );
      archivos.push({
        nombre: `${carpeta}${pedido.codigo}-${nombreMaterial}.pdf`,
        contenido: new Uint8Array(pdf),
      });

      cortes.forEach((pagina, indice) => {
        const base = `${carpeta}${pedido.codigo}-${nombreMaterial}-${indice + 1}`;
        archivos.push({
          nombre: `${base}-medio-corte.dxf`,
          contenido: Buffer.from(pagina.medioCorteDxf, "utf8"),
        });
        archivos.push({
          nombre: `${base}-perforado.dxf`,
          contenido: Buffer.from(pagina.perforadoDxf, "utf8"),
        });
      });
    }

    const zip = hacerZip(archivos);

    return new Response(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${pedido.codigo}-archivos.zip"`,
        // Los diseños y los precios pueden cambiar mientras el pedido es
        // borrador: el zip se rehace en cada descarga.
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[produccion] fallo al generar el zip de ${codigo}:`, error);
    return new Response(
      "No se han podido generar los archivos. Revisa el registro del servidor.",
      { status: 500 },
    );
  }
}

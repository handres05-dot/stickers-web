import { haySesionAdmin } from "@/lib/admin/acceso";
import { detalleDePedido } from "@/lib/admin/pedidos";
import { pdfDePedido } from "@/lib/production/pdf";

/**
 * El archivo de producción de un pedido (FR-027).
 *
 * Es una dirección pública que devuelve un archivo, así que **comprueba la
 * sesión ella misma**: no pasa por la pantalla del panel y no hereda su
 * protección. Sin esto, cualquiera con el código de un pedido podría
 * descargarse el trabajo.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _peticion: Request,
  { params }: { params: Promise<{ codigo: string }> },
) {
  if (!(await haySesionAdmin())) {
    return new Response("Hay que entrar al panel para descargar esto.", { status: 401 });
  }

  const { codigo } = await params;
  const detalle = await detalleDePedido(codigo);
  if (!detalle) return new Response("Ese pedido no existe.", { status: 404 });

  try {
    const pdf = await pdfDePedido(detalle.resumen);

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        // "inline": se abre en el navegador en vez de bajar a la carpeta de
        // descargas. Se mira antes de gastar papel, y desde ahí se imprime
        // o se guarda, que es como se trabaja con un archivo así.
        "Content-Disposition": `inline; filename="${detalle.resumen.codigo}.pdf"`,
        // Los precios y los diseños pueden cambiar mientras el pedido es
        // borrador: este archivo se rehace en cada descarga.
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[produccion] fallo al generar el PDF de ${codigo}:`, error);
    return new Response(
      "No se ha podido generar el archivo. Revisa el registro del servidor.",
      { status: 500 },
    );
  }
}

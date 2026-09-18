import { haySesionAdmin } from "@/lib/admin/acceso";
import { detalleDePedido } from "@/lib/admin/pedidos";
import { materialesDePedido, pdfDeMaterial } from "@/lib/production/pdf";

/**
 * El archivo de producción de un material del pedido (FR-027).
 *
 * Es una dirección pública que devuelve un archivo, así que **comprueba la
 * sesión ella misma**: no pasa por la pantalla del panel y no hereda su
 * protección. Sin esto, cualquiera con el código de un pedido podría
 * descargarse el trabajo.
 */
export const dynamic = "force-dynamic";

export async function GET(
  peticion: Request,
  { params }: { params: Promise<{ codigo: string }> },
) {
  if (!(await haySesionAdmin())) {
    return new Response("Hay que entrar al panel para ver esto.", { status: 401 });
  }

  const { codigo } = await params;
  const detalle = await detalleDePedido(codigo);
  if (!detalle) return new Response("Ese pedido no existe.", { status: 404 });

  const acabadoId = new URL(peticion.url).searchParams.get("acabado") ?? undefined;
  const materiales = materialesDePedido(detalle.resumen.pliegos);
  const material = acabadoId
    ? materiales.find((m) => m.acabadoId === acabadoId)
    : materiales[0];

  if (!material) {
    return new Response("Ese pedido no lleva ese material.", { status: 404 });
  }

  try {
    const pdf = await pdfDeMaterial(
      detalle.resumen,
      {
        codigo: detalle.resumen.codigo,
        nombre: detalle.nombre,
        email: detalle.email,
        // La fecha del pedido es la del pago; mientras no lo esté, la de
        // cuando el cliente lo empezó.
        fechaPedido: detalle.pagadoEn ?? detalle.creadoEn,
      },
      material.acabadoId,
    );

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        // "inline": se abre en el navegador en vez de bajar a la carpeta de
        // descargas. Se mira antes de gastar papel, y desde ahí se imprime
        // o se guarda, que es como se trabaja con un archivo así.
        "Content-Disposition": `inline; filename="${nombreDeArchivo(detalle.resumen.codigo, material.nombre)}"`,
        // Los precios y los diseños pueden cambiar mientras el pedido es
        // borrador: este archivo se rehace en cada visita.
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

/** "EV8F-DKX9-Brillante.pdf": se reconoce en la carpeta de descargas. */
function nombreDeArchivo(codigo: string, material: string): string {
  const limpio = material
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-");

  return `${codigo}-${limpio}.pdf`;
}

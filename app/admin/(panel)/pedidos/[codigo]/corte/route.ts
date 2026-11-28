import { haySesionAdmin } from "@/lib/admin/acceso";
import { detalleDePedido } from "@/lib/admin/pedidos";
import { cortesDeMaterial, materialesDePedido } from "@/lib/production/pdf";

/**
 * El archivo de corte de una página del pedido (SDD §5), a tamaño real y
 * sin marcas (las pone Silhouette Studio).
 *
 * `?corte=medio` o `?corte=perforado`: un DXF con ese corte solo. Es lo que
 * abre Silhouette Studio Standard, la edición que hay en el taller.
 * `?corte=svg`: los dos cortes juntos en SVG, por si algún día se usa
 * Studio Designer, que sí abre SVG.
 *
 * Igual que el PDF, **comprueba la sesión ella misma**: es una dirección
 * que devuelve un archivo y no hereda la protección del panel.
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

  const busqueda = new URL(peticion.url).searchParams;
  const acabadoId = busqueda.get("acabado") ?? undefined;
  const pagina = Number(busqueda.get("pagina") ?? "1");
  const corte = busqueda.get("corte") ?? "medio";
  if (corte !== "medio" && corte !== "perforado" && corte !== "svg") {
    return new Response("Ese tipo de corte no existe.", { status: 404 });
  }

  const materiales = materialesDePedido(detalle.resumen.pliegos);
  const material = acabadoId
    ? materiales.find((m) => m.acabadoId === acabadoId)
    : materiales[0];

  if (!material) {
    return new Response("Ese pedido no lleva ese material.", { status: 404 });
  }
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > material.paginas) {
    return new Response("Esa página no existe en este archivo.", { status: 404 });
  }

  try {
    const cortes = await cortesDeMaterial(
      detalle.resumen,
      {
        codigo: detalle.resumen.codigo,
        nombre: detalle.nombre,
        email: detalle.email,
        fechaPedido: detalle.pagadoEn ?? detalle.creadoEn,
      },
      material.acabadoId,
    );

    const archivos = cortes[pagina - 1];
    const cuerpo =
      corte === "svg" ? archivos.svg : corte === "medio" ? archivos.medioCorteDxf : archivos.perforadoDxf;

    return new Response(cuerpo, {
      headers: {
        "Content-Type": corte === "svg" ? "image/svg+xml; charset=utf-8" : "application/dxf",
        // "attachment": se guarda para abrirlo en Silhouette Studio.
        "Content-Disposition": `attachment; filename="${nombreDeArchivo(detalle.resumen.codigo, material.nombre, pagina, corte)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[produccion] fallo al generar el corte de ${codigo}:`, error);
    return new Response(
      "No se ha podido generar el archivo de corte. Revisa el registro del servidor.",
      { status: 500 },
    );
  }
}

/**
 * "EV8F-DKX9-Brillante-1-medio-corte.dxf": va al lado de su PDF en la
 * carpeta, y la página y el corte se leen en el nombre.
 */
function nombreDeArchivo(codigo: string, material: string, pagina: number, corte: string): string {
  const limpio = material
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-");

  if (corte === "svg") return `${codigo}-${limpio}-${pagina}-corte.svg`;
  return `${codigo}-${limpio}-${pagina}-${corte === "medio" ? "medio-corte" : "perforado"}.dxf`;
}

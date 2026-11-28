import { haySesionAdmin } from "@/lib/admin/acceso";
import { csvDeVentas, rangoDelMes, ventasDelPeriodo } from "@/lib/admin/ventas";
import { db } from "@/lib/db";

/**
 * Descarga las ventas de un mes en CSV: `?mes=2026-11`. Comprueba la sesión
 * ella misma, como el PDF: devuelve un archivo y no hereda la protección
 * del panel.
 */
export const dynamic = "force-dynamic";

export async function GET(peticion: Request) {
  if (!(await haySesionAdmin())) return new Response("Hay que entrar al panel para ver esto.", { status: 401 });

  const mes = new URL(peticion.url).searchParams.get("mes") ?? "";
  const rango = rangoDelMes(mes);
  if (!rango) return new Response("Mes no válido. Usa el formato 2026-11.", { status: 400 });

  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  const csv = csvDeVentas(await ventasDelPeriodo(rango.desde, rango.hasta), ajustes?.ivaPorMil ?? 210);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ventas-visual-${mes}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

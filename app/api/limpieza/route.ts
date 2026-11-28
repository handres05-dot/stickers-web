import { timingSafeEqual } from "node:crypto";
import { limpiar } from "@/lib/limpieza";

/**
 * Limpieza programada (lib/limpieza): carritos abandonados e imágenes
 * huérfanas de más de 30 días.
 *
 * La llama un programador de tareas (Cloud Scheduler) una vez al día, con
 * la cabecera «Authorization: Bearer <LIMPIEZA_SECRETO>». Sin esa variable
 * la ruta no existe: nada se borra solo hasta que se active a propósito.
 */
export const dynamic = "force-dynamic";

export async function POST(peticion: Request) {
  const secreto = process.env.LIMPIEZA_SECRETO?.trim();
  if (!secreto) return new Response("No encontrado", { status: 404 });

  const recibido = (peticion.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(recibido);
  const b = Buffer.from(secreto);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response("No autorizado", { status: 401 });
  }

  try {
    const resultado = await limpiar();
    console.info("[limpieza]", resultado);
    return Response.json(resultado);
  } catch (error) {
    console.error("[limpieza] ha fallado:", error);
    return Response.json({ error: "La limpieza ha fallado. Mira el registro." }, { status: 500 });
  }
}

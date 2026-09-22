import { redirect } from "next/navigation";
import { acabadoPorId } from "@/lib/catalog";
import { db } from "@/lib/db";
import { configuracionDePrecio } from "@/lib/pricing";
import { StepBar } from "@/components/StepBar";
import { Editor } from "@/components/editor/Editor";
import { disenoEditorDesde } from "@/components/editor/desdeResumen";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import styles from "./page.module.css";

// FR-005: no se entra al editor sin haber elegido acabado.
export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ acabado?: string; pliego?: string }>;
}) {
  const { acabado: acabadoId, pliego: pliegoId } = await searchParams;
  if (!acabadoId) redirect("/acabados");

  const acabado = await acabadoPorId(acabadoId);
  if (!acabado) redirect("/acabados");

  // Los costes de cortar y manipular son del taller, no del material.
  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });

  // FR-013: se vuelve a abrir un pliego que ya estaba en el pedido, con sus
  // diseños y sus medidas tal y como se guardaron. Si el pliego no es de
  // esta sesión, sencillamente no aparece: se empieza uno nuevo.
  const pliego = pliegoId ? await pliegoDeLaSesion(pliegoId) : null;

  return (
    <>
      <StepBar pasoActual={1} />
      <div className={`contenedor ${styles.pagina}`}>
        <Editor
          acabado={{
            id: acabado.id,
            nombre: acabado.nombre,
            precio: configuracionDePrecio(acabado, ajustes),
          }}
          pliego={pliego}
        />
      </div>
    </>
  );
}

async function pliegoDeLaSesion(pliegoId: string) {
  const sesion = await leerTokenDeSesion();
  if (!sesion) return null;

  const pedido = await resumenDePedido(sesion);
  const pliego = pedido?.pliegos.find((p) => p.id === pliegoId);
  if (!pliego) return null;

  return {
    id: pliego.id,
    copiasCompletas: pliego.copiasCompletas,
    disenos: pliego.disenos.map(disenoEditorDesde),
  };
}

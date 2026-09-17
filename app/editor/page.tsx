import { redirect } from "next/navigation";
import { acabadoPorId } from "@/lib/catalog";
import { StepBar } from "@/components/StepBar";
import { Editor } from "@/components/editor/Editor";
import styles from "./page.module.css";

// FR-005: no se entra al editor sin haber elegido acabado.
export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ acabado?: string }>;
}) {
  const { acabado: acabadoId } = await searchParams;
  if (!acabadoId) redirect("/acabados");

  const acabado = await acabadoPorId(acabadoId);
  if (!acabado) redirect("/acabados");

  return (
    <>
      <StepBar pasoActual={1} />
      <div className={`contenedor ${styles.pagina}`}>
        <Editor
          acabado={{
            id: acabado.id,
            nombre: acabado.nombre,
            tramos: acabado.tramos.map((t) => ({
              desdeStickers: t.desdeStickers,
              precioPorCopiaCents: t.precioPorCopiaCents,
            })),
          }}
        />
      </div>
    </>
  );
}

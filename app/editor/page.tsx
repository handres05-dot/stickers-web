import { ConfigQuitafondos } from "@/components/editor/ConfigQuitafondos";
import { acabadosActivos } from "@/lib/catalog";
import { db } from "@/lib/db";
import { escaleraDeVolumen } from "@/lib/cantidad/ajustes";
import { configuracionDePrecio } from "@/lib/pricing";
import { StepBar } from "@/components/StepBar";
import { Editor } from "@/components/editor/Editor";
import { disenoEditorDesde } from "@/components/editor/desdeResumen";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import styles from "./page.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";

// SDD §4: el cliente empieza por su imagen y elige el material después,
// dentro del propio editor. El material puede venir ya elegido en la
// dirección (desde la home o al editar un pliego del pedido).
export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ acabado?: string; pliego?: string }>;
}) {
  const { acabado: acabadoId, pliego: pliegoId } = await searchParams;
  const acabados = await acabadosActivos();
  const idioma = await idiomaActual();

  // Los costes de cortar y manipular son del taller, no del material.
  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  // El descuento por hojas vale igual aquí: lo que se cobra no depende de
  // por qué puerta entró el cliente (17-12-2026).
  const volumen = await escaleraDeVolumen();

  // FR-013: se vuelve a abrir un pliego que ya estaba en el pedido, con sus
  // diseños y sus medidas tal y como se guardaron. Si el pliego no es de
  // esta sesión, sencillamente no aparece: se empieza uno nuevo.
  const pliego = pliegoId ? await pliegoDeLaSesion(pliegoId) : null;

  return (
    <>
      <StepBar pasoActual={1} />
      {/* Marco ancho: el editor usa toda la pantalla en ordenador. */}
      <div className={`contenedor ${styles.pagina}`} data-marco="ancho">
        <ConfigQuitafondos
          urlModelo={process.env.URL_MODELO_FONDO ?? process.env.NEXT_PUBLIC_URL_MODELO_FONDO ?? ""}
          urlMotor={process.env.URL_MOTOR_FONDO ?? process.env.NEXT_PUBLIC_URL_MOTOR_FONDO ?? ""}
        />
        <Editor
          acabados={acabados.map((acabado) => ({
            id: acabado.id,
            nombre: delCatalogo(acabado.nombre, idioma),
            precio: configuracionDePrecio(acabado, ajustes, volumen),
          }))}
          acabadoInicialId={
            acabados.find((a) => a.id === (acabadoId ?? pliego?.acabadoId))?.id ?? null
          }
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
    acabadoId: pliego.acabado.id,
    copiasCompletas: pliego.copiasCompletas,
    disenos: pliego.disenos.map(disenoEditorDesde),
  };
}

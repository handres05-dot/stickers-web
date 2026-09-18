import Link from "next/link";
import styles from "./page.module.css";
import { acabadosActivos } from "@/lib/catalog";
import { formatearEuros } from "@/lib/money";
import { precioPorCopiaSegunTramos } from "@/lib/pricing";
import { StepBar } from "@/components/StepBar";

/** Mismo motivo que en la home: los precios vienen del panel (ver app/page.tsx). */
export const dynamic = "force-dynamic";

// FR-005: el cliente elige acabado antes de empezar a armar el pliego.
const DESCRIPCIONES: Record<string, string> = {
  Brillante: "Color vivo y superficie satinada. El acabado de siempre.",
  Mate: "Sin reflejos, tacto suave. Se lee bien de cerca.",
  Holograma: "Base iridiscente que cambia con la luz.",
};

export default async function Acabados() {
  const acabados = await acabadosActivos();

  return (
    <>
      <StepBar pasoActual={1} />

      <div className={`contenedor ${styles.pagina}`}>
        <h1 className={styles.titulo}>Elige el acabado</h1>
        <p className={styles.entradilla}>
          Todas las piezas de un mismo pliego comparten acabado. Si quieres
          varios acabados, después podrás añadir más pliegos al pedido.
        </p>

        <ul className={styles.lista}>
          {acabados.map((acabado) => (
            <li key={acabado.id}>
              <Link href={`/editor?acabado=${acabado.id}`} className={styles.tarjeta}>
                <span className={styles.muestra} data-acabado={acabado.nombre} aria-hidden="true" />
                <span className={styles.nombre}>{acabado.nombre}</span>
                <span className={styles.descripcion}>
                  {DESCRIPCIONES[acabado.nombre] ?? ""}
                </span>
                <span className={`dato ${styles.precio}`}>
                  {formatearEuros(precioPorCopiaSegunTramos(acabado.tramos, 1))}
                  <small> / copia</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

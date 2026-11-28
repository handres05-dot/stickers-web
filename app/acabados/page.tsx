import Link from "next/link";
import styles from "./page.module.css";
import { acabadosActivos } from "@/lib/catalog";
import { formatearEuros } from "@/lib/money";
import { StepBar } from "@/components/StepBar";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";

/** Mismo motivo que en la home: los precios vienen del panel (ver app/page.tsx). */
export const dynamic = "force-dynamic";

// FR-005: el cliente elige acabado antes de empezar a armar el pliego.
//
// La descripción y la muestra salen de la base de datos, no de aquí: FR-025
// dice que el administrador crea materiales sin tocar código, y con el texto
// fijo en esta página uno nuevo salía con la tarjeta vacía.

export default async function Acabados() {
  const acabados = await acabadosActivos();
  const idioma = await idiomaActual();
  const ca = idioma === "ca";

  return (
    <>
      <StepBar pasoActual={1} />

      <div className={`contenedor ${styles.pagina}`}>
        <h1 className={styles.titulo}>{ca ? "Tria l'acabat" : "Elige el acabado"}</h1>
        <p className={styles.entradilla}>
          {ca
            ? "Totes les peces d'un mateix full comparteixen acabat. Si en vols de diversos acabats, després podràs afegir més fulls a la comanda."
            : "Todas las piezas de un mismo pliego comparten acabado. Si quieres varios acabados, después podrás añadir más pliegos al pedido."}
        </p>

        <ul className={styles.lista}>
          {acabados.map((acabado) => (
            <li key={acabado.id}>
              <Link href={`/editor?acabado=${acabado.id}`} className={styles.tarjeta}>
                <span className={styles.muestra} data-muestra={acabado.muestra} aria-hidden="true" />
                <span className={styles.nombre}>{delCatalogo(acabado.nombre, idioma)}</span>
                <span className={styles.descripcion}>{delCatalogo(acabado.descripcion, idioma)}</span>
                <span className={`dato ${styles.precio}`}>
                  {formatearEuros(acabado.precioHojaCents)}
                  <small> / {ca ? "full" : "hoja"}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

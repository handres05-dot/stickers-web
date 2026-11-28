import Link from "next/link";
import { NOMBRE_ESTADO, pedidosEnPapelera } from "@/lib/admin/pedidos";
import { AccionPapelera } from "@/components/admin/AccionPapelera";
import { BotonLimpiar } from "@/components/admin/BotonLimpiar";
import { haceCuanto } from "@/lib/fechas";
import styles from "./page.module.css";

export const metadata = { title: "Papelera — Panel" };

/**
 * La papelera (FR-046).
 *
 * Nada de lo que hay aquí se ha perdido: está fuera de la vista y vuelve
 * entero. Lo que sí se puede destruir de verdad —carritos que nunca se
 * pagaron— lleva su botón; lo que llegó a cobrarse, no, y se dice por qué
 * en vez de enseñar un botón que no funciona.
 */
export default async function PapeleraPage() {
  const pedidos = await pedidosEnPapelera();

  return (
    <>
      <h1 className={styles.titulo}>Papelera</h1>
      <p className={styles.entradilla}>
        Estos pedidos no aparecen en la cola ni en la lista, pero siguen aquí enteros. Nada se
        borra solo, salvo que actives la limpieza diaria (ver DESPLIEGUE.md): se queda hasta que
        tú decidas.
      </p>

      <div className={`tarjeta ${styles.vacio}`}>
        <BotonLimpiar />
      </div>

      {pedidos.length === 0 ? (
        <p className={`tarjeta ${styles.vacio}`}>
          La papelera está vacía.
        </p>
      ) : (
        <ul className={styles.lista}>
          {pedidos.map((pedido) => (
            <li key={pedido.codigo} className={`tarjeta ${styles.fila}`}>
              <div className={styles.datos}>
                <Link
                  href={`/admin/pedidos/${pedido.codigo}`}
                  className={`dato ${styles.codigo}`}
                >
                  {pedido.codigo}
                </Link>
                <span className={styles.estado}>{NOMBRE_ESTADO[pedido.estado]}</span>
                <p className={styles.meta}>
                  {pedido.email ?? "invitado"} · <span className="dato">{pedido.pliegos}</span>{" "}
                  {pedido.pliegos === 1 ? "pliego" : "pliegos"} · a la papelera{" "}
                  {haceCuanto(pedido.borradoEn)}
                </p>
              </div>

              <div className={styles.acciones}>
                <AccionPapelera codigo={pedido.codigo} accion="sacar" />

                {pedido.esRegistroContable ? (
                  <p className={styles.protegido}>
                    Llegó a cobrarse, así que se queda: una factura hay que poder enseñarla
                    años después.
                  </p>
                ) : (
                  <AccionPapelera codigo={pedido.codigo} accion="destruir" />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

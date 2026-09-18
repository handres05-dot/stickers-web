import Link from "next/link";
import { listaDeClientes } from "@/lib/admin/pedidos";
import { formatearEuros } from "@/lib/money";
import { haceCuanto } from "@/lib/fechas";
import styles from "./page.module.css";

export const metadata = { title: "Clientes — Panel" };

/**
 * Clientes (FR-041).
 *
 * En esta tienda se compra como invitado, así que no hay cuentas: la
 * identidad de un cliente es su correo. Dos pedidos con el mismo correo son
 * la misma persona, y eso es todo lo que hace falta para reconocer a quien
 * repite.
 */
export default async function ClientesPage() {
  const clientes = await listaDeClientes();

  return (
    <>
      <h1 className={styles.titulo}>Clientes</h1>
      <p className={styles.entradilla}>
        Ordenados por lo que han gastado. Quien repite aparece una sola vez, aunque nunca se
        haya registrado: los reconocemos por el correo del pedido.
      </p>

      {clientes.length === 0 ? (
        <p className={`tarjeta ${styles.vacio}`}>
          Todavía no hay clientes. Aparecerán aquí en cuanto alguien pague su primer pedido —
          los carritos a medias no cuentan.
        </p>
      ) : (
        <ul className={styles.lista}>
          {clientes.map((cliente) => (
            <li key={cliente.email}>
              <Link
                href={`/admin/pedidos?q=${encodeURIComponent(cliente.email)}`}
                className={`tarjeta ${styles.fila}`}
              >
                <span className={styles.correo}>{cliente.email}</span>

                <span className={styles.pedidos}>
                  <span className="dato">{cliente.pedidos}</span>{" "}
                  {cliente.pedidos === 1 ? "pedido" : "pedidos"}
                  {cliente.pedidos > 1 && <span className={styles.repite}>repite</span>}
                </span>

                <span className={styles.ultimo}>{haceCuanto(cliente.ultimoEn)}</span>

                <span className={`dato ${styles.gastado}`}>
                  {formatearEuros(cliente.gastadoCents)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

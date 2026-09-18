import Link from "next/link";
import { ESTADOS, listaDePedidos, NOMBRE_ESTADO, esEstado } from "@/lib/admin/pedidos";
import { fechaCorta, haceCuanto } from "@/lib/fechas";
import styles from "./page.module.css";

export const metadata = { title: "Pedidos — Panel" };

/**
 * Todos los pedidos (FR-026).
 *
 * Es la pantalla de "buscar algo concreto", no la de trabajar: aquí se
 * viene con un código en la mano o a repasar lo de un estado. Por eso cada
 * pedido es una línea corta y entera de leer, y no una ficha grande.
 */
export default async function PedidosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; q?: string }>;
}) {
  const { estado, q } = await searchParams;
  const filtro = estado && esEstado(estado) ? estado : undefined;
  const busqueda = q?.trim() ?? "";

  const pedidos = await listaDePedidos({ estado: filtro, busqueda });

  return (
    <>
      <h1 className={styles.titulo}>Pedidos</h1>

      {busqueda && (
        <p className={styles.busqueda}>
          Buscando <strong>«{busqueda}»</strong>
          <Link
            href={filtro ? `/admin/pedidos?estado=${filtro}` : "/admin/pedidos"}
            className={styles.quitar}
          >
            quitar la búsqueda
          </Link>
        </p>
      )}

      <nav className={styles.estados} aria-label="Filtrar por estado">
        <Link
          href={busqueda ? `/admin/pedidos?q=${encodeURIComponent(busqueda)}` : "/admin/pedidos"}
          className={`${styles.pastilla} ${!filtro ? styles.pastillaActiva : ""}`}
        >
          Todos
        </Link>
        {ESTADOS.map((valor) => (
          <Link
            key={valor}
            href={`/admin/pedidos?estado=${valor}${busqueda ? `&q=${encodeURIComponent(busqueda)}` : ""}`}
            className={`${styles.pastilla} ${filtro === valor ? styles.pastillaActiva : ""}`}
          >
            {NOMBRE_ESTADO[valor]}
          </Link>
        ))}
      </nav>

      {pedidos.length === 0 ? (
        <p className={`tarjeta ${styles.vacio}`}>
          {busqueda
            ? `Ningún pedido coincide con «${busqueda}». Prueba con el código completo, o con parte del correo del cliente.`
            : "Todavía no hay pedidos aquí."}
        </p>
      ) : (
        <ul className={styles.lista}>
          {pedidos.map((pedido) => (
            <li key={pedido.codigo}>
              {/* La línea entera es el enlace: obligar a apuntar al código
                  es una puntería que no hace falta pedir. */}
              <Link href={`/admin/pedidos/${pedido.codigo}`} className={`tarjeta ${styles.fila}`}>
                <span className={`dato ${styles.codigo}`}>{pedido.codigo}</span>

                <span className={`${styles.estado} ${styles[pedido.estado]}`}>
                  {NOMBRE_ESTADO[pedido.estado]}
                </span>

                <span className={styles.cliente}>{pedido.email ?? "invitado"}</span>

                <span className={styles.pliegos}>
                  <span className="dato">{pedido.pliegos}</span>{" "}
                  {pedido.pliegos === 1 ? "pliego" : "pliegos"}
                </span>

                <span className={styles.fecha}>
                  {pedido.pagadoEn
                    ? haceCuanto(pedido.pagadoEn)
                    : fechaCorta(pedido.creadoEn)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

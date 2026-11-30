import Link from "next/link";
import {
  ESTADOS,
  listaDePedidos,
  NOMBRE_ESTADO,
  esEstado,
  ocultarSinPagar,
} from "@/lib/admin/pedidos";
import { fechaCorta, haceCuanto } from "@/lib/fechas";
import { formatearEuros } from "@/lib/money";
import styles from "./page.module.css";

export const metadata = { title: "Pedidos — Panel" };

/**
 * Todos los pedidos (FR-026).
 *
 * Es la pantalla de "buscar algo concreto", no la de trabajar: aquí se
 * viene con un código en la mano o a repasar lo de un estado. Por eso cada
 * pedido es una línea corta y entera de leer, y no una ficha grande.
 *
 * Las líneas van juntas, sin aire entre ellas (Julio, 29-11-2026): así
 * caben muchos pedidos de una vez y se comparan de un barrido, que es para
 * lo que se abre esta lista.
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

  // Mientras la tienda cobra de verdad, los carritos a medias no se cuelan
  // en la lista: están en su pestaña y el buscador los sigue encontrando.
  // Por eso la primera pastilla no puede decir "Todos" aquí: diría algo que
  // no es.
  const escondiendo = ocultarSinPagar();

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
          {escondiendo ? "Pagados" : "Todos"}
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

      {escondiendo && !filtro && !busqueda && (
        <p className={styles.nota}>
          Los carritos que nadie ha pagado no salen aquí. Están en{" "}
          <Link href="/admin/pedidos?estado=borrador">«{NOMBRE_ESTADO.borrador}»</Link>, y
          buscar su código los encuentra igual.
        </p>
      )}

      {pedidos.length === 0 ? (
        <p className={`tarjeta ${styles.vacio}`}>
          {busqueda
            ? `Ningún pedido coincide con «${busqueda}». Prueba con el código completo, o con parte del correo del cliente.`
            : "Todavía no hay pedidos aquí."}
        </p>
      ) : (
        <ul className={`tarjeta ${styles.lista}`}>
          {pedidos.map((pedido) => (
            <li key={pedido.codigo}>
              {/* La línea entera es el enlace: obligar a apuntar al código
                  es una puntería que no hace falta pedir. */}
              <Link href={`/admin/pedidos/${pedido.codigo}`} className={styles.fila}>
                <span className={`dato ${styles.codigo}`}>{pedido.codigo}</span>

                <span className={`${styles.estado} ${styles[pedido.estado]}`}>
                  {NOMBRE_ESTADO[pedido.estado]}
                </span>

                <span className={styles.cliente}>{pedido.email ?? "invitado"}</span>

                <span className={styles.pliegos}>
                  <span className="dato">{pedido.pliegos}</span>{" "}
                  {pedido.pliegos === 1 ? "pliego" : "pliegos"}
                </span>

                <span className={`dato ${styles.total}`}>
                  {pedido.cobradoCents === null ? "—" : formatearEuros(pedido.cobradoCents)}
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

import Link from "next/link";
import { ESTADOS, listaDePedidos, NOMBRE_ESTADO, esEstado } from "@/lib/admin/pedidos";
import styles from "./page.module.css";

export const metadata = { title: "Pedidos — Panel" };

/** FR-026: la lista de pedidos, con filtro por estado y búsqueda. */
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

      {/* Formulario normal, sin JavaScript: el filtro viaja en la
          dirección, así que se puede guardar en favoritos o mandar por
          mensaje. */}
      <form className={styles.filtros} action="/admin/pedidos">
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          placeholder="Código o correo"
          aria-label="Buscar por código de pedido o correo"
          className={styles.buscador}
        />
        {filtro && <input type="hidden" name="estado" value={filtro} />}
        <button type="submit" className={styles.buscarBoton}>
          Buscar
        </button>
      </form>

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
        <p className={styles.vacio}>
          {busqueda
            ? `Ningún pedido coincide con «${busqueda}».`
            : "Todavía no hay pedidos de este tipo."}
        </p>
      ) : (
        <ul className={styles.lista}>
          {pedidos.map((pedido) => (
            <li key={pedido.codigo} className={`tarjeta ${styles.fila}`}>
              <Link href={`/admin/pedidos/${pedido.codigo}`} className={styles.codigo}>
                <span className="dato">{pedido.codigo}</span>
              </Link>

              <span className={styles.estado}>
                {esEstado(pedido.estado) ? NOMBRE_ESTADO[pedido.estado] : pedido.estado}
              </span>

              <span className={styles.dato}>
                <span className="dato">{pedido.pliegos}</span>{" "}
                {pedido.pliegos === 1 ? "pliego" : "pliegos"}
              </span>

              <span className={styles.dato}>{pedido.email ?? "invitado"}</span>

              <span className={styles.fecha}>{fechaLarga(pedido.creadoEn)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function fechaLarga(valor: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(valor);
}

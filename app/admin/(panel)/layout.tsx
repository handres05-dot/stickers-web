import Link from "next/link";
import { redirect } from "next/navigation";
import { haySesionAdmin } from "@/lib/admin/acceso";
import { salir } from "../acciones";
import styles from "./layout.module.css";

export const metadata = { title: "Panel — PliegoStickers" };

/**
 * Nada del panel se guarda en caché ni se prepara de antemano: la sesión se
 * comprueba en cada visita. Una versión guardada de estas páginas podría
 * acabar sirviéndose a quien no ha entrado.
 */
export const dynamic = "force-dynamic";

/**
 * Todo lo que cuelga de aquí exige sesión de administrador. La pantalla de
 * entrada vive fuera de este grupo, por eso puede verse sin sesión.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await haySesionAdmin())) redirect("/admin/entrar");

  return (
    <div className={`contenedor ${styles.panel}`}>
      <div className={styles.barra}>
        <nav className={styles.nav} aria-label="Panel de administración">
          <Link href="/admin" className={styles.enlace}>
            Hoy
          </Link>
          <Link href="/admin/pedidos" className={styles.enlace}>
            Pedidos
          </Link>
          <Link href="/admin/clientes" className={styles.enlace}>
            Clientes
          </Link>
          <Link href="/admin/papelera" className={styles.enlace}>
            Papelera
          </Link>
        </nav>

        {/* El buscador va en todas las pantallas: la interrupción más
            frecuente del día es un cliente que llama con su código, y no
            debería obligar a navegar a ningún sitio antes de buscarlo. */}
        <form className={styles.buscador} action="/admin/pedidos">
          <label htmlFor="buscar-pedido" className={styles.etiquetaOculta}>
            Buscar un pedido por código o correo
          </label>
          <input
            id="buscar-pedido"
            type="search"
            name="q"
            placeholder="Buscar código o correo…"
            className={styles.entrada}
          />
        </form>

        <form action={salir}>
          <button type="submit" className={styles.salir}>
            Salir
          </button>
        </form>
      </div>

      {children}
    </div>
  );
}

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
        </nav>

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

import Link from "next/link";
import { redirect } from "next/navigation";
import { haySesionAdmin, panelSinClave } from "@/lib/admin/acceso";
import { salir } from "../acciones";
import styles from "./layout.module.css";

export const metadata = { title: "Panel — Visual" };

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
    <div className={`panel-liso contenedor ${styles.panel}`}>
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
          <Link href="/admin/precios" className={styles.enlace}>
            Costes
          </Link>
          <Link href="/admin/envio" className={styles.enlace}>
            Envío
          </Link>
          <Link href="/admin/ventas" className={styles.enlace}>
            Ventas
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

        {/* Sin contraseña no hay de dónde salir: el botón borraría la
            sesión y volverías a entrar en el mismo clic. En su lugar, un
            recordatorio de que esto está abierto, que es justo lo que
            conviene no olvidar. */}
        {panelSinClave() ? (
          <p className={styles.abierto} title="Volverá a pedir contraseña al abrir la tienda">
            Sin contraseña
          </p>
        ) : (
          <form action={salir}>
            <button type="submit" className={styles.salir}>
              Salir
            </button>
          </form>
        )}
      </div>

      {children}
    </div>
  );
}

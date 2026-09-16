import Link from "next/link";
import styles from "./StepBar.module.css";

// identidad-visual.md: cuatro tramos siempre visibles durante la compra.
// El verde está reservado al paso actual — si se usara en otro sitio,
// dejaría de significar "estás aquí".
const PASOS = [
  { numero: 1, titulo: "Diseña tu pliego", href: "/editor" },
  { numero: 2, titulo: "Resumen y detalles", href: "/pedido" },
  { numero: 3, titulo: "Envío", href: "/envio" },
  { numero: 4, titulo: "Pago", href: "/pago" },
] as const;

export function StepBar({ pasoActual }: { pasoActual: 1 | 2 | 3 | 4 }) {
  return (
    <nav className={styles.barra} aria-label="Progreso de la compra">
      <ol className={styles.lista}>
        {PASOS.map((paso) => {
          const estado =
            paso.numero === pasoActual
              ? "actual"
              : paso.numero < pasoActual
                ? "recorrido"
                : "pendiente";

          const contenido = (
            <>
              <span className={`dato ${styles.circulo}`}>{paso.numero}</span>
              <span className={styles.titulo}>{paso.titulo}</span>
            </>
          );

          return (
            <li
              key={paso.numero}
              className={`${styles.paso} ${styles[estado]}`}
              aria-current={estado === "actual" ? "step" : undefined}
            >
              {estado === "recorrido" ? (
                <Link href={paso.href} className={styles.enlace}>
                  {contenido}
                </Link>
              ) : (
                <span className={styles.enlace}>{contenido}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

"use client";

import Link from "next/link";
import styles from "./StepBar.module.css";
import { useIdioma } from "./idioma/ProveedorIdioma";

// identidad-visual.md v2: en móvil, "Paso 1 de 4" con una barra fina — no
// cuatro galones comiéndose la pantalla del teléfono. En escritorio sí
// aparecen los cuatro con su rótulo.
const PASOS = [
  { numero: 1, titulo: { es: "Diseña tu pliego", ca: "Dissenya el teu full" }, href: "/editor" },
  { numero: 2, titulo: { es: "Tu pedido", ca: "La teva comanda" }, href: "/pedido" },
  { numero: 3, titulo: { es: "Envío", ca: "Enviament" }, href: "/envio" },
  { numero: 4, titulo: { es: "Pago", ca: "Pagament" }, href: "/pago" },
] as const;

export function StepBar({ pasoActual }: { pasoActual: 1 | 2 | 3 | 4 }) {
  const idioma = useIdioma();
  const ca = idioma === "ca";
  const actual = PASOS[pasoActual - 1];
  const paso = (n: number) => (ca ? `Pas ${n} de ${PASOS.length}` : `Paso ${n} de ${PASOS.length}`);

  return (
    <nav className={styles.barra} aria-label={ca ? "Progrés de la compra" : "Progreso de la compra"}>
      <div className={styles.movil}>
        <p className={styles.movilTexto}>
          <span className="dato">{paso(pasoActual)}</span>
          <span className={styles.movilTitulo}>{actual.titulo[idioma]}</span>
        </p>
        <div
          className={styles.progreso}
          role="progressbar"
          aria-valuenow={pasoActual}
          aria-valuemin={1}
          aria-valuemax={PASOS.length}
          aria-label={`${paso(pasoActual)}: ${actual.titulo[idioma]}`}
        >
          <span
            className={styles.progresoRelleno}
            style={{ width: `${(pasoActual / PASOS.length) * 100}%` }}
          />
        </div>
      </div>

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
              <span>{paso.titulo[idioma]}</span>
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

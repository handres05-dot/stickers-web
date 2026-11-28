"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { IDIOMAS, NOMBRE_IDIOMA } from "@/lib/idioma";
import { useIdioma } from "./ProveedorIdioma";
import { elegirIdioma } from "./acciones";
import styles from "./SelectorIdioma.module.css";

/**
 * Castellano o catalán, siempre a la vista (SDD). Dos botones cortos en vez
 * de un desplegable: en el móvil se ve cuál está puesto sin tocar nada.
 */
export function SelectorIdioma() {
  const actual = useIdioma();
  const router = useRouter();
  const [cambiando, iniciar] = useTransition();

  return (
    <div className={styles.selector} role="group" aria-label="Idioma">
      {IDIOMAS.map((idioma) => (
        <button
          key={idioma}
          type="button"
          lang={idioma}
          className={`${styles.opcion} ${idioma === actual ? styles.actual : ""}`}
          aria-pressed={idioma === actual}
          aria-label={NOMBRE_IDIOMA[idioma]}
          title={NOMBRE_IDIOMA[idioma]}
          disabled={cambiando}
          onClick={() => {
            if (idioma === actual) return;
            iniciar(async () => {
              await elegirIdioma(idioma);
              router.refresh();
            });
          }}
        >
          {idioma.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

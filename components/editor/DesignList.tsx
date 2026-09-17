"use client";

import styles from "./DesignList.module.css";
import { bordeComoFiltro, type DisenoEditor } from "./diseno";

// Lista de los diseños que ya están en el pliego. Aquí no se edita nada:
// solo se ve qué hay y se vuelve a abrir en la mesa de trabajo (FR-034).

type Props = {
  disenos: DisenoEditor[];
  onEditar: (id: string) => void;
};

export function DesignList({ disenos, onEditar }: Props) {
  if (disenos.length === 0) return null;

  return (
    <ul className={styles.lista} aria-label="Diseños en el pliego">
      {disenos.map((diseno) => {
        const url =
          diseno.sinFondo && diseno.urlSinFondo ? diseno.urlSinFondo : diseno.urlOriginal;

        return (
          <li key={diseno.id}>
            <button type="button" className={styles.item} onClick={() => onEditar(diseno.id)}>
              <span className={styles.miniatura}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  className={styles.imagen}
                  style={bordeComoFiltro(diseno.bordeMm, diseno.anchoMm, 56)}
                />
              </span>

              <span className={styles.datos}>
                <span className={`dato ${styles.medida}`}>
                  {diseno.copias} × {diseno.anchoMm} mm
                </span>
                <span className={styles.etiquetas}>
                  {diseno.sinFondo && <span className={styles.etiqueta}>sin fondo</span>}
                  {diseno.bordeMm > 0 && (
                    <span className={styles.etiqueta}>borde {diseno.bordeMm} mm</span>
                  )}
                </span>
              </span>

              <span className={styles.editar}>Editar</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

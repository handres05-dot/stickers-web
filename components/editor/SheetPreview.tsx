"use client";

import styles from "./SheetPreview.module.css";
import { HOJA_A3, type Colocacion } from "@/lib/packing";
import type { DisenoEditor } from "./DesignList";

// FR-006: la hoja se dibuja a escala real. Cada pieza está donde el
// algoritmo de empaquetado dijo que va — no es una aproximación visual.
export function SheetPreview({
  disenos,
  colocadas,
}: {
  disenos: DisenoEditor[];
  colocadas: Colocacion[];
}) {
  const porId = new Map(disenos.map((d) => [d.id, d]));

  return (
    <div className={styles.envoltura}>
      <div
        className={styles.hoja}
        style={{ aspectRatio: `${HOJA_A3.anchoMm} / ${HOJA_A3.altoMm}` }}
      >
        {colocadas.map((pieza) => {
          const diseno = porId.get(pieza.id);
          if (!diseno) return null;

          const url =
            diseno.sinFondo && diseno.urlSinFondo ? diseno.urlSinFondo : diseno.urlOriginal;

          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${pieza.id}-${pieza.copia}`}
              src={url}
              alt=""
              className={styles.pieza}
              style={{
                left: `${(pieza.x / HOJA_A3.anchoMm) * 100}%`,
                top: `${(pieza.y / HOJA_A3.altoMm) * 100}%`,
                width: `${(pieza.anchoMm / HOJA_A3.anchoMm) * 100}%`,
                height: `${(pieza.altoMm / HOJA_A3.altoMm) * 100}%`,
              }}
            />
          );
        })}

        {colocadas.length === 0 && (
          <p className={styles.vacio}>Tu pliego A3 aparecerá aquí</p>
        )}
      </div>

      <p className={`dato ${styles.pie}`}>
        297 × 420 mm · separación 3 mm · a sangre hasta el borde
      </p>
    </div>
  );
}

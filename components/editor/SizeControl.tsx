"use client";

import styles from "./DesignList.module.css";

// FR-007: de 20 a 60 mm de lado. El control no deja salirse del rango, y el
// servidor lo vuelve a comprobar antes de guardar (principio IX).
export const MIN_MM = 20;
export const MAX_MM = 60;

export function SizeControl({
  anchoMm,
  onCambiar,
}: {
  anchoMm: number;
  onCambiar: (mm: number) => void;
}) {
  return (
    <label className={styles.campo}>
      Tamaño
      <span className={styles.filaTamano}>
        <input
          type="range"
          min={MIN_MM}
          max={MAX_MM}
          step={1}
          value={anchoMm}
          onChange={(e) => onCambiar(Number(e.target.value))}
          className={styles.rango}
          aria-label={`Tamaño en milímetros, entre ${MIN_MM} y ${MAX_MM}`}
        />
        <span className={`dato ${styles.valorMm}`}>{anchoMm} mm</span>
      </span>
    </label>
  );
}

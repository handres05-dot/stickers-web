"use client";

import styles from "./SizeControl.module.css";
import { IconoMasGrande, IconoMasPequeno } from "./iconos";

// FR-007: de 20 a 60 mm de lado.
// FR-035: en pasos fijos con más y menos. Un deslizador en un móvil se
// acierta mal con el pulgar, y aquí cada milímetro cambia cuántos stickers
// caben en la hoja.
export const MIN_MM = 20;
export const MAX_MM = 60;
export const PASO_MM = 5;

export function SizeControl({
  anchoMm,
  onCambiar,
}: {
  anchoMm: number;
  onCambiar: (mm: number) => void;
}) {
  const acotar = (mm: number) => Math.max(MIN_MM, Math.min(MAX_MM, mm));

  return (
    <div className={styles.control} role="group" aria-label="Tamaño del sticker">
      <p className={styles.titulo}>Tamaño del sticker</p>

      <div className={styles.fila}>
        <button
          type="button"
          className="herramienta"
          disabled={anchoMm <= MIN_MM}
          aria-label={`Más pequeño, ahora ${anchoMm} milímetros`}
          onClick={() => onCambiar(acotar(anchoMm - PASO_MM))}
        >
          <IconoMasPequeno />
          <span>Más pequeño</span>
        </button>

        <span className={`dato ${styles.valor}`} aria-live="polite">
          {anchoMm} <small>mm</small>
        </span>

        <button
          type="button"
          className="herramienta"
          disabled={anchoMm >= MAX_MM}
          aria-label={`Más grande, ahora ${anchoMm} milímetros`}
          onClick={() => onCambiar(acotar(anchoMm + PASO_MM))}
        >
          <IconoMasGrande />
          <span>Más grande</span>
        </button>
      </div>

      <p className={styles.limites}>
        <span className="dato">
          {MIN_MM}–{MAX_MM} mm
        </span>{" "}
        de lado
      </p>
    </div>
  );
}

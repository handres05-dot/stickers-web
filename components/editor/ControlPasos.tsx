"use client";

import styles from "./ControlPasos.module.css";
import { IconoMasGrande, IconoMasPequeno } from "./iconos";

// Un solo control para todos los ajustes numéricos del editor: tamaño,
// cantidad y grosor del borde. Mismas flechas, misma forma, mismo sitio —
// aprendes a usarlo una vez y te sirve para los tres.
//
// El número central también se puede escribir: con las flechas solas,
// llegar a 40 copias serían cuarenta toques.

type Props = {
  titulo: string;
  valor: number;
  unidad?: string;
  min: number;
  max: number;
  paso: number;
  /** Decimales admitidos al escribir (0 para enteros). */
  decimales?: number;
  etiquetaMenos: string;
  etiquetaMas: string;
  pista?: string;
  deshabilitado?: boolean;
  onCambiar: (valor: number) => void;
};

export function ControlPasos({
  titulo,
  valor,
  unidad,
  min,
  max,
  paso,
  decimales = 0,
  etiquetaMenos,
  etiquetaMas,
  pista,
  deshabilitado = false,
  onCambiar,
}: Props) {
  const acotar = (n: number) =>
    Number(Math.max(min, Math.min(max, n)).toFixed(decimales));

  return (
    <div className={styles.control} role="group" aria-label={titulo}>
      <p className={styles.titulo}>{titulo}</p>

      <div className={styles.fila}>
        <button
          type="button"
          className="herramienta"
          disabled={deshabilitado || valor <= min}
          aria-label={etiquetaMenos}
          onClick={() => onCambiar(acotar(valor - paso))}
        >
          <IconoMasPequeno />
          <span>{etiquetaMenos}</span>
        </button>

        <span className={styles.medida}>
          <input
            type="number"
            inputMode="numeric"
            className={`dato ${styles.valor}`}
            value={valor}
            min={min}
            max={max}
            step={paso}
            disabled={deshabilitado}
            aria-label={`${titulo}, entre ${min} y ${max}`}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isNaN(n)) onCambiar(acotar(n));
            }}
          />
          {unidad && <span className={styles.unidad}>{unidad}</span>}
        </span>

        <button
          type="button"
          className="herramienta"
          disabled={deshabilitado || valor >= max}
          aria-label={etiquetaMas}
          onClick={() => onCambiar(acotar(valor + paso))}
        >
          <IconoMasGrande />
          <span>{etiquetaMas}</span>
        </button>
      </div>

      {pista && <p className={styles.pista}>{pista}</p>}
    </div>
  );
}

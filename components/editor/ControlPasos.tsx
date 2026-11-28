"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import styles from "./ControlPasos.module.css";
import { IconoMas, IconoMenos } from "./iconos";

// Un solo control para todos los ajustes numéricos del editor: ancho, alto
// y cantidad. Se lee de un vistazo —menos, valor, más— y ocupa una línea.
//
// El número central también se puede escribir: con los botones solos,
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
  deshabilitado = false,
  onCambiar,
}: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
  const acotar = (n: number) =>
    Number(Math.max(min, Math.min(max, n)).toFixed(decimales));

  return (
    <div className={styles.control}>
      <p className={styles.titulo} id={`titulo-${titulo}`}>
        {titulo}
      </p>

      <div className={styles.fila} role="group" aria-labelledby={`titulo-${titulo}`}>
        <button
          type="button"
          className={styles.paso}
          disabled={deshabilitado || valor <= min}
          aria-label={etiquetaMenos}
          onClick={() => onCambiar(acotar(valor - paso))}
        >
          <IconoMenos />
        </button>

        <span className={styles.medida}>
          <input
            type="number"
            inputMode="numeric"
            className={`dato ${styles.valor}`}
            // La casilla se ajusta a las cifras que hay: con un ancho fijo
            // sobra hueco dentro y el número deja de verse centrado.
            style={{ width: `${String(valor).length + 0.7}ch` }}
            value={valor}
            min={min}
            max={max}
            step={paso}
            disabled={deshabilitado}
            aria-label={t.entre(titulo, min, max)}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isNaN(n)) onCambiar(acotar(n));
            }}
          />
          {unidad && <span className={styles.unidad}>{unidad}</span>}
        </span>

        <button
          type="button"
          className={styles.paso}
          disabled={deshabilitado || valor >= max}
          aria-label={etiquetaMas}
          onClick={() => onCambiar(acotar(valor + paso))}
        >
          <IconoMas />
        </button>
      </div>
    </div>
  );
}

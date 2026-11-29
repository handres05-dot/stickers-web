"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import styles from "./ControlPasos.module.css";
import { IconoMas, IconoMenos } from "./iconos";
import { CampoNumero } from "./CampoNumero";
import { acotarNumero } from "@/lib/numeros";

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
  const acotar = (n: number) => acotarNumero(n, min, max, decimales);

  return (
    <div className={styles.control}>
      <p className={styles.titulo} id={`titulo-${titulo}`}>
        {titulo}
        {/* La unidad va en el rótulo y no junto a la cifra: con ancho y alto
            lado a lado en un móvil, al hueco del centro le quedan unos
            60 px, y número más "mm" no cabían — se cortaba la cifra ("26"
            se leía "2"). La cifra es lo que se decide: tiene que verse
            entera. */}
        {unidad && <span className={styles.unidad}> · {unidad}</span>}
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
          <CampoNumero
            className={`dato ${styles.valor}`}
            // La casilla se ajusta a las cifras que hay: con un ancho fijo
            // sobra hueco dentro y el número deja de verse centrado.
            style={{ width: `${Math.max(String(valor).length, 2) + 0.5}ch` }}
            valor={valor}
            min={min}
            max={max}
            decimales={decimales}
            disabled={deshabilitado}
            aria-label={t.entre(titulo, min, max)}
            onCambiar={onCambiar}
          />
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

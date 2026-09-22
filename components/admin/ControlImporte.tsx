"use client";

import { useEffect, useState } from "react";
import { formatearEuros, parsearEurosACents } from "@/lib/money";
import { IconoMas, IconoMenos } from "@/components/editor/iconos";
import styles from "./ControlImporte.module.css";

/**
 * El control de dinero del panel. Hermano de `ControlPasos`, no una variante
 * suya (constitución, principio XII): misma forma, mismos 48 px, mismos
 * iconos con su etiqueta, ningún deslizador.
 *
 * Es un componente aparte porque `ControlPasos` no vale para euros, y no por
 * gusto:
 *
 * 1. Usa `<input type="number">`, y Chrome en español devuelve cadena vacía
 *    cuando el campo lleva una coma. `Number("")` es **0**, no `NaN`, así que
 *    el guardia de ese componente la deja pasar y el precio se pone a cero sin
 *    que nadie se entere. En milímetros y copias nunca se escriben comas; en
 *    precios se escriben siempre.
 * 2. Acota con `toFixed()` y `Number`, o sea que los euros vivirían como
 *    decimales, justo lo que prohíbe el principio IV.
 * 3. Pinta «5» donde tiene que poner «5,00».
 *
 * Aquí el importe vive **siempre en céntimos enteros**. Los euros solo existen
 * como el texto que se está escribiendo, y si ese texto no se entiende se
 * vuelve al último valor bueno, nunca a cero.
 */

type Props = {
  titulo: string;
  valorCents: number;
  minCents: number;
  maxCents: number;
  /** Salto de las flechas, en céntimos. */
  pasoCents: number;
  etiquetaMenos: string;
  etiquetaMas: string;
  /** Texto pequeño debajo: para qué sirve este importe. */
  ayuda?: string;
  deshabilitado?: boolean;
  onCambiar: (cents: number) => void;
};

/** Solo la cifra, sin el símbolo: el euro ya va pintado al lado. */
function soloCifra(cents: number): string {
  return formatearEuros(cents).replace(/[^\d.,]/g, "");
}

export function ControlImporte({
  titulo,
  valorCents,
  minCents,
  maxCents,
  pasoCents,
  etiquetaMenos,
  etiquetaMas,
  ayuda,
  deshabilitado = false,
  onCambiar,
}: Props) {
  // Mientras el campo tiene el foco manda lo que el dueño está tecleando: si
  // se reformateara en cada pulsación, no podría escribir «5,» para llegar a
  // «5,20» porque la coma desaparecería sola.
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  const [texto, setTexto] = useState(() => soloCifra(valorCents));

  useEffect(() => {
    if (escribiendo === null) setTexto(soloCifra(valorCents));
  }, [valorCents, escribiendo]);

  const acotar = (cents: number) => Math.max(minCents, Math.min(maxCents, cents));
  const id = `importe-${titulo.replace(/\s+/g, "-").toLowerCase()}`;

  function confirmar() {
    const leido = parsearEurosACents(texto);
    setEscribiendo(null);

    // Lo que no se entiende se descarta y se vuelve a enseñar el último
    // importe bueno. Guardar un cero porque alguien tecleó de más sería
    // exactamente el fallo que este componente existe para evitar.
    if (leido === null) {
      setTexto(soloCifra(valorCents));
      return;
    }

    const acotado = acotar(leido);
    setTexto(soloCifra(acotado));
    if (acotado !== valorCents) onCambiar(acotado);
  }

  function saltar(cents: number) {
    const acotado = acotar(cents);
    setEscribiendo(null);
    setTexto(soloCifra(acotado));
    if (acotado !== valorCents) onCambiar(acotado);
  }

  return (
    <div className={styles.control}>
      <p className={styles.titulo} id={`${id}-titulo`}>
        {titulo}
      </p>

      <div className={styles.fila} role="group" aria-labelledby={`${id}-titulo`}>
        <button
          type="button"
          className={styles.paso}
          disabled={deshabilitado || valorCents <= minCents}
          aria-label={etiquetaMenos}
          onClick={() => saltar(valorCents - pasoCents)}
        >
          <IconoMenos />
        </button>

        <span className={styles.medida}>
          <input
            id={id}
            // Texto y no número: con `type="number"` el navegador se come la
            // coma decimal en español y el importe llega vacío.
            type="text"
            inputMode="decimal"
            className={`dato ${styles.valor}`}
            // Se mide por lo que hay escrito, igual que ControlPasos: con el
            // ancho que trae de serie el campo empuja al botón de más fuera
            // del recuadro y deja el control cojo.
            style={{ width: `${(escribiendo ?? texto).length + 0.7}ch` }}
            value={escribiendo ?? texto}
            disabled={deshabilitado}
            aria-label={`${titulo}, en euros`}
            // La misma explicacion que va debajo. Cuando el panel la
            // esconde para ganar sitio, sigue estando aqui al pasar el
            // raton: se compacta sin perder informacion.
            title={ayuda}
            onFocus={(e) => {
              setEscribiendo(e.target.value);
              e.target.select();
            }}
            onChange={(e) => {
              setEscribiendo(e.target.value);
              setTexto(e.target.value);
            }}
            onBlur={confirmar}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key === "Escape") {
                setEscribiendo(null);
                setTexto(soloCifra(valorCents));
                e.currentTarget.blur();
              }
            }}
          />
          <span className={styles.unidad} aria-hidden="true">
            €
          </span>
        </span>

        <button
          type="button"
          className={styles.paso}
          disabled={deshabilitado || valorCents >= maxCents}
          aria-label={etiquetaMas}
          onClick={() => saltar(valorCents + pasoCents)}
        >
          <IconoMas />
        </button>
      </div>

      {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
    </div>
  );
}

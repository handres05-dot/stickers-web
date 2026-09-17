"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./SheetPreview.module.css";
import { HOJA_A3, type Colocacion } from "@/lib/packing";
import { estiloDiseno, urlVisible, type DisenoEditor } from "./diseno";

type Props = {
  disenos: DisenoEditor[];
  colocadas: Colocacion[];
  /** FR-032: ayuda visual, no se imprime. */
  fondoCuadros: boolean;
  /** FR-033: ayuda visual, no se imprime. */
  cotas: boolean;
  /** "Hoja 2 de 3", solo cuando hay más de una (FR-038). */
  etiqueta?: string;
};

// FR-006: la hoja se dibuja a escala real. Cada pieza está donde el
// algoritmo de empaquetado dijo que va — no es una aproximación visual.
export function SheetPreview({ disenos, colocadas, fondoCuadros, cotas, etiqueta }: Props) {
  const hojaRef = useRef<HTMLDivElement>(null);
  const [anchoHojaPx, setAnchoHojaPx] = useState(320);

  // El grosor del borde blanco en pantalla depende de lo grande que se
  // esté dibujando la hoja, así que hay que medirla de verdad.
  useEffect(() => {
    const hoja = hojaRef.current;
    if (!hoja) return;
    const observador = new ResizeObserver(([entrada]) =>
      setAnchoHojaPx(entrada.contentRect.width),
    );
    observador.observe(hoja);
    return () => observador.disconnect();
  }, []);

  const porId = new Map(disenos.map((d) => [d.id, d]));
  const pxPorMm = anchoHojaPx / HOJA_A3.anchoMm;

  // Las cotas se dibujan solo sobre la primera copia de cada diseño: en
  // todas sería ilegible y no aportaría nada nuevo.
  const primeraCopia = new Map<string, Colocacion>();
  for (const pieza of colocadas) {
    if (!primeraCopia.has(pieza.id)) primeraCopia.set(pieza.id, pieza);
  }

  return (
    <div className={styles.envoltura}>
      <div
        ref={hojaRef}
        className={`${styles.hoja} ${fondoCuadros ? styles.cuadros : ""}`}
        style={{ aspectRatio: `${HOJA_A3.anchoMm} / ${HOJA_A3.altoMm}` }}
      >
        {colocadas.map((pieza) => {
          const diseno = porId.get(pieza.id);
          if (!diseno) return null;

          const url = urlVisible(diseno);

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
                ...estiloDiseno(diseno, pieza.anchoMm * pxPorMm),
              }}
            />
          );
        })}

        {cotas &&
          [...primeraCopia.values()].map((pieza) => (
            <span
              key={`cota-${pieza.id}`}
              className={styles.cota}
              style={{
                left: `${(pieza.x / HOJA_A3.anchoMm) * 100}%`,
                top: `${((pieza.y + pieza.altoMm) / HOJA_A3.altoMm) * 100}%`,
                width: `${(pieza.anchoMm / HOJA_A3.anchoMm) * 100}%`,
              }}
            >
              <span className={styles.cotaLinea} aria-hidden="true" />
              <span className={`dato ${styles.cotaTexto}`}>{pieza.anchoMm} mm</span>
            </span>
          ))}

        {colocadas.length === 0 && (
          <p className={styles.vacio}>Tu pliego A3 aparecerá aquí</p>
        )}
      </div>

      <p className={`dato ${styles.pie}`}>{etiqueta ?? "A3 · 297 × 420 mm"}</p>
    </div>
  );
}

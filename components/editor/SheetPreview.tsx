"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { useEffect, useRef, useState } from "react";
import styles from "./SheetPreview.module.css";
import {
  AREA_UTIL,
  HOJA_SRA3,
  MARGENES_MM,
  llenadoDeHoja,
  type Colocacion,
} from "@/lib/packing";
import { estiloDiseno, urlVisible, type DisenoEditor } from "./diseno";
import { HojaVacia } from "./HojaVacia";

type Props = {
  disenos: DisenoEditor[];
  colocadas: Colocacion[];
  /** FR-032: ayuda visual, no se imprime. */
  fondoCuadros: boolean;
  /** FR-033: ayuda visual, no se imprime. */
  cotas: boolean;
  /** "Hoja 2 de 3", solo cuando hay más de una (FR-038). */
  etiqueta?: string;
  /** Miniatura: la misma hoja, más pequeña, para el resumen del pedido. */
  compacta?: boolean;
  /** Suelta de archivos sobre la hoja vacía; sin esto, solo se puede pulsar. */
  onArchivos?: (archivos: FileList) => void;
  /**
   * Esconde la barra de llenado. En el recorrido por cantidad la hoja va
   * tan llena como permite el tamaño elegido, así que decirle al cliente
   * que "aún le cabe más" sería mentira: lo que le cabe es otro tamaño.
   */
  sinLlenado?: boolean;
};

// FR-006: la hoja se dibuja a escala real. Cada pieza está donde el
// algoritmo de empaquetado dijo que va — no es una aproximación visual.
export function SheetPreview({
  disenos,
  colocadas,
  fondoCuadros,
  cotas,
  etiqueta,
  compacta = false,
  onArchivos,
  sinLlenado = false,
}: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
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

  const hojaVacia = colocadas.length === 0 && !compacta;

  const porId = new Map(disenos.map((d) => [d.id, d]));
  const pxPorMm = anchoHojaPx / HOJA_SRA3.anchoMm;

  // Las piezas se colocan dentro del área útil, que empieza después de la
  // franja reservada para las marcas de registro (ADR-009).
  const enHoja = (mm: number, eje: "x" | "y") =>
    ((mm + (eje === "x" ? MARGENES_MM.izquierda : MARGENES_MM.arriba)) /
      (eje === "x" ? HOJA_SRA3.anchoMm : HOJA_SRA3.altoMm)) *
    100;
  const deHoja = (mm: number, eje: "x" | "y") =>
    (mm / (eje === "x" ? HOJA_SRA3.anchoMm : HOJA_SRA3.altoMm)) * 100;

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
        className={`${styles.hoja} ${fondoCuadros ? styles.cuadros : ""} ${
          compacta ? styles.compacta : ""
        }`}
        style={{ aspectRatio: `${HOJA_SRA3.anchoMm} / ${HOJA_SRA3.altoMm}` }}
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
                left: `${enHoja(pieza.x, "x")}%`,
                top: `${enHoja(pieza.y, "y")}%`,
                width: `${deHoja(pieza.anchoMm, "x")}%`,
                height: `${deHoja(pieza.altoMm, "y")}%`,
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
                left: `${enHoja(pieza.x, "x")}%`,
                top: `${enHoja(pieza.y + pieza.altoMm, "y")}%`,
                width: `${deHoja(pieza.anchoMm, "x")}%`,
              }}
            >
              <span className={styles.cotaLinea} aria-hidden="true" />
              <span className={`dato ${styles.cotaTexto}`}>{pieza.anchoMm} mm</span>
            </span>
          ))}

        {/* La franja que se reserva para las marcas de registro del plóter
            (ADR-009): ahí no van stickers. Se marca para que se vea qué
            parte de la hoja es vendible. Con la hoja vacía no hace falta:
            la zona de soltar ocupa justo ese rectángulo y lo dibuja ella. */}
        {!hojaVacia && (
        <span
          className={styles.areaUtil}
          aria-hidden="true"
          style={{
            left: `${deHoja(MARGENES_MM.izquierda, "x")}%`,
            top: `${deHoja(MARGENES_MM.arriba, "y")}%`,
            width: `${deHoja(AREA_UTIL.anchoMm, "x")}%`,
            height: `${deHoja(AREA_UTIL.altoMm, "y")}%`,
          }}
        />
        )}

        {/* La miniatura del pedido es demasiado pequeña para la zona de
            soltar: ahí basta con decir qué es. */}
        {hojaVacia && <HojaVacia onArchivos={onArchivos} />}
        {colocadas.length === 0 && compacta && (
          <p className={styles.vacio}>{t.pliegoVacio}</p>
        )}
      </div>

      {!compacta && !sinLlenado && colocadas.length > 0 && <Llenado fraccion={llenadoDeHoja(colocadas)} />}

      {/* Solo "Hoja 2 de 3", y solo cuando hay más de una. El tamaño del
          papel ya no se enseña aquí (Julio, 7-12-2026): al cliente le dice
          poco y la hoja vacía ya cuenta lo que de verdad le importa, que
          es cuánto puede imprimir. */}
      {etiqueta && <p className={`dato ${styles.pie}`}>{etiqueta}</p>}
    </div>
  );
}

/**
 * Cuánto de la hoja está aprovechado (SDD §5). La hoja se cobra entera, así
 * que el hueco que queda es sitio pagado: se le dice al cliente.
 */
function Llenado({ fraccion }: { fraccion: number }) {
  const t = TEXTOS_EDITOR[useIdioma()];
  const porcentaje = Math.round(fraccion * 100);
  const casiLlena = porcentaje >= 85;
  return (
    <div className={styles.llenado}>
      <div
        className={styles.llenadoBarra}
        role="meter"
        aria-label={t.hojaAprovechada}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
      >
        <span
          className={`${styles.llenadoRelleno} ${casiLlena ? styles.llenadoCompleto : ""}`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <p className={styles.llenadoTexto}>
        <span className="dato">{t.hojaLlena(porcentaje)}</span>
        {!casiLlena && <span>{t.cabeMas}</span>}
      </p>
    </div>
  );
}

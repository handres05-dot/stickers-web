"use client";

import styles from "./DesignList.module.css";
import { estiloDiseno, urlVisible, type DisenoEditor } from "./diseno";
import { formatearEuros } from "@/lib/money";

// Ficha de cada diseño ya puesto en el pliego. Aquí no se edita: se
// comprueba de un vistazo qué se lleva y cuánto cuesta, y se vuelve a la
// mesa de trabajo si algo no cuadra (FR-034, FR-012).

type Props = {
  disenos: DisenoEditor[];
  /** Copias realmente acomodadas en la hoja, por diseño: es lo que se cobra (FR-015). */
  colocadasPorDiseno: Map<string, number>;
  precioPorCopiaCents: number;
  acabado: string;
  onEditar: (id: string) => void;
};

export function DesignList({
  disenos,
  colocadasPorDiseno,
  precioPorCopiaCents,
  acabado,
  onEditar,
}: Props) {
  if (disenos.length === 0) return null;

  return (
    <ul className={styles.lista} aria-label="Diseños en el pliego">
      {disenos.map((diseno) => {
        const colocadas = colocadasPorDiseno.get(diseno.id) ?? 0;
        const faltan = diseno.copias - colocadas;

        return (
          <li key={diseno.id} className={styles.item}>
            <span className={styles.miniatura}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={urlVisible(diseno)}
                alt=""
                className={styles.imagen}
                style={estiloDiseno(diseno, 60)}
              />
            </span>

            <div className={styles.datos}>
              {/* Lo primero, el tamaño real del sticker: es lo que el
                  cliente no puede comprobar hasta que le llega. */}
              <p className={`dato ${styles.medida}`}>
                {diseno.anchoMm} × {diseno.altoMm} <small>mm</small>
              </p>

              <p className={styles.cuentas}>
                <span className="dato">{colocadas}</span>{" "}
                {colocadas === 1 ? "copia" : "copias"}
                <span className={styles.separador}>·</span>
                <span className="dato">
                  {formatearEuros(precioPorCopiaCents * colocadas)}
                </span>
              </p>

              {/* Si no cabe todo lo pedido hay que decirlo aquí, junto al
                  número, y no solo en un aviso general. */}
              {faltan > 0 && (
                <p className={styles.noCaben}>
                  No caben las <span className="dato">{faltan}</span> restantes de las{" "}
                  <span className="dato">{diseno.copias}</span> que pediste
                </p>
              )}

              <p className={styles.etiquetas}>
                <span className={`${styles.etiqueta} ${styles.material}`}>{acabado}</span>
                {diseno.sinFondo && <span className={styles.etiqueta}>sin fondo</span>}
                {diseno.sinMargenes && <span className={styles.etiqueta}>sin márgenes</span>}
                {diseno.bordeMm > 0 && (
                  <span className={styles.etiqueta}>borde {diseno.bordeMm} mm</span>
                )}
              </p>
            </div>

            <button type="button" className={styles.editar} onClick={() => onEditar(diseno.id)}>
              Editar
            </button>
          </li>
        );
      })}
    </ul>
  );
}

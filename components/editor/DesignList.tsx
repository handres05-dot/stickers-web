"use client";

import styles from "./DesignList.module.css";
import { SizeControl } from "./SizeControl";
import {
  IconoBorde,
  IconoPapelera,
  IconoQuitarFondo,
  IconoRecortar,
  IconoRetocar,
} from "./iconos";

export type DisenoEditor = {
  id: string;
  publicId: string;
  urlOriginal: string;
  urlSinFondo: string | null;
  sinFondo: boolean;
  /** Grosor del borde blanco en mm (FR-029). 0 = sin borde. */
  bordeMm: number;
  anchoMm: number;
  altoMm: number;
  copias: number;
  estado: "listo" | "subiendo" | "recortando";
  aviso: string | null;
};

export const BORDE_MAX_MM = 3;

type Props = {
  disenos: DisenoEditor[];
  onCambiar: (id: string, cambios: Partial<DisenoEditor>) => void;
  onQuitarFondo: (id: string) => void;
  onEliminar: (id: string) => void;
};

export function DesignList({ disenos, onCambiar, onQuitarFondo, onEliminar }: Props) {
  if (disenos.length === 0) {
    return (
      <p className={styles.vacio}>
        Sube una imagen para empezar. Puedes subir varias distintas y todas
        convivirán en la misma hoja.
      </p>
    );
  }

  return (
    <ul className={styles.lista}>
      {disenos.map((diseno) => {
        const urlVisible =
          diseno.sinFondo && diseno.urlSinFondo ? diseno.urlSinFondo : diseno.urlOriginal;
        const ocupado = diseno.estado !== "listo";
        const recortado = diseno.sinFondo && Boolean(diseno.urlSinFondo);

        return (
          <li key={diseno.id} className={styles.item}>
            <div className={styles.cabecera}>
              <div className={styles.miniatura}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={urlVisible}
                  alt=""
                  className={styles.imagen}
                  style={bordeComoFiltro(diseno.bordeMm, diseno.anchoMm, 72)}
                />
                {ocupado && (
                  <span className={styles.estado}>
                    {diseno.estado === "subiendo" ? "Subiendo…" : "Quitando fondo…"}
                  </span>
                )}
              </div>

              <div className={styles.medidas}>
                <SizeControl
                  anchoMm={diseno.anchoMm}
                  onCambiar={(mm) => onCambiar(diseno.id, { anchoMm: mm, altoMm: mm })}
                />
                <label className={styles.campo}>
                  Copias
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={200}
                    value={diseno.copias}
                    onChange={(e) =>
                      onCambiar(diseno.id, {
                        copias: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                      })
                    }
                    className={`dato ${styles.inputNumero}`}
                  />
                </label>
              </div>
            </div>

            {/* Herramientas que cambian lo que se imprime (FR-029..031). */}
            <div className={styles.herramientas} role="group" aria-label="Herramientas del diseño">
              {/* FR-002: acción explícita, nunca automática al subir. */}
              <button
                type="button"
                className={`${styles.herramienta} ${recortado ? styles.activa : ""}`}
                disabled={ocupado || !diseno.publicId}
                aria-pressed={recortado}
                onClick={() =>
                  diseno.urlSinFondo
                    ? onCambiar(diseno.id, { sinFondo: !diseno.sinFondo })
                    : onQuitarFondo(diseno.id)
                }
              >
                <IconoQuitarFondo />
                <span>Sin fondo</span>
              </button>

              <button
                type="button"
                className={`${styles.herramienta} ${diseno.bordeMm > 0 ? styles.activa : ""}`}
                disabled={ocupado}
                aria-pressed={diseno.bordeMm > 0}
                onClick={() =>
                  onCambiar(diseno.id, { bordeMm: diseno.bordeMm > 0 ? 0 : 1.5 })
                }
              >
                <IconoBorde />
                <span>Borde</span>
              </button>

              <button type="button" className={styles.herramienta} disabled title="Próximamente">
                <IconoRecortar />
                <span>Recortar</span>
              </button>

              <button type="button" className={styles.herramienta} disabled title="Próximamente">
                <IconoRetocar />
                <span>Retocar</span>
              </button>

              <button
                type="button"
                className={`${styles.herramienta} ${styles.destructiva}`}
                onClick={() => onEliminar(diseno.id)}
              >
                <IconoPapelera />
                <span>Quitar</span>
              </button>
            </div>

            {/* El grosor solo aparece cuando el borde está puesto: si no,
                es un control que no hace nada ocupando sitio. */}
            {diseno.bordeMm > 0 && (
              <label className={styles.campoBorde}>
                Grosor del borde
                <span className={styles.filaBorde}>
                  <input
                    type="range"
                    min={0.5}
                    max={BORDE_MAX_MM}
                    step={0.5}
                    value={diseno.bordeMm}
                    onChange={(e) => onCambiar(diseno.id, { bordeMm: Number(e.target.value) })}
                    className={styles.rango}
                    aria-label="Grosor del borde blanco en milímetros"
                  />
                  <span className={`dato ${styles.valorMm}`}>{diseno.bordeMm} mm</span>
                </span>
              </label>
            )}

            {/* FR-003: el fallo se cuenta, no bloquea. */}
            {diseno.aviso && <p className={styles.aviso}>{diseno.aviso}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Borde blanco de la vista previa, dibujado con sombras apiladas en las
 * cuatro direcciones. Es una aproximación: el borde exacto lo genera
 * Cloudinary en el archivo de impresión (FR-029). Se hace así para no
 * pedir una imagen nueva cada vez que se mueve el control.
 */
export function bordeComoFiltro(
  bordeMm: number,
  anchoMm: number,
  ladoRenderPx: number,
): React.CSSProperties {
  if (bordeMm <= 0) return {};

  const px = Math.max(1, Math.round((bordeMm / anchoMm) * ladoRenderPx));
  const sombras = [
    `drop-shadow(${px}px 0 0 #fff)`,
    `drop-shadow(-${px}px 0 0 #fff)`,
    `drop-shadow(0 ${px}px 0 #fff)`,
    `drop-shadow(0 -${px}px 0 #fff)`,
  ].join(" ");

  return { filter: sombras };
}

"use client";

import styles from "./DesignList.module.css";
import { SizeControl } from "./SizeControl";

export type DisenoEditor = {
  id: string;
  publicId: string;
  urlOriginal: string;
  urlSinFondo: string | null;
  sinFondo: boolean;
  anchoMm: number;
  altoMm: number;
  copias: number;
  estado: "listo" | "subiendo" | "recortando";
  aviso: string | null;
};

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

        return (
          <li key={diseno.id} className={styles.item}>
            <div className={styles.miniatura}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlVisible} alt="" className={styles.imagen} />
              {diseno.estado !== "listo" && (
                <span className={styles.estado}>
                  {diseno.estado === "subiendo" ? "Subiendo…" : "Quitando fondo…"}
                </span>
              )}
            </div>

            <div className={styles.controles}>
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

              <div className={styles.acciones}>
                {/* FR-002: acción explícita, nunca automática al subir. */}
                <button
                  type="button"
                  className={styles.accion}
                  disabled={diseno.estado !== "listo" || !diseno.publicId}
                  onClick={() =>
                    diseno.urlSinFondo
                      ? onCambiar(diseno.id, { sinFondo: !diseno.sinFondo })
                      : onQuitarFondo(diseno.id)
                  }
                >
                  {diseno.urlSinFondo
                    ? diseno.sinFondo
                      ? "Ver con fondo"
                      : "Ver sin fondo"
                    : "Quitar fondo"}
                </button>

                <button
                  type="button"
                  className={styles.accion}
                  onClick={() => onEliminar(diseno.id)}
                >
                  Quitar
                </button>
              </div>

              {/* FR-003: el fallo se cuenta, no bloquea. */}
              {diseno.aviso && <p className={styles.aviso}>{diseno.aviso}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

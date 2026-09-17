"use client";

import styles from "./Workbench.module.css";
import { SizeControl } from "./SizeControl";
import { estiloDiseno, BORDE_MAX_MM, type DisenoEditor } from "./diseno";
import {
  IconoBorde,
  IconoGirarDerecha,
  IconoGirarIzquierda,
  IconoPapelera,
  IconoQuitarFondo,
  IconoRecortar,
  IconoRetocar,
} from "./iconos";

// FR-034: la zona donde el cliente ve su imagen en grande y la trabaja
// antes de mandarla al pliego. Recortar o retocar sobre una miniatura es
// imposible; aquí la imagen manda y las herramientas la rodean.

const LADO_RENDER_PX = 420;

type Props = {
  diseno: DisenoEditor;
  /** true si aún no está en el pliego: cambia el botón y permite cancelar. */
  esNuevo: boolean;
  onCambiar: (cambios: Partial<DisenoEditor>) => void;
  onGirar: (sentido: -90 | 90) => void;
  onQuitarFondo: () => void;
  onEliminar: () => void;
  onListo: () => void;
};

export function Workbench({
  diseno,
  esNuevo,
  onCambiar,
  onGirar,
  onQuitarFondo,
  onEliminar,
  onListo,
}: Props) {
  const url = diseno.sinFondo && diseno.urlSinFondo ? diseno.urlSinFondo : diseno.urlOriginal;
  const ocupado = diseno.estado !== "listo";
  const recortado = diseno.sinFondo && Boolean(diseno.urlSinFondo);

  return (
    <section className={styles.mesa} aria-label="Zona de trabajo">
      <div className={styles.lienzo}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Tu diseño"
          className={styles.imagen}
          style={estiloDiseno(diseno, LADO_RENDER_PX)}
        />
        {ocupado && (
          <p className={styles.estado}>
            {diseno.estado === "subiendo" ? "Subiendo tu imagen…" : "Quitando el fondo…"}
          </p>
        )}
        <span className={`dato ${styles.medidaLienzo}`} aria-hidden="true">
          {diseno.anchoMm} × {diseno.altoMm} mm
        </span>
      </div>

      <div className={styles.herramientas} role="group" aria-label="Herramientas del diseño">
        <button
          type="button"
          className={`herramienta ${recortado ? "herramienta--activa" : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={recortado}
          onClick={() =>
            diseno.urlSinFondo ? onCambiar({ sinFondo: !diseno.sinFondo }) : onQuitarFondo()
          }
        >
          <IconoQuitarFondo />
          <span>Sin fondo</span>
        </button>

        <button
          type="button"
          className={`herramienta ${diseno.bordeMm > 0 ? "herramienta--activa" : ""}`}
          disabled={ocupado}
          aria-pressed={diseno.bordeMm > 0}
          onClick={() => onCambiar({ bordeMm: diseno.bordeMm > 0 ? 0 : 1.5 })}
        >
          <IconoBorde />
          <span>Borde</span>
        </button>

        {/* FR-035: girar en pasos de 90°. No se marcan como "puestas":
            son acciones que se acumulan, no interruptores. */}
        <button
          type="button"
          className="herramienta"
          disabled={ocupado}
          aria-label="Girar a la izquierda"
          onClick={() => onGirar(-90)}
        >
          <IconoGirarIzquierda />
          <span>Izquierda</span>
        </button>

        <button
          type="button"
          className="herramienta"
          disabled={ocupado}
          aria-label="Girar a la derecha"
          onClick={() => onGirar(90)}
        >
          <IconoGirarDerecha />
          <span>Derecha</span>
        </button>

        <button type="button" className="herramienta" disabled title="Próximamente">
          <IconoRecortar />
          <span>Recortar</span>
        </button>

        <button type="button" className="herramienta" disabled title="Próximamente">
          <IconoRetocar />
          <span>Retocar</span>
        </button>

        <button
          type="button"
          className={`herramienta herramienta--destructiva ${styles.aparte}`}
          onClick={onEliminar}
        >
          <IconoPapelera />
          <span>Quitar</span>
        </button>
      </div>

      <div className={styles.ajustes}>
        {/* El grosor solo aparece con el borde puesto: un control que no
            hace nada solo estorba. */}
        {diseno.bordeMm > 0 && (
          <label className={styles.campo}>
            Grosor del borde
            <span className={styles.fila}>
              <input
                type="range"
                min={0.5}
                max={BORDE_MAX_MM}
                step={0.5}
                value={diseno.bordeMm}
                onChange={(e) => onCambiar({ bordeMm: Number(e.target.value) })}
                className={styles.rango}
                aria-label="Grosor del borde blanco en milímetros"
              />
              <span className={`dato ${styles.valor}`}>{diseno.bordeMm} mm</span>
            </span>
          </label>
        )}

        <SizeControl
          anchoMm={diseno.anchoMm}
          onCambiar={(mm) => onCambiar({ anchoMm: mm, altoMm: mm })}
        />

        <label className={styles.campo}>
          Cuántos quieres
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={diseno.copias}
            onChange={(e) =>
              onCambiar({ copias: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })
            }
            className={`dato ${styles.inputNumero}`}
          />
        </label>
      </div>

      {/* FR-003: el fallo se cuenta, no bloquea. */}
      {diseno.aviso && <p className={styles.aviso}>{diseno.aviso}</p>}

      <button type="button" className={`boton ${styles.listo}`} onClick={onListo} disabled={ocupado}>
        {esNuevo ? "Añadir al pliego" : "Listo"}
      </button>
    </section>
  );
}

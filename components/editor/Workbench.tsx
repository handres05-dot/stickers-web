"use client";

import styles from "./Workbench.module.css";
import { ControlPasos } from "./ControlPasos";
import { estiloDiseno, BORDE_MAX_MM, BORDE_MIN_MM, type DisenoEditor } from "./diseno";
import {
  IconoBorde,
  IconoPapelera,
  IconoQuitarFondo,
  IconoRecortar,
  IconoRetocar,
} from "./iconos";

// FR-034: la zona donde el cliente ve su imagen en grande y la trabaja
// antes de mandarla al pliego. Recortar o retocar sobre una miniatura es
// imposible; aquí la imagen manda y las herramientas la rodean.

const LADO_RENDER_PX = 420;
export const TAMANO_MIN_MM = 20;
export const TAMANO_MAX_MM = 60;

type Props = {
  diseno: DisenoEditor;
  /** true si aún no está en el pliego: cambia el texto del botón final. */
  esNuevo: boolean;
  onCambiar: (cambios: Partial<DisenoEditor>) => void;
  onQuitarFondo: () => void;
  onEliminar: () => void;
  onListo: () => void;
};

export function Workbench({
  diseno,
  esNuevo,
  onCambiar,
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

      {/* Todas del mismo ancho y repartidas por igual: sin huecos sueltos. */}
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
          className="herramienta herramienta--destructiva"
          onClick={onEliminar}
        >
          <IconoPapelera />
          <span>Quitar</span>
        </button>
      </div>

      {/* Los tres ajustes comparten control: flechas y número. */}
      <div className={styles.ajustes}>
        <ControlPasos
          titulo="Tamaño"
          valor={diseno.anchoMm}
          unidad="mm"
          min={TAMANO_MIN_MM}
          max={TAMANO_MAX_MM}
          paso={5}
          etiquetaMenos="Más pequeño"
          etiquetaMas="Más grande"
          pista={`${TAMANO_MIN_MM}–${TAMANO_MAX_MM} mm de lado`}
          onCambiar={(mm) => onCambiar({ anchoMm: mm, altoMm: mm })}
        />

        <ControlPasos
          titulo="Cuántos quieres"
          valor={diseno.copias}
          min={1}
          max={200}
          paso={1}
          etiquetaMenos="Uno menos"
          etiquetaMas="Uno más"
          pista="copias de este diseño en la hoja"
          onCambiar={(copias) => onCambiar({ copias })}
        />

        {/* Solo cuando el borde está puesto: un control que no hace nada
            únicamente estorba. */}
        {diseno.bordeMm > 0 && (
          <ControlPasos
            titulo="Grosor del borde"
            valor={diseno.bordeMm}
            unidad="mm"
            min={BORDE_MIN_MM}
            max={BORDE_MAX_MM}
            paso={0.5}
            decimales={1}
            etiquetaMenos="Más fino"
            etiquetaMas="Más grueso"
            onCambiar={(bordeMm) => onCambiar({ bordeMm })}
          />
        )}
      </div>

      {/* FR-003: el fallo se cuenta, no bloquea. */}
      {diseno.aviso && <p className={styles.aviso}>{diseno.aviso}</p>}

      <button type="button" className={`boton ${styles.listo}`} onClick={onListo} disabled={ocupado}>
        {esNuevo ? "Añadir al pliego" : "Listo"}
      </button>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Workbench.module.css";
import { ControlPasos } from "./ControlPasos";
import {
  estiloDiseno,
  ladosDesde,
  rangoLado,
  urlVisible,
  BORDE_MAX_MM,
  BORDE_MIN_MM,
  type DisenoEditor,
} from "./diseno";
import {
  IconoBorde,
  IconoCuadros,
  IconoPapelera,
  IconoQuitarFondo,
  IconoRecortar,
  IconoRetocar,
  IconoSinMargenes,
} from "./iconos";

// FR-034: la zona donde el cliente ve su imagen en grande y la trabaja
// antes de mandarla al pliego. Recortar o retocar sobre una miniatura es
// imposible; aquí la imagen manda y las herramientas la rodean.

const LADO_RENDER_PX = 420;

type Props = {
  diseno: DisenoEditor;
  /** true si aún no está en el pliego: cambia el texto del botón final. */
  esNuevo: boolean;
  onCambiar: (cambios: Partial<DisenoEditor>) => void;
  onProporcion: (proporcion: number) => void;
  onHerramienta: (cambio: { sinFondo?: boolean; sinMargenes?: boolean }) => void;
  onEliminar: () => void;
  onListo: () => void;
};

export function Workbench({
  diseno,
  esNuevo,
  onCambiar,
  onProporcion,
  onHerramienta,
  onEliminar,
  onListo,
}: Props) {
  // Empieza encendido: nada más recortar, es cuando hace falta ver qué
  // quedó transparente.
  const [cuadros, setCuadros] = useState(true);
  const lienzoRef = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [caja, setCaja] = useState<{ w: number; h: number } | null>(null);

  // Hay que medir el hueco de verdad: el marco se dibuja encima de la
  // imagen tal como se ve, no de una caja teórica.
  useEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo) return;
    const observador = new ResizeObserver(([entrada]) =>
      setCaja({ w: entrada.contentRect.width, h: entrada.contentRect.height }),
    );
    observador.observe(lienzo);
    return () => observador.disconnect();
  }, []);

  // La imagen se dibuja con `contain`: se escala hasta tocar el lado que
  // antes se quede corto, y queda centrada.
  const recuadro = (() => {
    if (!natural || !caja || natural.w === 0 || natural.h === 0) return null;
    const escala = Math.min(caja.w / natural.w, caja.h / natural.h);
    const w = natural.w * escala;
    const h = natural.h * escala;
    return { left: (caja.w - w) / 2, top: (caja.h - h) / 2, width: w, height: h };
  })();
  const url = urlVisible(diseno);
  const ocupado = diseno.estado !== "listo";
  const rangoAncho = rangoLado(diseno.proporcion, "ancho");
  const rangoAlto = rangoLado(diseno.proporcion, "alto");

  return (
    <section className={styles.mesa} aria-label="Zona de trabajo">
      <div className={`${styles.lienzo} ${cuadros ? styles.conCuadros : ""}`}>
        {/* Imagen y marco comparten este contenedor, así que comparten
            origen de coordenadas y no se descuadran. */}
        <div ref={lienzoRef} className={styles.area}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Tu diseño"
          className={styles.imagen}
          style={estiloDiseno(diseno, LADO_RENDER_PX)}
          // La proporción se mide de la imagen que se está viendo: quitar
          // el fondo o los márgenes cambia la silueta y con ella la forma
          // de la pieza (FR-007).
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            setNatural({ w: naturalWidth, h: naturalHeight });
            onProporcion(naturalWidth / naturalHeight);
          }}
        />

        {/* El marco se coloca justo encima de la imagen tal como se está
            viendo, calculado de su tamaño real. Así las cotas marcan
            siempre hasta donde llega el dibujo (FR-036). */}
        {recuadro && (
          <div className={styles.marco} style={recuadro} aria-hidden="true">
            <span className={styles.cotaAncho}>
              <span className={`dato ${styles.cotaTexto}`}>{diseno.anchoMm} mm</span>
            </span>
            <span className={styles.cotaAlto}>
              <span className={`dato ${styles.cotaTexto}`}>{diseno.altoMm} mm</span>
            </span>
          </div>
        )}
        </div>

        {ocupado && (
          <p className={styles.estado}>
            {diseno.estado === "subiendo" ? "Subiendo tu imagen…" : "Aplicando el cambio…"}
          </p>
        )}
      </div>

      {/* Todas del mismo ancho y repartidas por igual: sin huecos sueltos. */}
      <div className={styles.herramientas} role="group" aria-label="Herramientas del diseño">
        <button
          type="button"
          className={`herramienta ${diseno.sinFondo ? "herramienta--activa" : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={diseno.sinFondo}
          onClick={() => onHerramienta({ sinFondo: !diseno.sinFondo })}
        >
          <IconoQuitarFondo />
          <span>Sin fondo</span>
        </button>

        {/* FR-037: quita el margen vacío para que el dibujo ocupe de
            verdad los milímetros que marcan las cotas. */}
        <button
          type="button"
          className={`herramienta ${diseno.sinMargenes ? "herramienta--activa" : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={diseno.sinMargenes}
          onClick={() => onHerramienta({ sinMargenes: !diseno.sinMargenes })}
        >
          <IconoSinMargenes />
          <span>Sin márgenes</span>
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

        {/* FR-036: ayuda de vista. Muestra u oculta el cuadriculado que
            distingue lo transparente de lo blanco. No se imprime. */}
        <button
          type="button"
          className={`herramienta ${cuadros ? "herramienta--activa" : ""}`}
          aria-pressed={cuadros}
          onClick={() => setCuadros((v) => !v)}
        >
          <IconoCuadros />
          <span>Transparencia</span>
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
        {/* FR-007: los dos lados van enlazados por la proporción del
            dibujo. Se toca uno y el otro sigue solo. */}
        <ControlPasos
          titulo="Ancho"
          valor={diseno.anchoMm}
          unidad="mm"
          min={rangoAncho.min}
          max={rangoAncho.max}
          paso={1}
          etiquetaMenos="Más estrecho"
          etiquetaMas="Más ancho"
          onCambiar={(mm) => onCambiar(ladosDesde(mm, "ancho", diseno.proporcion))}
        />

        <ControlPasos
          titulo="Alto"
          valor={diseno.altoMm}
          unidad="mm"
          min={rangoAlto.min}
          max={rangoAlto.max}
          paso={1}
          etiquetaMenos="Más bajo"
          etiquetaMas="Más alto"
          onCambiar={(mm) => onCambiar(ladosDesde(mm, "alto", diseno.proporcion))}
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

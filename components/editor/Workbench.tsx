"use client";

import { yaSinFondo } from "@/lib/images/urls";

import { MAX_COPIAS_DISENO } from "@/lib/piezas/limites";
import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { useEffect, useRef, useState } from "react";
import styles from "./Workbench.module.css";
import { ControlPasos } from "./ControlPasos";
import { recuadroContenido, type Medida } from "@/lib/retoque/lienzo";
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
  /** Abre la goma de borrar a mano (FR-031). */
  onRetocar: () => void;
  onEliminar: () => void;
  onListo: () => void;
};

export function Workbench({
  diseno,
  esNuevo,
  onCambiar,
  onProporcion,
  onHerramienta,
  onRetocar,
  onEliminar,
  onListo,
}: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
  const lienzoRef = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<Medida | null>(null);
  const [caja, setCaja] = useState<Medida | null>(null);

  // Hay que medir el hueco de verdad: el marco se dibuja encima de la
  // imagen tal como se ve, no de una caja teórica.
  useEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo) return;
    const observador = new ResizeObserver(([entrada]) =>
      setCaja({ ancho: entrada.contentRect.width, alto: entrada.contentRect.height }),
    );
    observador.observe(lienzo);
    return () => observador.disconnect();
  }, []);

  // La imagen se dibuja con `contain`: se escala hasta tocar el lado que
  // antes se quede corto y queda centrada. La cuenta está en lib/retoque,
  // con sus pruebas, porque de ella depende que las cotas caigan justo
  // sobre el dibujo.
  const encaje = natural && caja ? recuadroContenido(caja, natural) : null;
  const recuadro = encaje
    ? {
        left: encaje.izquierda,
        top: encaje.arriba,
        width: encaje.ancho,
        height: encaje.alto,
      }
    : null;
  const url = urlVisible(diseno);
  const ocupado = diseno.estado !== "listo";
  // Retocada con la goma. Un recorte (de la IA del navegador o la limpieza
  // de restos) también guarda la original, pero no es un retoque: con él,
  // "Sin fondo" tiene que poder quitarse para volver a la imagen subida.
  const retocada = diseno.publicIdOriginal !== null && !yaSinFondo(diseno.publicId);
  const rangoAncho = rangoLado(diseno.proporcion, "ancho");
  const rangoAlto = rangoLado(diseno.proporcion, "alto");

  return (
    <section className={styles.mesa} aria-label="Zona de trabajo">
      {/* El cuadriculado va siempre puesto: aquí es donde el cliente
          juzga su recorte, y sin él no se distingue lo transparente de
          lo blanco. */}
      <div className={`${styles.lienzo} ${styles.conCuadros}`}>
        {/* Imagen y marco comparten este contenedor, así que comparten
            origen de coordenadas y no se descuadran. */}
        <div ref={lienzoRef} className={styles.area}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={t.tuDiseno}
          className={styles.imagen}
          style={estiloDiseno(diseno, LADO_RENDER_PX)}
          // La proporción se mide de la imagen que se está viendo: quitar
          // el fondo o los márgenes cambia la silueta y con ella la forma
          // de la pieza (FR-007).
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            setNatural({ ancho: naturalWidth, alto: naturalHeight });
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
            {diseno.estado === "subiendo" ? t.subiendo : t.aplicando}
          </p>
        )}
      </div>

      {/* Todas del mismo ancho y repartidas por igual: sin huecos sueltos. */}
      <div className={styles.herramientas} role="group" aria-label={t.herramientas}>
        <button
          type="button"
          className={`herramienta ${diseno.sinFondo ? "herramienta--activa" : ""}`}
          // Con la imagen ya retocada el fondo está quitado dentro del
          // archivo: volver a pasarle el quitafondos costaría cuota para
          // no cambiar nada.
          disabled={ocupado || !diseno.publicId || retocada}
          aria-pressed={diseno.sinFondo}
          onClick={() => onHerramienta({ sinFondo: !diseno.sinFondo })}
        >
          <IconoQuitarFondo />
          <span>{t.sinFondo}</span>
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
          <span>{t.sinMargenes}</span>
        </button>

        <button
          type="button"
          className={`herramienta ${diseno.bordeMm > 0 ? "herramienta--activa" : ""}`}
          disabled={ocupado}
          aria-pressed={diseno.bordeMm > 0}
          onClick={() => onCambiar({ bordeMm: diseno.bordeMm > 0 ? 0 : 1.5 })}
        >
          <IconoBorde />
          <span>{t.borde}</span>
        </button>

        <button type="button" className="herramienta" disabled title={t.proximamente}>
          <IconoRecortar />
          <span>{t.recortar}</span>
        </button>

        {/* FR-031: el recorte automático falla a veces y deja medio
            dibujo. Aquí se arregla a mano, que es la única salida cuando
            la máquina se equivoca. */}
        <button
          type="button"
          className={`herramienta ${retocada ? "herramienta--activa" : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={retocada}
          onClick={onRetocar}
        >
          <IconoRetocar />
          <span>{t.retocar}</span>
        </button>

        <button
          type="button"
          className="herramienta herramienta--destructiva"
          onClick={onEliminar}
        >
          <IconoPapelera />
          <span>{t.quitar}</span>
        </button>
      </div>

      {/* Los tres ajustes comparten control: flechas y número. */}
      <div className={styles.ajustes}>
        {/* FR-007: los dos lados van enlazados por la proporción del
            dibujo. Se toca uno y el otro sigue solo. */}
        <ControlPasos
          titulo={t.ancho}
          valor={diseno.anchoMm}
          unidad="mm"
          min={rangoAncho.min}
          max={rangoAncho.max}
          paso={1}
          etiquetaMenos={t.menosAncho}
          etiquetaMas={t.masAncho}
          onCambiar={(mm) => onCambiar(ladosDesde(mm, "ancho", diseno.proporcion))}
        />

        <ControlPasos
          titulo={t.alto}
          valor={diseno.altoMm}
          unidad="mm"
          min={rangoAlto.min}
          max={rangoAlto.max}
          paso={1}
          etiquetaMenos={t.menosAlto}
          etiquetaMas={t.masAlto}
          onCambiar={(mm) => onCambiar(ladosDesde(mm, "alto", diseno.proporcion))}
        />

        <ControlPasos
          titulo={t.copias}
          valor={diseno.copias}
          min={1}
          max={MAX_COPIAS_DISENO}
          paso={1}
          etiquetaMenos={t.menosCopias}
          etiquetaMas={t.masCopias}
          onCambiar={(copias) => onCambiar({ copias })}
        />

        {/* Solo cuando el borde está puesto: un control que no hace nada
            únicamente estorba. */}
        {diseno.bordeMm > 0 && (
          <ControlPasos
            titulo={t.grosorBorde}
            valor={diseno.bordeMm}
            unidad="mm"
            min={BORDE_MIN_MM}
            max={BORDE_MAX_MM}
            paso={0.5}
            decimales={1}
            etiquetaMenos={t.bordeFino}
            etiquetaMas={t.bordeGrueso}
            onCambiar={(bordeMm) => onCambiar({ bordeMm })}
          />
        )}
      </div>

      {/* La goma es destructiva: lo borrado va cocido dentro de la imagen
          nueva. Decirlo aquí evita que el cliente busque el fondo quitado
          en un botón que ya no le responde. */}
      {retocada && (
        <p className={styles.aviso}>
          {t.retocadaAviso}
        </p>
      )}

      {/* FR-003: el fallo se cuenta, no bloquea. */}
      {diseno.aviso && <p className={styles.aviso}>{diseno.aviso}</p>}

      <button type="button" className={`boton ${styles.listo}`} onClick={onListo} disabled={ocupado}>
        {esNuevo ? t.anadirAlPliego : t.listo}
      </button>
    </section>
  );
}

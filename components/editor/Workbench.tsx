"use client";

import { yaSinFondo } from "@/lib/images/urls";

import { MAX_COPIAS_DISENO } from "@/lib/piezas/limites";
import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { useEffect, useRef, useState } from "react";
import styles from "./Workbench.module.css";
import { ControlPasos } from "./ControlPasos";
import { StickerTrabajando } from "./StickerTrabajando";
import { recuadroContenido, type Medida } from "@/lib/retoque/lienzo";
import {
  estiloDiseno,
  ladosDesde,
  rangoLado,
  urlVisible,
  NIVEL_BORDE_INICIAL,
  COLORES_BORDE,
  type DisenoEditor,
} from "./diseno";
import {
  IconoBorde,
  IconoPapelera,
  IconoQuitarFondo,
  IconoRecortar,
  IconoRetocar,
  IconoVarita,
  IconoSinMargenes,
} from "./iconos";

// FR-034: la zona donde el cliente ve su imagen en grande y la trabaja
// antes de mandarla al pliego. Recortar o retocar sobre una miniatura es
// imposible; aquí la imagen manda y las herramientas la rodean.

const COLORES = Object.entries(COLORES_BORDE) as [keyof typeof COLORES_BORDE, string][];

type Props = {
  diseno: DisenoEditor;
  /** true si aún no está en el pliego: cambia el texto del botón final. */
  esNuevo: boolean;
  onCambiar: (cambios: Partial<DisenoEditor>) => void;
  onProporcion: (proporcion: number) => void;
  onHerramienta: (cambio: { sinFondo?: boolean; sinMargenes?: boolean }) => void;
  /** Saca el cartel que confirma lo que acaba de elegir el cliente. */
  onElegir: (texto: string, destacado: string) => void;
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
  onElegir,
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
          // El borde se dibuja en proporción al ancho con el que de verdad
          // se ve la imagen. Con un ancho fijo de 420 px, en un móvil
          // (unos 280 px) salía casi la mitad más grueso que en el papel.
          style={estiloDiseno(diseno, encaje?.ancho ?? 0)}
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
            <StickerTrabajando />
            <span>{diseno.estado === "subiendo" ? t.subiendo : t.aplicando}</span>
          </p>
        )}
      </div>

      {/* Todas del mismo ancho y repartidas por igual: sin huecos sueltos. */}
      <div className={styles.herramientas} role="group" aria-label={t.herramientas}>
        <button
          type="button"
          className={`${styles.util} ${diseno.sinFondo ? styles.utilActiva : ""}`}
          // Con la imagen ya retocada el fondo está quitado dentro del
          // archivo: volver a pasarle el quitafondos costaría cuota para
          // no cambiar nada.
          disabled={ocupado || !diseno.publicId || retocada}
          aria-pressed={diseno.sinFondo}
          onClick={() => {
            onHerramienta({ sinFondo: !diseno.sinFondo });
            onElegir(
              diseno.sinFondo ? t.carteles.sinFondoQuitado : t.carteles.sinFondoPuesto,
              t.carteles.elFondo,
            );
          }}
        >
          <IconoQuitarFondo />
          <span>{t.sinFondo}</span>
        </button>

        {/* FR-037: quita el margen vacío para que el dibujo ocupe de
            verdad los milímetros que marcan las cotas. */}
        <button
          type="button"
          className={`${styles.util} ${diseno.sinMargenes ? styles.utilActiva : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={diseno.sinMargenes}
          onClick={() => {
            onHerramienta({ sinMargenes: !diseno.sinMargenes });
            onElegir(
              diseno.sinMargenes ? t.carteles.sinMargenesQuitado : t.carteles.sinMargenesPuesto,
              t.carteles.losMargenes,
            );
          }}
        >
          <IconoSinMargenes />
          <span>{t.sinMargenes}</span>
        </button>

        <button
          type="button"
          className={`${styles.util} ${diseno.bordeMm > 0 ? styles.utilActiva : ""}`}
          disabled={ocupado}
          aria-pressed={diseno.bordeMm > 0}
          onClick={() => {
            const poner = diseno.bordeNivel === null;
            onCambiar({ bordeNivel: poner ? NIVEL_BORDE_INICIAL : null });
            onElegir(
              poner ? t.carteles.bordePuesto : t.carteles.bordeQuitado,
              t.carteles.elBorde,
            );
          }}
        >
          <IconoBorde />
          <span>{t.borde}</span>
        </button>

        {/* FR-031a: la varita vive dentro de Retocar, pero tiene que
            verse desde fuera. Julio la buscó aquí el 29-11-2026 y no la
            encontró: una herramienta que hay que adivinar no existe. */}
        <button
          type="button"
          className={styles.util}
          disabled={ocupado || !diseno.publicId}
          onClick={onRetocar}
        >
          <IconoVarita />
          <span>{t.varita}</span>
        </button>

        <button type="button" className={styles.util} disabled title={t.proximamente}>
          <IconoRecortar />
          <span>{t.recortar}</span>
        </button>

        {/* FR-031: el recorte automático falla a veces y deja medio
            dibujo. Aquí se arregla a mano, que es la única salida cuando
            la máquina se equivoca. */}
        <button
          type="button"
          className={`${styles.util} ${retocada ? styles.utilActiva : ""}`}
          disabled={ocupado || !diseno.publicId}
          aria-pressed={retocada}
          onClick={onRetocar}
        >
          <IconoRetocar />
          <span>{t.retocar}</span>
        </button>

        <button
          type="button"
          className={`${styles.util} ${styles.utilQuitar}`}
          onClick={onEliminar}
        >
          <IconoPapelera />
          <span>{t.quitar}</span>
        </button>
      </div>

      {/* Todo lo que no es la imagen ni las herramientas: medidas, borde,
          avisos y el botón de salida. En móvil no es nada (`display:
          contents`); en ordenador ancho es la columna de la derecha, al
          lado de la imagen, en vez de una pila debajo. */}
      <div className={styles.controles}>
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

      </div>

      {/* Solo cuando el borde está puesto: un control que no hace nada
          únicamente estorba. Tres niveles en vez de milímetros: el grosor
          sale proporcional a la pieza y se ajusta solo al cambiar la
          medida (FR-029). */}
      {diseno.bordeNivel !== null && (
        <fieldset className={styles.grosor}>
          <legend className={styles.grosorTitulo}>{t.grosorBorde}</legend>
          <div className={styles.grosorOpciones}>
            {t.nivelesBorde.map((nombre, nivel) => (
              <label
                key={nombre}
                className={`${styles.grosorOpcion} ${
                  diseno.bordeNivel === nivel ? styles.grosorOpcionActiva : ""
                }`}
              >
                <input
                  type="radio"
                  name="grosor-borde"
                  checked={diseno.bordeNivel === nivel}
                  onChange={() => {
                    onCambiar({ bordeNivel: nivel });
                    onElegir(
                      t.carteles.borde,
                      `${t.coloresBorde[diseno.bordeColor].toLowerCase()} ${nombre.toLowerCase()}`,
                    );
                  }}
                  className={styles.inputOculto}
                />
                {nombre}
              </label>
            ))}
          </div>

          {/* El color va con el grosor: son las dos únicas cosas que el
              cliente elige del borde. Pocos colores y de tinta plena: un
              color suelto casi nunca sale igual impreso. */}
          <div className={styles.colores} role="group" aria-label={t.colorBorde}>
            {COLORES.map(([clave, hex]) => (
              <label
                key={clave}
                className={`${styles.color} ${
                  diseno.bordeColor === clave ? styles.colorActivo : ""
                }`}
                style={{ ["--muestra" as string]: `#${hex}` }}
                title={t.coloresBorde[clave]}
              >
                <input
                  type="radio"
                  name="color-borde"
                  checked={diseno.bordeColor === clave}
                  onChange={() => {
                    onCambiar({ bordeColor: clave });
                    onElegir(
                      t.carteles.borde,
                      `${t.coloresBorde[clave].toLowerCase()} ${
                        t.nivelesBorde[diseno.bordeNivel ?? 0].toLowerCase()
                      }`,
                    );
                  }}
                  className={styles.inputOculto}
                />
                <span className={styles.soloLectores}>{t.coloresBorde[clave]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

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
      </div>
    </section>
  );
}

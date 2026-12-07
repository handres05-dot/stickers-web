"use client";

import { useState } from "react";
import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { AREA_UTIL, HOJA_SRA3, MARGENES_MM } from "@/lib/packing";
import { MARCA_INSERCION_MM, MARCA_LARGO_MM } from "@/lib/production/marcas";
import { TAMANO_MAXIMO_BYTES } from "@/lib/images/upload";
import styles from "./HojaVacia.module.css";

/**
 * Lo primero que ve el cliente en el editor: la hoja todavía vacía.
 *
 * Antes era una hoja en blanco con "Tu pliego aparecerá aquí" y nada más.
 * Ahora la zona imprimible entera es la zona de soltar, con las marcas de
 * registro del plóter a escala y los tres pasos de lo que va a pasar con
 * la imagen. Todas las medidas salen de las constantes de producción: ni
 * un número escrito a mano, para que la vista no se separe nunca de lo que
 * se imprime de verdad.
 */
export function HojaVacia({ onArchivos }: { onArchivos?: (archivos: FileList) => void }) {
  const t = TEXTOS_EDITOR[useIdioma()];
  const [arrastrando, setArrastrando] = useState(false);

  const enX = (mm: number) => `${(mm / HOJA_SRA3.anchoMm) * 100}%`;
  const enY = (mm: number) => `${(mm / HOJA_SRA3.altoMm) * 100}%`;
  const megas = Math.round(TAMANO_MAXIMO_BYTES / 1024 / 1024);

  return (
    <div className={styles.todo}>
      <Marcas enX={enX} enY={enY} />

      {/* Toda la zona imprimible es el sitio donde se suelta la imagen, y
          pulsar en cualquier parte de ella también abre el selector. Quien
          va con el teclado usa el botón de dentro, que es el `label` del
          input de siempre. */}
      <div
        className={`${styles.zona} ${arrastrando ? styles.soltando : ""}`}
        style={{
          left: enX(MARGENES_MM.izquierda),
          right: enX(MARGENES_MM.derecha),
          top: enY(MARGENES_MM.arriba),
          bottom: enY(MARGENES_MM.abajo),
        }}
        onDragOver={(e) => {
          if (!onArchivos) return;
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          if (!onArchivos) return;
          e.preventDefault();
          setArrastrando(false);
          onArchivos(e.dataTransfer.files);
        }}
        onClick={(e) => {
          // El botón de dentro ya abre el selector por su cuenta: sin esto
          // se abriría dos veces al pulsarlo.
          if ((e.target as Element).closest("label")) return;
          document.getElementById("subir-diseno")?.click();
        }}
      >
        <span className={styles.tarjeta}>
          <IconoSubir />
          <span className={styles.titulo}>{t.vacioTitulo}</span>
          {/* El botón vive aquí dentro, no flotando encima de la hoja
              (Julio, 7-12-2026). Es el `label` del input de siempre. */}
          <label htmlFor="subir-diseno" className={`boton ${styles.boton}`}>
            {t.subirPrimera}
          </label>
          <span className={styles.ayuda}>{t.vacioFormatos(megas)}</span>
          <span className={styles.pasos}>
            {t.vacioPasos.map((paso, i) => (
              <span key={paso} className={styles.paso}>
                <span className={`dato ${styles.pasoNumero}`}>{i + 1}</span>
                <span>{paso}</span>
              </span>
            ))}
          </span>
        </span>
      </div>

      <span className={`dato ${styles.medida}`} aria-hidden="true">
        {t.vacioZona(AREA_UTIL.anchoMm, AREA_UTIL.altoMm)}
      </span>
    </div>
  );
}

/**
 * Las cuatro marcas de registro de la Cameo, a escala: una L en cada
 * esquina, con el vértice hacia la esquina del papel. Aquí son adorno
 * honesto — las de verdad las pone Studio (lib/production/marcas.ts).
 */
function Marcas({ enX, enY }: { enX: (mm: number) => string; enY: (mm: number) => string }) {
  const lado = { width: enX(MARCA_LARGO_MM), height: enY(MARCA_LARGO_MM) };
  const x = enX(MARCA_INSERCION_MM);
  const y = enY(MARCA_INSERCION_MM);
  const trazo = "1.5px solid var(--trazo)";

  return (
    <>
      <span
        className={styles.marca}
        aria-hidden="true"
        style={{ ...lado, left: x, top: y, borderLeft: trazo, borderTop: trazo }}
      />
      <span
        className={styles.marca}
        aria-hidden="true"
        style={{ ...lado, right: x, top: y, borderRight: trazo, borderTop: trazo }}
      />
      <span
        className={styles.marca}
        aria-hidden="true"
        style={{ ...lado, left: x, bottom: y, borderLeft: trazo, borderBottom: trazo }}
      />
      <span
        className={styles.marca}
        aria-hidden="true"
        style={{ ...lado, right: x, bottom: y, borderRight: trazo, borderBottom: trazo }}
      />
    </>
  );
}

function IconoSubir() {
  return (
    <svg className={styles.icono} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 15.5 v2.5 a2 2 0 0 0 2 2 h12 a2 2 0 0 0 2-2 v-2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 15.5 V4 M7.5 8.5 L12 4 L16.5 8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

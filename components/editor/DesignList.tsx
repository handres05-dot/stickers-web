"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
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
  /** Lo que vale un juego de hojas entero, antes de las copias del pliego. */
  precioJuegoCents: number;
  /** Stickers de ese juego: sirve para repartir el precio entre los diseños. */
  stickersEnElJuego: number;
  /** Material elegido; null mientras el cliente no lo ha escogido. */
  acabado: string | null;
  onEditar: (id: string) => void;
};

export function DesignList({
  disenos,
  colocadasPorDiseno,
  precioJuegoCents,
  stickersEnElJuego,
  acabado,
  onEditar,
}: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
  if (disenos.length === 0) return null;

  // El precio va por hoja, no por sticker, así que un diseño suelto no tiene
  // precio propio: lo que se enseña es la parte que le toca de la hoja, a
  // reparto por número de copias. Es la reparto natural —todas las piezas de
  // una hoja cuestan lo mismo de producir— y sirve para ver de un vistazo qué
  // se está llevando el sitio. El total del pliego se calcula aparte y no sale
  // de sumar estas partes, así que un céntimo de redondeo aquí no descuadra
  // nada.
  const parteDelPrecio = (colocadas: number) =>
    stickersEnElJuego === 0
      ? 0
      : Math.round((precioJuegoCents * colocadas) / stickersEnElJuego);

  return (
    <ul className={styles.lista} aria-label={t.disenosEnPliego}>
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
                {t.copia(colocadas)}
                {/* Sin material todavía no hay precio: un «0,00 €» parecería
                    que sale gratis. */}
                {acabado && (
                  <>
                    <span className={styles.separador}>·</span>
                    <span className="dato">{formatearEuros(parteDelPrecio(colocadas))}</span>
                  </>
                )}
              </p>

              {/* Si no cabe todo lo pedido hay que decirlo aquí, junto al
                  número, y no solo en un aviso general. */}
              {faltan > 0 && (
                <p className={styles.noCaben}>
                  {t.noCaben(faltan, diseno.copias)}
                </p>
              )}

              <p className={styles.etiquetas}>
                {acabado && <span className={`${styles.etiqueta} ${styles.material}`}>{acabado}</span>}
                {diseno.sinFondo && <span className={styles.etiqueta}>{t.etiquetaSinFondo}</span>}
                {diseno.sinMargenes && <span className={styles.etiqueta}>{t.etiquetaSinMargenes}</span>}
                {diseno.bordeMm > 0 && (
                  <span className={styles.etiqueta}>{t.etiquetaBorde(diseno.bordeMm, t.coloresBorde[diseno.bordeColor])}</span>
                )}
              </p>
            </div>

            <button type="button" className={styles.editar} onClick={() => onEditar(diseno.id)}>
              {t.editar}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

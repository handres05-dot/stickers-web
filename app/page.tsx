import Link from "next/link";
import styles from "./page.module.css";
import { acabadosActivos, precioDesdeCents } from "@/lib/catalog";
import { formatearEuros } from "@/lib/money";
import { precioPorCopiaSegunTramos } from "@/lib/pricing";
import { SheetMock } from "@/components/SheetMock";

/**
 * Los precios salen del panel, así que esta página no se puede hornear.
 *
 * Sin esto, Next la genera una sola vez al construir y deja los importes
 * pegados al HTML: cambiar un precio en el panel no cambiaría lo que ve el
 * cliente hasta el siguiente despliegue. En desarrollo no se nota, porque
 * ahí nada se hornea; solo aparece una vez publicada.
 */
export const dynamic = "force-dynamic";

// Compra por impulso desde el móvil: la llamada a la acción aparece antes
// de hacer scroll y se repite al final. Nada de página larga de marketing.
export default async function Home() {
  const acabados = await acabadosActivos();
  const desde = await precioDesdeCents();

  return (
    <>
      <section className={`contenedor ${styles.hero}`}>
        <div className={styles.heroTexto}>
          <p className={styles.etiqueta}>Pliego grande · impreso en España</p>
          <h1>
            Tus dibujos,
            <br />
            <span className={styles.resaltado}>hechos stickers.</span>
          </h1>
          <p className={styles.entradilla}>
            Sube tus imágenes, quítales el fondo de un toque y llena una hoja
            entera. Para el portátil, el móvil, la botella o lo que se te
            ocurra.
          </p>
          <div className={styles.acciones}>
            <Link href="/acabados" className="boton">
              Crear mis stickers
            </Link>
            {desde !== null && (
              <span className={`dato ${styles.desde}`}>
                desde {formatearEuros(desde)} por sticker
              </span>
            )}
          </div>
        </div>

        <SheetMock />
      </section>

      <section className={`contenedor ${styles.pasos}`}>
        <h2>Tres pasos y ya</h2>
        <ol className={styles.listaPasos}>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>1</span>
            <h3>Sube lo que quieras</h3>
            <p>Una foto, un dibujo, varios distintos. Todos caben en la misma hoja.</p>
          </li>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>2</span>
            <h3>Quita el fondo</h3>
            <p>Un toque y tu dibujo queda recortado, listo para pegar.</p>
          </li>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>3</span>
            <h3>Llenamos el pliego</h3>
            <p>Eliges tamaño y cuántos quieres; nosotros aprovechamos la hoja entera.</p>
          </li>
        </ol>
      </section>

      <section className={`contenedor ${styles.acabados}`}>
        <h2>Elige tu acabado</h2>
        <ul className={styles.listaAcabados}>
          {acabados.map((acabado) => (
            <li key={acabado.id} className={`tarjeta ${styles.acabado}`}>
              <span className={styles.acabadoNombre}>{acabado.nombre}</span>
              <span className={`dato ${styles.acabadoPrecio}`}>
                {formatearEuros(precioPorCopiaSegunTramos(acabado.tramos, 1))}
                <small> / copia</small>
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.cierre}>
          <Link href="/acabados" className="boton">
            Empezar ahora
          </Link>
        </div>
      </section>
    </>
  );
}

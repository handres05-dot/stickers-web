import Link from "next/link";
import styles from "./page.module.css";
import { acabadosActivos } from "@/lib/catalog";
import { formatearEuros } from "@/lib/money";
import { SheetMock } from "@/components/SheetMock";

export default async function Home() {
  const acabados = await acabadosActivos();

  return (
    <>
      <section className={styles.hero}>
        <div className={`contenedor ${styles.heroInterior}`}>
          <div>
            <p className={styles.sobretitulo}>Pliego A3 · impreso en España</p>
            <h1>
              Tus diseños, <span className={styles.subrayado}>llenando una hoja</span> de
              stickers.
            </h1>
            <p className={styles.entradilla}>
              Sube una imagen o varias, quítales el fondo de un clic y colócalas en
              un pliego A3. Nosotros las acomodamos para que quepan todas las que
              se pueda, y te lo imprimimos con el acabado que elijas.
            </p>
            <div className={styles.acciones}>
              <Link href="/acabados" className="boton">
                Crear mis stickers
              </Link>
              <span className={`dato ${styles.precioDesde}`}>
                desde {acabados[0] ? formatearEuros(acabados[0].precioPorCopiaCents) : "—"} por
                sticker
              </span>
            </div>
          </div>

          <SheetMock />
        </div>
      </section>

      <section className={`contenedor ${styles.pasos}`}>
        <h2>Cómo funciona</h2>
        <ol className={styles.listaPasos}>
          <li>
            <span className={`dato ${styles.numero}`}>01</span>
            <h3>Sube tus diseños</h3>
            <p>
              Una foto, un dibujo, un logo. Puedes subir varios distintos y que
              convivan en la misma hoja.
            </p>
          </li>
          <li>
            <span className={`dato ${styles.numero}`}>02</span>
            <h3>Quita el fondo</h3>
            <p>
              Un botón y la pieza queda recortada. Si no te convence, sigues con
              tu imagen original.
            </p>
          </li>
          <li>
            <span className={`dato ${styles.numero}`}>03</span>
            <h3>Llenamos el pliego</h3>
            <p>
              Eliges el tamaño y cuántas copias quieres de cada uno; nosotros las
              acomodamos para aprovechar la hoja entera.
            </p>
          </li>
        </ol>
      </section>

      <section className={`contenedor ${styles.acabados}`}>
        <h2>Acabados</h2>
        <ul className={styles.listaAcabados}>
          {acabados.map((acabado) => (
            <li key={acabado.id} className={styles.acabado}>
              <span className={styles.acabadoNombre}>{acabado.nombre}</span>
              <span className={`dato ${styles.acabadoPrecio}`}>
                {formatearEuros(acabado.precioPorCopiaCents)}
                <small> / copia</small>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

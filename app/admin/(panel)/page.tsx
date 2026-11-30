import Link from "next/link";
import {
  colaDeTrabajo,
  conteoPorEstado,
  NOMBRE_ESTADO,
  ocultarSinPagar,
} from "@/lib/admin/pedidos";
import { FichaPedido } from "@/components/admin/FichaPedido";
import { formatearEuros } from "@/lib/money";
import styles from "./page.module.css";

/**
 * La pantalla de trabajo.
 *
 * No es un informe: es la lista de lo que hay que hacer, en el orden en que
 * hay que hacerlo. Lo primero que se ve es el pedido más antiguo sin
 * imprimir, con su hoja y su botón. Los números del negocio están, pero
 * debajo: son para revisar de vez en cuando, no para trabajar con ellos.
 */
export default async function PanelHoy() {
  const [porImprimir, imprimiendo, conteo] = await Promise.all([
    colaDeTrabajo("pagado"),
    colaDeTrabajo("en_produccion"),
    conteoPorEstado(),
  ]);

  const enElTaller = [...porImprimir, ...imprimiendo];
  const cobrado = enElTaller.reduce((total, p) => total + p.resumen.totalCents, 0);
  const cuesta = enElTaller.reduce((total, p) => total + p.costeCents, 0);
  const tarde = enElTaller.filter((p) => p.conRetraso).length;

  return (
    <>
      <header className={styles.cabecera}>
        <h1 className={styles.titulo}>Hoy</h1>
        <p className={styles.fecha}>{hoyEnLetras()}</p>
      </header>

      {tarde > 0 && (
        <p className={styles.alarma}>
          <strong>
            {tarde} {tarde === 1 ? "pedido va tarde" : "pedidos van tarde"}.
          </strong>{" "}
          Están marcados en rojo, los primeros de la lista.
        </p>
      )}

      <section aria-labelledby="por-imprimir" className={styles.seccion}>
        <h2 id="por-imprimir" className={styles.seccionTitulo}>
          Por imprimir
          <span className={`dato ${styles.cuenta}`}>{porImprimir.length}</span>
        </h2>

        {porImprimir.length === 0 ? (
          <p className={`tarjeta ${styles.vacio}`}>
            Nada esperando. Cuando alguien pague, su pedido aparecerá aquí con su hoja lista
            para imprimir.
          </p>
        ) : (
          <div className={styles.cola}>
            {porImprimir.map((detalle) => (
              <FichaPedido key={detalle.resumen.codigo} detalle={detalle} />
            ))}
          </div>
        )}
      </section>

      {imprimiendo.length > 0 && (
        <section aria-labelledby="imprimiendo" className={styles.seccion}>
          <h2 id="imprimiendo" className={styles.seccionTitulo}>
            Imprimiendo
            <span className={`dato ${styles.cuenta}`}>{imprimiendo.length}</span>
          </h2>

          <div className={styles.cola}>
            {imprimiendo.map((detalle) => (
              <FichaPedido key={detalle.resumen.codigo} detalle={detalle} />
            ))}
          </div>
        </section>
      )}

      {/* FR-040. Aquí abajo y en una línea: mirar el margen es una tarea de
          revisar, no de trabajar, y no debe competir con la cola. */}
      <section className={`tarjeta ${styles.balance}`} aria-label="Dinero en el taller">
        <h2 className={styles.balanceTitulo}>Lo que hay en el taller ahora</h2>
        <dl className={styles.balanceCuentas}>
          <div>
            <dt>Cobrado</dt>
            <dd className="dato">{formatearEuros(cobrado)}</dd>
          </div>
          <div>
            <dt>Te cuesta</dt>
            <dd className="dato">{formatearEuros(cuesta)}</dd>
          </div>
          <div className={styles.balanceQueda}>
            <dt>Te queda</dt>
            <dd className={`dato ${cobrado - cuesta < 0 ? styles.perdida : ""}`}>
              {formatearEuros(cobrado - cuesta)}
            </dd>
          </div>
        </dl>
        <p className={styles.balanceNota}>
          De los {enElTaller.length} {enElTaller.length === 1 ? "pedido" : "pedidos"} que
          todavía no han salido. Sin contar el envío.
        </p>
      </section>

      <p className={styles.pie}>
        <Link href="/admin/pedidos?estado=enviado">
          {NOMBRE_ESTADO.enviado}: <span className="dato">{conteo.enviado}</span>
        </Link>
        {/* Los carritos que nadie pagó solo se cuentan aquí mientras la
            tienda no cobra de verdad. Con la tienda en marcha son gente que
            miró y se fue: no es trabajo pendiente, y en la pantalla de hoy
            no pinta nada (julio, 30-11-2026). */}
        {!ocultarSinPagar() && (
          <>
            {" · "}
            <Link href="/admin/pedidos?estado=borrador">
              Carritos sin terminar: <span className="dato">{conteo.borrador}</span>
            </Link>
          </>
        )}
      </p>
    </>
  );
}

function hoyEnLetras(): string {
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

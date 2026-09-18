import Link from "next/link";
import { conteoPorEstado, listaDePedidos, NOMBRE_ESTADO } from "@/lib/admin/pedidos";
import { formatearEuros } from "@/lib/money";
import { detalleDePedido } from "@/lib/admin/pedidos";
import styles from "./page.module.css";

/**
 * Qué hay que hacer hoy. La primera pantalla del panel no es un informe:
 * es una lista de trabajo. Lo que está pagado y sin producir va primero,
 * porque es lo que tiene a alguien esperando.
 */
export default async function PanelHoy() {
  const conteo = await conteoPorEstado();
  const pendientes = await listaDePedidos({ estado: "pagado", limite: 10 });

  // El margen del día se calcula solo sobre lo que ya está cobrado: un
  // borrador todavía no es dinero.
  const detalles = await Promise.all(
    pendientes.map((pedido) => detalleDePedido(pedido.codigo)),
  );
  const cobrado = detalles.reduce((total, d) => total + (d?.resumen.totalCents ?? 0), 0);
  const coste = detalles.reduce((total, d) => total + (d?.costeCents ?? 0), 0);

  return (
    <>
      <h1 className={styles.titulo}>Hoy</h1>

      <ul className={styles.contadores}>
        <Contador
          etiqueta={NOMBRE_ESTADO.pagado}
          valor={conteo.pagado}
          pie="por producir"
          destacado
        />
        <Contador
          etiqueta={NOMBRE_ESTADO.en_produccion}
          valor={conteo.en_produccion}
          pie="en marcha"
        />
        <Contador etiqueta={NOMBRE_ESTADO.enviado} valor={conteo.enviado} pie="ya enviados" />
        <Contador
          etiqueta={NOMBRE_ESTADO.borrador}
          valor={conteo.borrador}
          pie="carritos a medias"
        />
      </ul>

      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.bloqueTitulo}>Pendientes de producir</h2>

        {pendientes.length === 0 ? (
          <p className={styles.vacio}>
            Nada esperando. Cuando entre un pedido pagado, aparecerá aquí.
          </p>
        ) : (
          <>
            <ul className={styles.lista}>
              {pendientes.map((pedido) => (
                <li key={pedido.codigo} className={styles.fila}>
                  <Link href={`/admin/pedidos/${pedido.codigo}`} className={styles.codigo}>
                    <span className="dato">{pedido.codigo}</span>
                  </Link>
                  <span className={styles.filaDato}>
                    <span className="dato">{pedido.pliegos}</span>{" "}
                    {pedido.pliegos === 1 ? "pliego" : "pliegos"}
                  </span>
                  <span className={styles.filaFecha}>{fecha(pedido.creadoEn)}</span>
                </li>
              ))}
            </ul>

            {/* FR-040: lo que se cobra y lo que cuesta, juntos. Por
                separado no dicen nada. */}
            <dl className={styles.margen}>
              <div>
                <dt>Cobrado</dt>
                <dd className="dato">{formatearEuros(cobrado)}</dd>
              </div>
              <div>
                <dt>Cuesta</dt>
                <dd className="dato">{formatearEuros(coste)}</dd>
              </div>
              <div className={styles.margenTotal}>
                <dt>Queda</dt>
                <dd className={`dato ${cobrado - coste < 0 ? styles.perdida : ""}`}>
                  {formatearEuros(cobrado - coste)}
                </dd>
              </div>
            </dl>
          </>
        )}
      </section>

      <p className={styles.proximamente}>
        Materiales, costes y ajustes se configuran desde aquí en cuanto esté decidida la tabla
        de precios.
      </p>
    </>
  );
}

function Contador({
  etiqueta,
  valor,
  pie,
  destacado = false,
}: {
  etiqueta: string;
  valor: number;
  pie: string;
  destacado?: boolean;
}) {
  return (
    <li className={`tarjeta ${styles.contador} ${destacado ? styles.contadorFuerte : ""}`}>
      <span className={`dato ${styles.contadorNumero}`}>{valor}</span>
      <span className={styles.contadorEtiqueta}>{etiqueta}</span>
      <span className={styles.contadorPie}>{pie}</span>
    </li>
  );
}

function fecha(valor: Date): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(valor);
}

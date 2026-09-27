import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { FormularioPago } from "@/components/pago/FormularioPago";
import { formatearEuros } from "@/lib/money";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import { cobroConfigurado, simulacionForzada } from "@/lib/payments";

export const metadata = { title: "Pago — PliegoStickers" };

/**
 * Paso 4: el pago (HU-7).
 *
 * La última pantalla antes del dinero enseña, junto, todo lo que el cliente
 * está a punto de comprometer: qué lleva, a dónde va y cuánto se le va a
 * cobrar. Después ya no hay vuelta atrás — y en un producto hecho a medida,
 * literalmente: no tiene derecho de devolución, y eso hay que decirlo aquí,
 * no en la letra pequeña.
 */
export default async function PagoPage() {
  const sesion = await leerTokenDeSesion();
  const pedido = sesion ? await resumenDePedido(sesion) : null;

  if (!pedido || pedido.pliegos.length === 0) redirect("/pedido");
  if (!pedido.envio) redirect("/envio");

  return (
    <>
      <StepBar pasoActual={4} />

      <div className={`contenedor ${styles.pagina}`}>
        <header className={styles.cabecera}>
          <h1>Todo listo</h1>
          <p className={styles.codigo}>
            Pedido <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <div className={styles.repaso}>
            <section className={`tarjeta ${styles.bloque}`}>
              <h2 className={styles.titulo}>Qué llevas</h2>
              <ul className={styles.pliegos}>
                {pedido.pliegos.map((pliego, indice) => (
                  <li key={pliego.id}>
                    <span className={styles.acabado}>{pliego.acabado.nombre}</span>
                    <span className="dato">{pliego.calculo.stickersPorJuego}</span> stickers
                    {pliego.copiasCompletas > 1 && (
                      <>
                        {" "}
                        · <span className="dato">×{pliego.copiasCompletas}</span>
                      </>
                    )}
                    <span className={`dato ${styles.importePliego}`}>
                      {formatearEuros(pliego.calculo.precioCents)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className={styles.editar}>
                <Link href="/pedido">Cambiar algo del pedido</Link>
              </p>
            </section>

            <section className={`tarjeta ${styles.bloque}`}>
              <h2 className={styles.titulo}>
                {pedido.envio.puntoNombre ? "Dónde lo recoges" : "A dónde va"}
              </h2>
              <address className={styles.direccion}>
                {/* Cuando lo recoge él, la dirección de abajo es la del punto:
                    el nombre del sitio va delante o no se entiende de quién
                    es esa calle. */}
                {pedido.envio.puntoNombre ? (
                  <strong>{pedido.envio.puntoNombre}</strong>
                ) : (
                  pedido.envio.nombre
                )}
                <br />
                {pedido.envio.calle}
                {pedido.envio.detalle && `, ${pedido.envio.detalle}`}
                <br />
                <span className="dato">{pedido.envio.codigoPostal}</span> {pedido.envio.ciudad} (
                {pedido.envio.provincia})
              </address>
              <p className={styles.metodo}>
                {pedido.envio.metodoNombre} ·{" "}
                <span className="dato">{formatearEuros(pedido.envio.precioCents)}</span>
              </p>
              <p className={styles.editar}>
                <Link href="/envio">
                  {pedido.envio.puntoNombre ? "Cambiar la recogida" : "Cambiar la dirección"}
                </Link>
              </p>
            </section>

            <FormularioPago
              importeCents={pedido.totalConEnvioCents}
              cobroReal={cobroConfigurado()}
              simuladoAProposito={simulacionForzada()}
            />
          </div>

          <aside className={`tarjeta ${styles.resumen}`} aria-label="Total a pagar">
            <h2 className={styles.resumenTitulo}>A pagar</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>
                  Stickers <span className={styles.detalle}>({pedido.stickersTotales})</span>
                </dt>
                <dd className="dato">{formatearEuros(pedido.totalCents)}</dd>
              </div>
              <div className={styles.linea}>
                <dt>{pedido.envio.puntoNombre ? "Recogida" : "Envío"}</dt>
                <dd className="dato">{formatearEuros(pedido.envio.precioCents)}</dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalConEnvioCents)}
              </span>
            </p>

            <p className={styles.plazo}>
              Lo imprimimos en{" "}
              {pedido.produccion.diasMin === pedido.produccion.diasMax
                ? `${pedido.produccion.diasMin} día laborable`
                : `${pedido.produccion.diasMin}-${pedido.produccion.diasMax} días laborables`}{" "}
              desde que pagas, y después{" "}
              {pedido.envio.puntoNombre ? "sale hacia el punto" : "sale hacia tu dirección"}.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

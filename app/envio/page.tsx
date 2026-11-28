import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { FormularioEnvio } from "@/components/envio/FormularioEnvio";
import { formatearEuros } from "@/lib/money";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import { opcionesDeEnvio } from "@/lib/shipping";
import { modoDePruebas } from "@/lib/payments";
import { AtajoDePruebas } from "@/components/envio/AtajoDePruebas";

export const metadata = { title: "Envío — PliegoStickers" };

/**
 * Paso 3: a dónde va el pedido (HU-6, FR-016, FR-018).
 *
 * Al lado del formulario, el total sigue a la vista y va sumando el envío
 * en cuanto se elige: el precio del transporte es la sorpresa clásica de
 * una compra por internet, y aquí no debería serlo.
 */
export default async function EnvioPage() {
  const sesion = await leerTokenDeSesion();
  const pedido = sesion ? await resumenDePedido(sesion) : null;

  // Sin pliegos no hay nada que enviar; se vuelve al paso anterior en vez
  // de enseñar un formulario que no lleva a ninguna parte.
  if (!pedido || pedido.pliegos.length === 0) redirect("/pedido");

  const { tarifas, puntos } = await opcionesDeEnvio({
    hojas: pedido.hojasTotales,
    areaStickersMm2: pedido.areaStickersMm2,
  });

  return (
    <>
      <StepBar pasoActual={3} />

      <div className={`contenedor ${styles.pagina}`}>
        <header className={styles.cabecera}>
          <h1>¿Dónde te lo mandamos?</h1>
          <p className={styles.codigo}>
            Pedido <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <FormularioEnvio opciones={tarifas} puntos={puntos} envio={pedido.envio} />

          <aside className={`tarjeta ${styles.resumen}`} aria-label="Total del pedido">
            <h2 className={styles.resumenTitulo}>Tu pedido</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>
                  Stickers <span className={styles.detalle}>({pedido.stickersTotales})</span>
                </dt>
                <dd className="dato">{formatearEuros(pedido.totalCents)}</dd>
              </div>
              <div className={styles.linea}>
                <dt>
                  {pedido.envio?.puntoNombre ? "Recogida" : "Envío"}
                  {pedido.envio && (
                    <span className={styles.detalle}> ({pedido.envio.metodoNombre})</span>
                  )}
                </dt>
                <dd className="dato">
                  {pedido.envio ? formatearEuros(pedido.envio.precioCents) : "Por elegir"}
                </dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={styles.importeEtiqueta}>Total</span>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalConEnvioCents)}
              </span>
            </p>

            {/* Adónde va, en una línea. Si lo recoge él, el sitio es el dato
                que necesita ver confirmado antes de pagar. */}
            {pedido.envio?.puntoNombre && (
              <p className={styles.plazo}>
                Lo recoges en <strong>{pedido.envio.puntoNombre}</strong>, en{" "}
                {pedido.envio.calle} ({pedido.envio.codigoPostal} {pedido.envio.ciudad}).
              </p>
            )}

            <p className={styles.plazo}>
              <span className="dato">{pedido.hojasTotales}</span>{" "}
              {pedido.hojasTotales === 1 ? "hoja" : "hojas"} ·{" "}
              {pedido.produccion.diasMin === pedido.produccion.diasMax
                ? `${pedido.produccion.diasMin} día`
                : `${pedido.produccion.diasMin}-${pedido.produccion.diasMax} días`}{" "}
              de producción, y después el transporte.
            </p>

            {pedido.envio ? (
              <Link href="/pago" className={`boton ${styles.pagar}`}>
                Ir al pago
              </Link>
            ) : (
              <>
                <button type="button" className={`boton ${styles.pagar}`} disabled>
                  Ir al pago
                </button>
                <p className={styles.enObras}>
                  Guarda antes la dirección y la forma de envío.
                </p>
              </>
            )}

            {/* Solo mientras no haya cobro configurado. */}
            {modoDePruebas() && pedido.envio && <AtajoDePruebas />}

            <Link href="/pedido" className={styles.volver}>
              ← Volver a revisar el pedido
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}

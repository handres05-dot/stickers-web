"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { useActionState, useState } from "react";
import Link from "next/link";
import styles from "./FormularioPago.module.css";
import { irAPagar, type EstadoPago } from "@/app/pago/actions";
import { formatearEuros } from "@/lib/money";

/**
 * El último paso antes del dinero (HU-7).
 *
 * Dos cosas que no son capricho de diseño:
 *
 * 1. **El botón dice cuánto se paga.** En España, un botón que compromete
 *    un pago tiene que decirlo sin ambigüedad: "Pagar 99,95 €", no
 *    "Continuar".
 * 2. **Se avisa de que no hay devolución, y hay que marcarlo.** Un pliego
 *    hecho con los dibujos del cliente es un producto a medida y queda
 *    fuera del derecho de desistimiento. Si no se le dice antes de pagar,
 *    el derecho sigue vivo y la devolución hay que tragarla.
 */
export function FormularioPago({
  importeCents,
  cobroReal,
  simuladoAProposito,
}: {
  importeCents: number;
  cobroReal: boolean;
  /** El dueño ha encendido el cobro de mentira teniendo Stripe puesto. */
  simuladoAProposito: boolean;
}) {
  const ca = useIdioma() === "ca";
  const [estado, accion, enviando] = useActionState<EstadoPago, FormData>(irAPagar, null);
  const [condiciones, setCondiciones] = useState(false);
  const [sinDesistimiento, setSinDesistimiento] = useState(false);

  const puedePagar = condiciones && sinDesistimiento && !enviando;

  return (
    <form action={accion} className={`tarjeta ${styles.bloque}`}>
      <h2 className={styles.titulo}>{ca ? "Abans de pagar" : "Antes de pagar"}</h2>

      <label className={styles.acuerdo}>
        <input
          type="checkbox"
          name="condiciones"
          checked={condiciones}
          onChange={(e) => setCondiciones(e.target.checked)}
          className={styles.casilla}
        />
        <span>
          {ca ? (
            <>
              He llegit i accepto les <Link href="/legal/condiciones">condicions de venda</Link> i
              la <Link href="/legal/privacidad">política de privacitat</Link>.
            </>
          ) : (
            <>
              He leído y acepto las <Link href="/legal/condiciones">condiciones de venta</Link> y
              la <Link href="/legal/privacidad">política de privacidad</Link>.
            </>
          )}
        </span>
      </label>

      <label className={styles.acuerdo}>
        <input
          type="checkbox"
          name="sinDesistimiento"
          checked={sinDesistimiento}
          onChange={(e) => setSinDesistimiento(e.target.checked)}
          className={styles.casilla}
        />
        <span>
          {ca ? (
            <>
              Entenc que els meus fulls s'imprimeixen <strong>amb els meus dibuixos i a la meva mida</strong>,
              i que per això <strong>no es poden retornar</strong> un cop impresos. Si arriben
              malmesos o mal impresos, els tornem a fer.
            </>
          ) : (
            <>
              Entiendo que mis pliegos se imprimen <strong>con mis dibujos y a mi medida</strong>,
              y que por eso <strong>no se pueden devolver</strong> una vez impresos. Si llegan
              dañados o mal impresos, los rehacemos.
            </>
          )}
        </span>
      </label>

      {estado?.error && (
        <p className={styles.error} role="alert">
          {estado.error}
        </p>
      )}

      <button type="submit" className={`boton ${styles.pagar}`} disabled={!puedePagar}>
        {enviando ? (ca ? "Un moment…" : "Un momento…") : `Pagar ${formatearEuros(importeCents)}`}
      </button>

      <p className={styles.seguridad}>
        {ca
          ? "Les dades de la teva targeta les escrius a la pàgina del banc, no aquí: no passen per la nostra botiga ni les guardem."
          : "Los datos de tu tarjeta los escribes en la página del banco, no aquí: no pasan por nuestra tienda ni los guardamos."}
      </p>

      {/* Que el dueño no descubra en el peor momento que no estaba cobrando. */}
      {!cobroReal && (
        <p className={styles.sinCobro}>
          <strong>Modo de pruebas.</strong>{" "}
          {simuladoAProposito ? (
            <>
              Tienes encendido el cobro de mentira (<code>PAGO_SIMULADO</code> en tu
              archivo <code>.env</code>), así que este botón no mueve dinero aunque las claves de
              Stripe estén puestas. Quita esa línea para volver a cobrar por Stripe.
            </>
          ) : (
            <>
              Todavía no hay pasarela de pago configurada, así que este botón simula el cobro
              sin mover dinero. Al poner las claves de Stripe, empieza a cobrar de verdad sin
              tocar nada más.
            </>
          )}
        </p>
      )}
    </form>
  );
}

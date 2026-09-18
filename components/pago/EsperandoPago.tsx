"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./EsperandoPago.module.css";
import { confirmarSimulado, consultarPago } from "@/app/pago/actions";
import { formatearEuros } from "@/lib/money";

/**
 * La pantalla de vuelta del pago (FR-020, FR-021).
 *
 * Esta página **no** da nada por pagado: pregunta. El pedido cambia de
 * estado cuando llega el aviso firmado del proveedor, que puede tardar unos
 * segundos más que el navegador en volver. Por eso aquí se espera y se
 * vuelve a preguntar, en vez de dar por bueno el simple hecho de haber
 * vuelto de la pasarela — esa dirección la puede escribir cualquiera.
 */

const CADA_MS = 2000;
const HASTA_MS = 40_000;

export function EsperandoPago({
  codigo,
  simulado,
  importeCents,
  diasMin,
  diasMax,
}: {
  codigo: string;
  simulado: string | null;
  importeCents: number | null;
  diasMin: number;
  diasMax: number;
}) {
  const [pagado, setPagado] = useState(false);
  const [cobrado, setCobrado] = useState<number | null>(importeCents);
  const [seDemora, setSeDemora] = useState(false);

  useEffect(() => {
    let vivo = true;
    const empezo = Date.now();

    async function comprobar() {
      if (!vivo) return;

      const estado = await consultarPago(codigo);
      if (!vivo) return;

      if (estado?.pagado) {
        setPagado(true);
        setCobrado(estado.cobradoCents);
        return;
      }

      if (Date.now() - empezo > HASTA_MS) {
        setSeDemora(true);
        return;
      }

      setTimeout(comprobar, CADA_MS);
    }

    // En desarrollo no hay proveedor que mande el aviso, así que lo manda
    // la propia simulación por el mismo camino que usaría el de verdad.
    async function arrancar() {
      if (simulado) await confirmarSimulado(simulado, codigo, importeCents ?? 0);
      comprobar();
    }

    arrancar();

    return () => {
      vivo = false;
    };
  }, [codigo, simulado, importeCents]);

  if (pagado) {
    return (
      <section className={`tarjeta ${styles.caja}`}>
        <p className={styles.marca}>Pago confirmado</p>
        <h1 className={styles.titulo}>Ya es tuyo</h1>

        <p className={styles.texto}>
          Hemos cobrado{" "}
          <strong className="dato">{cobrado !== null ? formatearEuros(cobrado) : ""}</strong> y
          tu pliego entra en la cola de impresión.
        </p>

        <p className={styles.codigoCaja}>
          Guarda este código
          <span className={`dato ${styles.codigo}`}>{codigo}</span>
        </p>

        <p className={styles.texto}>
          Lo imprimimos y lo cortamos en{" "}
          <strong>
            {diasMin === diasMax
              ? `${diasMin} día laborable`
              : `${diasMin}-${diasMax} días laborables`}
          </strong>
          , y después sale hacia tu dirección. Te escribimos al correo cuando salga.
        </p>

        <Link href="/" className="boton">
          Volver a la tienda
        </Link>
      </section>
    );
  }

  if (seDemora) {
    return (
      <section className={`tarjeta ${styles.caja}`}>
        <h1 className={styles.titulo}>Estamos confirmando tu pago</h1>
        <p className={styles.texto}>
          Está tardando más de lo normal. <strong>No vuelvas a pagar</strong>: si el cobro ha
          salido bien, tu pedido se confirmará solo en unos minutos.
        </p>
        <p className={styles.codigoCaja}>
          Tu código
          <span className={`dato ${styles.codigo}`}>{codigo}</span>
        </p>
        <p className={styles.texto}>
          Si en un rato sigue igual, escríbenos con ese código y lo miramos.
        </p>
      </section>
    );
  }

  return (
    <section className={`tarjeta ${styles.caja}`}>
      <h1 className={styles.titulo}>Confirmando tu pago…</h1>
      <p className={styles.texto}>
        Un momento, que lo estamos comprobando con el banco. No cierres esta página.
      </p>
      <span className={styles.barra} aria-hidden="true" />
    </section>
  );
}

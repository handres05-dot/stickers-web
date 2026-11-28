"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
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
  const ca = useIdioma() === "ca";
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
        <p className={styles.marca}>{ca ? "Pagament confirmat" : "Pago confirmado"}</p>
        <h1 className={styles.titulo}>{ca ? "Ja és teu" : "Ya es tuyo"}</h1>

        <p className={styles.texto}>
          {ca ? "Hem cobrat" : "Hemos cobrado"}{" "}
          <strong className="dato">{cobrado !== null ? formatearEuros(cobrado) : ""}</strong>{" "}
          {ca ? "i el teu full entra a la cua d'impressió." : "y tu pliego entra en la cola de impresión."}
        </p>

        <p className={styles.codigoCaja}>
          {ca ? "Guarda aquest codi" : "Guarda este código"}
          <span className={`dato ${styles.codigo}`}>{codigo}</span>
        </p>

        <p className={styles.texto}>
          {ca ? "L'imprimim i el retallem en" : "Lo imprimimos y lo cortamos en"}{" "}
          <strong>
            {diasMin === diasMax
              ? ca
                ? `${diasMin} dia feiner`
                : `${diasMin} día laborable`
              : ca
                ? `${diasMin}-${diasMax} dies feiners`
                : `${diasMin}-${diasMax} días laborables`}
          </strong>
          {ca
            ? ", i després surt cap a tu. T'escrivim al correu quan surti."
            : ", y después sale hacia ti. Te escribimos al correo cuando salga."}
        </p>

        <Link href="/" className="boton">
          {ca ? "Tornar a la botiga" : "Volver a la tienda"}
        </Link>
      </section>
    );
  }

  if (seDemora) {
    return (
      <section className={`tarjeta ${styles.caja}`}>
        <h1 className={styles.titulo}>{ca ? "Estem confirmant el teu pagament" : "Estamos confirmando tu pago"}</h1>
        <p className={styles.texto}>
          {ca ? "Està trigant més del normal." : "Está tardando más de lo normal."}{" "}
          <strong>{ca ? "No tornis a pagar" : "No vuelvas a pagar"}</strong>
          {ca
            ? ": si el cobrament ha anat bé, la teva comanda es confirmarà sola en uns minuts."
            : ": si el cobro ha salido bien, tu pedido se confirmará solo en unos minutos."}
        </p>
        <p className={styles.codigoCaja}>
          {ca ? "El teu codi" : "Tu código"}
          <span className={`dato ${styles.codigo}`}>{codigo}</span>
        </p>
        <p className={styles.texto}>
          {ca
            ? "Si d'aquí a una estona continua igual, escriu-nos amb aquest codi i ho mirem."
            : "Si en un rato sigue igual, escríbenos con ese código y lo miramos."}
        </p>
      </section>
    );
  }

  return (
    <section className={`tarjeta ${styles.caja}`}>
      <h1 className={styles.titulo}>{ca ? "Confirmant el teu pagament…" : "Confirmando tu pago…"}</h1>
      <p className={styles.texto}>
        {ca
          ? "Un moment, que ho estem comprovant amb el banc. No tanquis aquesta pàgina."
          : "Un momento, que lo estamos comprobando con el banco. No cierres esta página."}
      </p>
      <span className={styles.barra} aria-hidden="true" />
    </section>
  );
}

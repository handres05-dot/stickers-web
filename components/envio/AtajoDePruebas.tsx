"use client";

import { useState, useTransition } from "react";
import styles from "./AtajoDePruebas.module.css";
import { completarParaPruebas } from "@/app/envio/actions";

/**
 * Completar el pedido en un clic, sin pasar por el pago (solo en pruebas).
 *
 * Sirve para recorrer el circuito entero —pedido, panel, archivos de
 * producción— sin tener cuenta de pago. Por dentro hace lo mismo que el
 * cobro de verdad: congela precios, abre la sesión y la confirma con un
 * aviso firmado. Lo que se prueba es el camino real, no uno parecido.
 *
 * Se ve como lo que es: con marco de rayas y dicho con todas las letras.
 * Un botón que da pedidos por pagados no debe poder confundirse con la
 * tienda de verdad ni por un segundo.
 */
export function AtajoDePruebas() {
  const [error, setError] = useState<string | null>(null);
  const [trabajando, iniciar] = useTransition();

  return (
    <div className={styles.caja}>
      <p className={styles.titulo}>Solo para tus pruebas</p>
      <p className={styles.texto}>
        Da el pedido por pagado sin pasar por la pasarela, para que puedas ver cómo llega al
        panel y cómo salen los archivos de impresión. Desaparece solo en cuanto configures el
        cobro de verdad.
      </p>

      <button
        type="button"
        className={styles.boton}
        disabled={trabajando}
        onClick={() => {
          setError(null);
          iniciar(async () => {
            const respuesta = await completarParaPruebas();
            if (respuesta && !respuesta.ok) setError(respuesta.error);
          });
        }}
      >
        {trabajando ? "Completando…" : "Completar el pedido sin pagar"}
      </button>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

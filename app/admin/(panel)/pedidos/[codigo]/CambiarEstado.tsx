"use client";

import { useState, useTransition } from "react";
import { marcarEstado } from "@/app/admin/acciones";
import { ESTADOS, NOMBRE_ESTADO, type Estado } from "@/lib/admin/pedidos";
import styles from "./page.module.css";

/**
 * Mover el pedido por sus estados (FR-026). Un botón por estado, con el
 * actual marcado: se ve dónde está y a dónde puede ir sin desplegar nada.
 */
export function CambiarEstado({
  codigo,
  estadoActual,
}: {
  codigo: string;
  estadoActual: Estado;
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function cambiar(estado: Estado) {
    if (estado === estadoActual) return;
    setError(null);

    iniciar(async () => {
      try {
        await marcarEstado(codigo, estado);
      } catch {
        setError("No se ha podido cambiar el estado. Vuelve a probar.");
      }
    });
  }

  return (
    <div className={styles.estados} role="group" aria-label="Estado del pedido">
      {ESTADOS.filter((estado) => estado !== "cancelado").map((estado) => (
        <button
          key={estado}
          type="button"
          className={`${styles.estadoBoton} ${
            estado === estadoActual ? styles.estadoActual : ""
          }`}
          aria-pressed={estado === estadoActual}
          disabled={guardando}
          onClick={() => cambiar(estado)}
        >
          {NOMBRE_ESTADO[estado]}
        </button>
      ))}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

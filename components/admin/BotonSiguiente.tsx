"use client";

import { useState, useTransition } from "react";
import styles from "./FichaPedido.module.css";
import { marcarEstado } from "@/app/admin/acciones";
import type { Estado } from "@/lib/admin/pedidos";

/**
 * El paso siguiente del pedido, en un solo botón (FR-026).
 *
 * Nada de elegir entre cuatro estados: en cada momento solo hay una cosa
 * sensata que hacer con un pedido, y esa es la que se ofrece. Si hiciera
 * falta retroceder, se hace desde el detalle, que es donde uno va cuando
 * algo se ha salido de lo normal.
 */
export function BotonSiguiente({
  codigo,
  estado,
  accion,
}: {
  codigo: string;
  estado: Estado;
  accion: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  return (
    <>
      <button
        type="button"
        className={`boton ${styles.siguiente}`}
        disabled={guardando}
        onClick={() => {
          setError(null);
          iniciar(async () => {
            try {
              await marcarEstado(codigo, estado);
            } catch {
              setError("No se ha podido guardar. Vuelve a probar.");
            }
          });
        }}
      >
        {guardando ? "Guardando…" : accion}
      </button>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  );
}

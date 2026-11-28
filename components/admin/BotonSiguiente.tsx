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
 *
 * Para marcar como enviado se pide el número de seguimiento de Correos:
 * va en el correo que recibe el cliente. Si lo recoge en mano, no hace falta.
 */
export function BotonSiguiente({
  codigo,
  estado,
  accion,
  pideSeguimiento = false,
}: {
  codigo: string;
  estado: Estado;
  accion: string;
  pideSeguimiento?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [seguimiento, setSeguimiento] = useState("");
  const [guardando, iniciar] = useTransition();
  const falta = pideSeguimiento && seguimiento.trim().length === 0;

  return (
    <>
      {pideSeguimiento && (
        <label className={styles.seguimiento}>
          Número de seguimiento de Correos
          <input
            type="text"
            value={seguimiento}
            onChange={(e) => setSeguimiento(e.target.value)}
            placeholder="Lo pone el resguardo"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      )}
      <button
        type="button"
        className={`boton ${styles.siguiente}`}
        disabled={guardando || falta}
        onClick={() => {
          setError(null);
          iniciar(async () => {
            try {
              await marcarEstado(codigo, estado, pideSeguimiento ? seguimiento : undefined);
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

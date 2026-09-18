"use client";

import { useActionState } from "react";
import { entrar, type EstadoEntrada } from "../acciones";
import styles from "./page.module.css";

export function FormularioEntrada() {
  const [estado, accion, pendiente] = useActionState<EstadoEntrada, FormData>(entrar, null);

  return (
    <form action={accion} className={styles.formulario}>
      <label className={styles.campo}>
        <span>Contraseña</span>
        <input
          type="password"
          name="clave"
          autoComplete="current-password"
          autoFocus
          required
          className={styles.entrada}
        />
      </label>

      {estado?.error && (
        <p className={styles.error} role="alert">
          {estado.error}
        </p>
      )}

      <button type="submit" className="boton" disabled={pendiente}>
        {pendiente ? "Comprobando…" : "Entrar"}
      </button>
    </form>
  );
}

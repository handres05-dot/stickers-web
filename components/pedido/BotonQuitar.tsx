"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { useState, useTransition } from "react";
import styles from "./BotonQuitar.module.css";
import { quitarPliego } from "@/app/pedido/actions";

/**
 * Quitar un pliego es irreversible, así que pregunta antes (constitución
 * XII: un solo botón, y el icono siempre con su palabra). La confirmación
 * aparece en el sitio, no en una ventana del navegador que tapa la página y
 * no se puede leer con calma.
 */
export function BotonQuitar({ pliegoId, etiqueta }: { pliegoId: string; etiqueta: string }) {
  const ca = useIdioma() === "ca";
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quitando, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    iniciar(async () => {
      const respuesta = await quitarPliego(pliegoId);
      if (!respuesta.ok) {
        setError(respuesta.error);
        setConfirmando(false);
      }
    });
  }

  if (!confirmando) {
    return (
      <>
        <button
          type="button"
          className={`herramienta herramienta--destructiva ${styles.boton}`}
          onClick={() => setConfirmando(true)}
          aria-label={ca ? `Treure ${etiqueta} de la comanda` : `Quitar ${etiqueta} del pedido`}
        >
          <IconoPapelera />
          <span>{ca ? "Treure" : "Quitar"}</span>
        </button>
        {error && <p className={styles.error}>{error}</p>}
      </>
    );
  }

  return (
    <div className={styles.confirmacion} role="group" aria-label={ca ? `Treure ${etiqueta}` : `Quitar ${etiqueta}`}>
      <p className={styles.pregunta}>{ca ? `Vols treure ${etiqueta}?` : `¿Quitar ${etiqueta}?`}</p>
      <div className={styles.opciones}>
        <button
          type="button"
          className={`herramienta ${styles.boton}`}
          onClick={() => setConfirmando(false)}
          disabled={quitando}
        >
          <IconoCancelar />
          <span>No</span>
        </button>
        <button
          type="button"
          className={`herramienta herramienta--destructiva ${styles.boton}`}
          onClick={confirmar}
          disabled={quitando}
        >
          <IconoPapelera />
          <span>{quitando ? (ca ? "Traient…" : "Quitando…") : ca ? "Sí, treure" : "Sí, quitar"}</span>
        </button>
      </div>
    </div>
  );
}

function IconoPapelera() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
      <path
        d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconoCancelar() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
      <path
        d="M6 6l12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

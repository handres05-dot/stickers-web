"use client";

import { useState, useTransition } from "react";
import styles from "./NotaPliego.module.css";
import { guardarNotaDelPliego } from "@/app/pedido/actions";
import { LARGO_MAXIMO_NOTA } from "@/lib/piezas/limites";

/**
 * La aclaración que el cliente puede dejar en cada pliego (FR-044).
 *
 * Cerrada por defecto. Un cuadro de texto vacío siempre abierto da a
 * entender que hay que rellenarlo, y en mitad de una compra eso es un
 * obstáculo: la mayoría de los pedidos no necesitan decir nada.
 *
 * Se guarda con un botón, no al salir del campo: así queda claro cuándo ha
 * quedado escrito y cuándo no.
 */
export function NotaPliego({
  pliegoId,
  nota,
  etiqueta,
}: {
  pliegoId: string;
  nota: string | null;
  etiqueta: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(nota ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  const restantes = LARGO_MAXIMO_NOTA - texto.trim().length;

  function guardar() {
    setError(null);
    iniciar(async () => {
      const respuesta = await guardarNotaDelPliego(pliegoId, texto);
      if (respuesta.ok) {
        setAbierto(false);
        return;
      }
      setError(respuesta.error);
    });
  }

  if (!abierto) {
    return nota ? (
      <div className={styles.guardada}>
        <p className={styles.titulo}>Tu aclaración</p>
        <p className={styles.texto}>{nota}</p>
        <button
          type="button"
          className={styles.enlace}
          onClick={() => {
            setTexto(nota);
            setAbierto(true);
          }}
        >
          Cambiarla o quitarla
        </button>
      </div>
    ) : (
      <button
        type="button"
        className={styles.anadir}
        onClick={() => setAbierto(true)}
        aria-label={`Añadir una aclaración para ${etiqueta}`}
      >
        + Añadir una aclaración
      </button>
    );
  }

  return (
    <div className={styles.editor}>
      <label className={styles.campo}>
        <span className={styles.titulo}>¿Algo que debamos saber de este pliego?</span>
        <span className={styles.ayuda}>
          Por ejemplo, para qué lo vas a usar o algún detalle de un diseño. Lo lee quien lo
          imprime.
        </span>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, LARGO_MAXIMO_NOTA))}
          rows={3}
          maxLength={LARGO_MAXIMO_NOTA}
          autoFocus
          className={styles.area}
          placeholder="Escríbelo aquí…"
        />
      </label>

      <p className={styles.contador}>
        <span className="dato">{restantes}</span> caracteres libres
      </p>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.botones}>
        <button
          type="button"
          className={`boton ${styles.guardar}`}
          onClick={guardar}
          disabled={guardando}
        >
          {guardando ? "Guardando…" : "Guardar la nota"}
        </button>
        <button
          type="button"
          className={styles.enlace}
          onClick={() => {
            setTexto(nota ?? "");
            setError(null);
            setAbierto(false);
          }}
          disabled={guardando}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

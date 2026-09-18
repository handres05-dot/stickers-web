"use client";

import { useState, useTransition } from "react";
import styles from "./AccionPapelera.module.css";
import {
  destruirPedido,
  mandarAPapelera,
  sacarDePapelera,
  type RespuestaPapelera,
} from "@/app/admin/acciones";

export type TipoDeAccion = "mandar" | "sacar" | "destruir";

/**
 * Las tres acciones de la papelera (FR-046).
 *
 * Recuperar no pregunta: no se pierde nada. Las otras dos sí, y cada una
 * con las palabras que le tocan — mandar a la papelera se deshace, borrar
 * del todo no, y eso hay que decirlo con esas palabras y no con un
 * "¿estás seguro?" que nadie lee.
 */
export function AccionPapelera({
  codigo,
  accion,
  onHecho,
}: {
  codigo: string;
  accion: TipoDeAccion;
  onHecho?: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, iniciar] = useTransition();

  const texto = TEXTOS[accion];

  function ejecutar() {
    setError(null);
    iniciar(async () => {
      const respuesta = await EJECUTORES[accion](codigo);
      if (!respuesta.ok) {
        setError(respuesta.error);
        setConfirmando(false);
        return;
      }
      setConfirmando(false);
      onHecho?.();
    });
  }

  // Recuperar no destruye nada: va directo.
  if (accion === "sacar") {
    return (
      <>
        <button
          type="button"
          className={`${styles.boton} ${styles.recuperar}`}
          onClick={ejecutar}
          disabled={trabajando}
        >
          {trabajando ? "Recuperando…" : texto.boton}
        </button>
        {error && <p className={styles.error}>{error}</p>}
      </>
    );
  }

  if (!confirmando) {
    return (
      <>
        <button
          type="button"
          className={`${styles.boton} ${accion === "destruir" ? styles.destruir : ""}`}
          onClick={() => setConfirmando(true)}
          aria-label={`${texto.boton} el pedido ${codigo}`}
        >
          {texto.boton}
        </button>
        {error && <p className={styles.error}>{error}</p>}
      </>
    );
  }

  return (
    <div className={styles.confirmacion} role="group">
      <p className={styles.pregunta}>{texto.pregunta}</p>
      <div className={styles.opciones}>
        <button
          type="button"
          className={styles.boton}
          onClick={() => setConfirmando(false)}
          disabled={trabajando}
        >
          No
        </button>
        <button
          type="button"
          className={`${styles.boton} ${styles.destruir}`}
          onClick={ejecutar}
          disabled={trabajando}
        >
          {trabajando ? "Un momento…" : texto.confirmar}
        </button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}

const TEXTOS: Record<TipoDeAccion, { boton: string; pregunta: string; confirmar: string }> = {
  mandar: {
    boton: "Mover a la papelera",
    pregunta: "Se quita de la lista, pero no se pierde: podrás recuperarlo.",
    confirmar: "Sí, a la papelera",
  },
  sacar: {
    boton: "Recuperar",
    pregunta: "",
    confirmar: "",
  },
  destruir: {
    boton: "Borrar del todo",
    pregunta: "Esto no se puede deshacer: desaparece el pedido con sus diseños.",
    confirmar: "Sí, borrarlo para siempre",
  },
};

const EJECUTORES: Record<TipoDeAccion, (codigo: string) => Promise<RespuestaPapelera>> = {
  mandar: mandarAPapelera,
  sacar: sacarDePapelera,
  destruir: destruirPedido,
};

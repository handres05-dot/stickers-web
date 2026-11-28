"use client";

import { useState, useTransition } from "react";
import { devolverDineroDelPedido } from "@/app/admin/acciones";
import { formatearEuros } from "@/lib/money";
import styles from "./page.module.css";

/**
 * Devolver dinero, con o sin cancelar el pedido. Va en dos pasos: rellenar
 * y luego confirmar con el importe a la vista, porque el dinero que sale
 * ya no vuelve.
 */
export function DevolverDinero({
  codigo,
  devolvibleCents,
  sePuedeCancelar,
}: {
  codigo: string;
  devolvibleCents: number;
  sePuedeCancelar: boolean;
}) {
  const [importe, setImporte] = useState(formatearEuros(devolvibleCents).replace(/\s?€/, ""));
  const [motivo, setMotivo] = useState("");
  const [cancelar, setCancelar] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  function devolver() {
    setAviso(null);
    iniciar(async () => {
      const r = await devolverDineroDelPedido(codigo, { importe, motivo, cancelar });
      setConfirmando(false);
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error });
      if (r.ok) setMotivo("");
    });
  }

  if (devolvibleCents <= 0) {
    return <p className={styles.avanzadoNota}>Ya no queda nada por devolver de este pedido.</p>;
  }

  return (
    <div className={styles.devolver}>
      <label className={styles.campoDevolver}>
        <span>Importe (€). Como mucho {formatearEuros(devolvibleCents)}</span>
        <input
          id="devolver-importe"
          inputMode="decimal"
          value={importe}
          onChange={(e) => {
            setImporte(e.target.value);
            setConfirmando(false);
          }}
        />
      </label>
      <label className={styles.campoDevolver}>
        <span>Motivo (solo lo ves tú)</span>
        <input
          id="devolver-motivo"
          maxLength={300}
          value={motivo}
          placeholder="Ej.: la imagen tiene derechos de autor"
          onChange={(e) => {
            setMotivo(e.target.value);
            setConfirmando(false);
          }}
        />
      </label>
      {sePuedeCancelar && (
        <label className={styles.casillaDevolver}>
          <input
            id="devolver-cancelar"
            type="checkbox"
            checked={cancelar}
            onChange={(e) => {
              setCancelar(e.target.checked);
              setConfirmando(false);
            }}
          />
          <span>Cancelar también el pedido: no se imprime ni se envía</span>
        </label>
      )}

      {!confirmando ? (
        <button
          type="button"
          className="boton boton--secundario"
          disabled={enviando || !motivo.trim() || !importe.trim()}
          onClick={() => setConfirmando(true)}
        >
          {cancelar ? "Cancelar y devolver" : "Devolver dinero"}
        </button>
      ) : (
        <div className={styles.confirmarDevolver}>
          <p>
            Vas a devolver <strong>{importe} €</strong> a la tarjeta del cliente
            {cancelar ? " y cancelar el pedido" : ""}. No se puede deshacer.
          </p>
          <div className={styles.botonesDevolver}>
            <button type="button" className="boton" disabled={enviando} onClick={devolver}>
              {enviando ? "Devolviendo…" : "Sí, devolver"}
            </button>
            <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => setConfirmando(false)}>
              No, espera
            </button>
          </div>
        </div>
      )}

      {aviso && (
        <p className={aviso.ok ? styles.avanzadoNota : styles.error} role={aviso.ok ? "status" : "alert"}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

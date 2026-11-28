"use client";

import { useState, useTransition } from "react";
import { limpiarAhora } from "@/app/admin/acciones";
import styles from "./AccionPapelera.module.css";

/** Borra ya los carritos abandonados y las imágenes sin usar de más de 30 días. */
export function BotonLimpiar() {
  const [confirmando, setConfirmando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [trabajando, iniciar] = useTransition();

  function limpiar() {
    iniciar(async () => {
      const r = await limpiarAhora();
      setConfirmando(false);
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error });
    });
  }

  return (
    <div>
      {!confirmando ? (
        <button type="button" className="boton boton--secundario" onClick={() => setConfirmando(true)} disabled={trabajando}>
          Limpiar carritos abandonados
        </button>
      ) : (
        <p>
          Se borran del todo los carritos sin pagar que nadie toca desde hace 30 días, y las imágenes
          que no están en ningún pedido. Los pedidos cobrados no se tocan. No se puede deshacer.{" "}
          <button type="button" className="boton" onClick={limpiar} disabled={trabajando}>
            {trabajando ? "Limpiando…" : "Sí, limpiar"}
          </button>{" "}
          <button type="button" className="boton boton--secundario" onClick={() => setConfirmando(false)} disabled={trabajando}>
            No
          </button>
        </p>
      )}
      {aviso && (
        <p className={aviso.ok ? undefined : styles.error} role={aviso.ok ? "status" : "alert"}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

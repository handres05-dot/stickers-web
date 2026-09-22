"use client";

import { useState, useTransition } from "react";
import styles from "./PuntosDeRecogida.module.css";
import { accionBorrarPunto, accionGuardarPunto } from "@/app/admin/acciones-envio";

export type PuntoAdmin = {
  /** Vacío mientras es un punto nuevo que todavía no se ha guardado. */
  id: string;
  nombre: string;
  activo: boolean;
  orden: number;
  calle: string;
  detalle: string;
  codigoPostal: string;
  ciudad: string;
  provincia: string;
  horario: string;
};

const NUEVO: PuntoAdmin = {
  id: "",
  nombre: "",
  activo: true,
  orden: 0,
  calle: "",
  detalle: "",
  codigoPostal: "",
  ciudad: "",
  provincia: "",
  horario: "",
};

/**
 * Los sitios donde el cliente puede ir a recoger su pedido (FR-018a).
 *
 * Esta lista es la que decide si la forma de envío «recogida» existe o no
 * en la tienda: mientras esté vacía, al cliente no se le ofrece, porque una
 * recogida sin sitio al que ir es una vía muerta. En cuanto se guarda el
 * primero, aparece sola en el paso 3.
 *
 * Son pocos y se escriben a mano a propósito. No es el directorio de todos
 * los lockers de España: son aquellos a los que este taller manda de
 * verdad, y eso solo lo sabe el dueño.
 */
export function PuntosDeRecogida({ puntos: iniciales }: { puntos: PuntoAdmin[] }) {
  const [puntos, setPuntos] = useState(iniciales);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "mal"; texto: string } | null>(null);
  const [guardando, iniciar] = useTransition();

  function cambiar(i: number, parcial: Partial<PuntoAdmin>) {
    setPuntos(puntos.map((p, j) => (i === j ? { ...p, ...parcial } : p)));
  }

  function guardar(punto: PuntoAdmin) {
    iniciar(async () => {
      const respuesta = await accionGuardarPunto({
        puntoId: punto.id || undefined,
        nombre: punto.nombre,
        calle: punto.calle,
        detalle: punto.detalle,
        codigoPostal: punto.codigoPostal,
        ciudad: punto.ciudad,
        horario: punto.horario,
        orden: punto.orden,
        activo: punto.activo,
      });

      if (!respuesta.ok) {
        setAviso({ tipo: "mal", texto: respuesta.error });
        return;
      }

      // Un punto recién creado no tiene todavía su identificador, y sin él
      // el siguiente «Guardar» crearía un duplicado. Se recarga en vez de
      // inventarlo: es una vez, y deja la pantalla contando la verdad.
      if (!punto.id) {
        window.location.reload();
        return;
      }
      setAviso({ tipo: "ok", texto: `«${punto.nombre}» guardado.` });
    });
  }

  function borrar(i: number, punto: PuntoAdmin) {
    // Uno que nunca se guardó se quita sin preguntarle a nadie.
    if (!punto.id) {
      setPuntos(puntos.filter((_, j) => j !== i));
      return;
    }

    iniciar(async () => {
      const respuesta = await accionBorrarPunto(punto.id);
      if (!respuesta.ok) {
        setAviso({ tipo: "mal", texto: respuesta.error });
        return;
      }
      setPuntos(puntos.filter((_, j) => j !== i));
      setAviso({ tipo: "ok", texto: `«${punto.nombre}» borrado.` });
    });
  }

  return (
    <div className={styles.zona}>
      <h3 className={styles.titulo}>Puntos de recogida</h3>
      <p className={styles.explica}>
        Lockers, estancos, tu propio taller: los sitios a los que mandas y donde el cliente va
        a buscar el pedido. <strong>Mientras no haya ninguno encendido</strong>, la tienda no
        ofrece la recogida y todo el mundo paga el envío a casa.
      </p>

      {puntos.length === 0 && (
        <p className={styles.vacio}>Todavía no has puesto ninguno.</p>
      )}

      {puntos.map((punto, i) => (
        <div key={punto.id || `nuevo-${i}`} className={styles.punto}>
          <div className={styles.campos}>
            <label className={styles.campo}>
              <span className={styles.etiqueta}>Nombre del sitio</span>
              <input
                type="text"
                value={punto.nombre}
                placeholder="Citypaq Estación de Atocha"
                onChange={(e) => cambiar(i, { nombre: e.target.value })}
                className={styles.entrada}
              />
            </label>

            <label className={styles.campo}>
              <span className={styles.etiqueta}>Calle y número</span>
              <input
                type="text"
                value={punto.calle}
                placeholder="Glorieta del Emperador Carlos V, 1"
                onChange={(e) => cambiar(i, { calle: e.target.value })}
                className={styles.entrada}
              />
            </label>

            <label className={styles.campo}>
              <span className={styles.etiqueta}>Dónde está exactamente</span>
              <input
                type="text"
                value={punto.detalle}
                placeholder="Vestíbulo, junto a los tornos"
                onChange={(e) => cambiar(i, { detalle: e.target.value })}
                className={styles.entrada}
              />
            </label>

            <div className={styles.pareja}>
              <label className={styles.campo}>
                <span className={styles.etiqueta}>Código postal</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={punto.codigoPostal}
                  onChange={(e) =>
                    cambiar(i, { codigoPostal: e.target.value.replace(/\D/g, "").slice(0, 5) })
                  }
                  className={`dato ${styles.entrada}`}
                />
              </label>

              <label className={styles.campo}>
                <span className={styles.etiqueta}>Ciudad</span>
                <input
                  type="text"
                  value={punto.ciudad}
                  onChange={(e) => cambiar(i, { ciudad: e.target.value })}
                  className={styles.entrada}
                />
              </label>
            </div>

            <label className={styles.campo}>
              <span className={styles.etiqueta}>Horario</span>
              <input
                type="text"
                value={punto.horario}
                placeholder="24 h · L-V de 9 a 20"
                onChange={(e) => cambiar(i, { horario: e.target.value })}
                className={styles.entrada}
              />
            </label>
          </div>

          {/* La provincia la pone el servidor con el código postal, igual que
              en el formulario del cliente. Se enseña, no se pregunta. */}
          {punto.provincia && (
            <p className={styles.provincia}>
              Provincia: <strong>{punto.provincia}</strong>
            </p>
          )}

          <div className={styles.botones}>
            <button
              type="button"
              className={styles.secundario}
              disabled={guardando}
              onClick={() => guardar(punto)}
            >
              Guardar este punto
            </button>

            <button
              type="button"
              className={styles.secundario}
              disabled={guardando}
              onClick={() => cambiar(i, { activo: !punto.activo })}
            >
              {punto.activo ? "Apagar" : "Encender"}
              <span className={styles.estado}>
                {punto.activo ? "ahora se ofrece" : "ahora está oculto"}
              </span>
            </button>

            <button
              type="button"
              className={`${styles.secundario} ${styles.peligro}`}
              disabled={guardando}
              onClick={() => borrar(i, punto)}
            >
              Borrar
            </button>
          </div>

          {punto.id && (
            <p className={styles.recuerda}>
              Si has cambiado algo, dale a <strong>Guardar este punto</strong>: apagar y
              encender tampoco se guarda solo.
            </p>
          )}
        </div>
      ))}

      <button
        type="button"
        className={styles.secundario}
        disabled={guardando}
        onClick={() => setPuntos([...puntos, { ...NUEVO, orden: puntos.length }])}
      >
        Añadir un punto de recogida
      </button>

      {aviso && (
        <p
          className={`${styles.mensaje} ${aviso.tipo === "mal" ? styles.mensajeMal : ""}`}
          role="status"
        >
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

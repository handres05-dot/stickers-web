"use client";

import { useTransition } from "react";
import { useState } from "react";
import { ControlImporte } from "@/components/admin/ControlImporte";
import { PuntosDeRecogida, type PuntoAdmin } from "@/components/admin/PuntosDeRecogida";
import { ControlPasos } from "@/components/editor/ControlPasos";
import { accionGuardarEnvio } from "@/app/admin/acciones-envio";
import styles from "./page.module.css";

export type Envio = {
  id: string;
  nombre: string;
  activo: boolean;
  /** "recogida" = el cliente va a buscarlo a un punto de la lista. */
  entrega: "domicilio" | "recogida";
  precioBaseCents: number;
  pliegosIncluidos: number;
  precioPorPliegoExtraCents: number;
  /** Precio fijo pasado el corte (siguiente tramo de peso). Vacío: el base. */
  precioPasadoCorteCents: number | null;
  /** Zonas a las que llega, separadas por comas; "*" = todas. */
  zonas: string;
  /** Hojas como mucho; por encima no se ofrece. */
  hojasMaximas: number | null;
  diasMin: number;
  diasMax: number;
};

const TOPE_IMPORTE = 100_000;

const NOMBRE_ZONA: Record<string, string> = {
  peninsula: "Península",
  baleares: "Baleares",
  canarias: "Canarias",
  "ceuta-melilla": "Ceuta y Melilla",
};

function zonasLegibles(zonas: string): string {
  if (zonas.split(",").some((z) => z.trim() === "*")) return "Todas las zonas";
  return zonas
    .split(",")
    .map((z) => NOMBRE_ZONA[z.trim()] ?? z.trim())
    .join(", ");
}

export function VentanaEnvio({
  envios: enviosIniciales,
  puntos,
}: {
  envios: Envio[];
  puntos: PuntoAdmin[];
}) {
  const [envios, setEnvios] = useState(enviosIniciales);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "mal"; texto: string } | null>(null);
  const [guardando, iniciar] = useTransition();

  function guardarEnvio(envio: Envio) {
    iniciar(async () => {
      const respuesta = await accionGuardarEnvio({
        metodoId: envio.id,
        precioBaseCents: envio.precioBaseCents,
        pliegosIncluidos: envio.pliegosIncluidos,
        precioPorPliegoExtraCents: envio.precioPorPliegoExtraCents,
        precioPasadoCorteCents: envio.precioPasadoCorteCents,
        diasMin: envio.diasMin,
        diasMax: envio.diasMax,
        activo: envio.activo,
      });
      setAviso(
        respuesta.ok
          ? { tipo: "ok", texto: `«${envio.nombre}» guardado${envio.activo ? "" : " y apagado"}.` }
          : { tipo: "mal", texto: respuesta.error ?? "No se ha podido guardar." },
      );
    });
  }

  return (
    <div className={styles.ventana}>
      <div className={styles.cabecera}>
        <h1 className={styles.titulo}>Envío</h1>
      </div>

      <section className={`tarjeta ${styles.bloque}`}>
        <p className={styles.explica}>
          Cambiar estas tarifas no toca los envíos ya hechos: cada pedido guardó la suya al
          elegirla.
        </p>

        <div className={styles.metodos}>
          {envios.map((envio, i) => (
            <div key={envio.id} className={styles.envio}>
              <p className={styles.envioNombre}>
                {envio.nombre}
                {envio.entrega === "recogida" && (
                  <span className={styles.apagado}>la recoge el cliente</span>
                )}
                {!envio.activo && <span className={styles.apagado}>apagado</span>}
              </p>
              <p className={styles.explica}>
                Llega a: {zonasLegibles(envio.zonas)}
                {envio.hojasMaximas != null && ` · hasta ${envio.hojasMaximas} hojas`}
              </p>

              {/* Sin puntos no hay recogida posible, así que la tienda la
                  esconde sola. Decirlo aquí evita el rato de buscar por qué
                  no sale en el paso 3. */}
              {envio.entrega === "recogida" && !puntos.some((p) => p.activo) && (
                <p className={styles.explica}>
                  No se está ofreciendo: primero enciende al menos un punto de recogida, aquí
                  abajo.
                </p>
              )}

              <div className={styles.importes}>
                <ControlImporte
                  titulo="Precio base"
                  valorCents={envio.precioBaseCents}
                  minCents={0}
                  maxCents={TOPE_IMPORTE}
                  pasoCents={10}
                  etiquetaMenos="Bajar el precio base"
                  etiquetaMas="Subir el precio base"
                  onCambiar={(precioBaseCents) =>
                    setEnvios(envios.map((e, j) => (i === j ? { ...e, precioBaseCents } : e)))
                  }
                />
                <ControlPasos
                  titulo="Hojas incluidas"
                  valor={envio.pliegosIncluidos}
                  min={1}
                  max={999}
                  paso={1}
                  etiquetaMenos="Menos hojas incluidas"
                  etiquetaMas="Más hojas incluidas"
                  onCambiar={(pliegosIncluidos) =>
                    setEnvios(envios.map((e, j) => (i === j ? { ...e, pliegosIncluidos } : e)))
                  }
                />
                <ControlImporte
                  titulo="Precio pasadas esas hojas"
                  valorCents={envio.precioPasadoCorteCents ?? envio.precioBaseCents}
                  minCents={0}
                  maxCents={TOPE_IMPORTE}
                  pasoCents={10}
                  ayuda="El siguiente tramo de peso del transportista."
                  etiquetaMenos="Bajar el precio pasado el corte"
                  etiquetaMas="Subir el precio pasado el corte"
                  onCambiar={(precioPasadoCorteCents) =>
                    setEnvios(
                      envios.map((e, j) => (i === j ? { ...e, precioPasadoCorteCents } : e)),
                    )
                  }
                />
                <ControlImporte
                  titulo="Por hoja de más"
                  valorCents={envio.precioPorPliegoExtraCents}
                  minCents={0}
                  maxCents={TOPE_IMPORTE}
                  pasoCents={5}
                  etiquetaMenos="Bajar el suplemento por hoja"
                  etiquetaMas="Subir el suplemento por hoja"
                  onCambiar={(precioPorPliegoExtraCents) =>
                    setEnvios(
                      envios.map((e, j) => (i === j ? { ...e, precioPorPliegoExtraCents } : e)),
                    )
                  }
                />
              </div>

              <div className={styles.botonesEnvio}>
                <button
                  type="button"
                  className={styles.secundario}
                  disabled={guardando}
                  onClick={() => guardarEnvio(envio)}
                >
                  Guardar {envio.nombre}
                </button>

                {/* Se cambia y se guarda de una vez: un interruptor que hay
                    que confirmar aparte es un interruptor que se queda a
                    medias. */}
                <button
                  type="button"
                  className={styles.secundario}
                  disabled={guardando}
                  onClick={() => {
                    const cambiado = { ...envio, activo: !envio.activo };
                    setEnvios(envios.map((e, j) => (i === j ? cambiado : e)));
                    guardarEnvio(cambiado);
                  }}
                >
                  {envio.activo ? "Apagar esta forma de envío" : "Encenderla"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <PuntosDeRecogida puntos={puntos} />
      </section>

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

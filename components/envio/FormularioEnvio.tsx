"use client";

import { useActionState, useState } from "react";
import styles from "./FormularioEnvio.module.css";
import { guardarDireccion, type EstadoEnvio } from "@/app/envio/actions";
import { formatearEuros } from "@/lib/money";
import { provinciaDeCodigoPostal, zonaDeCodigoPostal } from "@/lib/shipping/espana";
import type { EnvioResumen } from "@/lib/orders";

export type OpcionEnvio = {
  metodoId: string;
  nombre: string;
  descripcion: string;
  precioCents: number;
  diasMin: number;
  diasMax: number;
};

/**
 * Paso 3: a dónde va el pedido y cómo (HU-6).
 *
 * Tres preguntas cortas y en el orden en que se piensan: quién lo recibe,
 * dónde, y cómo se lo mandamos. La provincia no se pregunta —sale sola del
 * código postal—, y cada dato que puede extrañar lleva escrito al lado para
 * qué lo queremos: pedir un teléfono sin explicar por qué es la clase de
 * cosa que hace abandonar una compra.
 */
export function FormularioEnvio({
  opciones,
  envio,
}: {
  opciones: OpcionEnvio[];
  envio: EnvioResumen | null;
}) {
  const [estado, accion, enviando] = useActionState<EstadoEnvio, FormData>(
    guardarDireccion,
    null,
  );

  const [codigoPostal, setCodigoPostal] = useState(envio?.codigoPostal ?? "");
  const [metodoId, setMetodoId] = useState(opciones[0]?.metodoId ?? "");

  const provincia = provinciaDeCodigoPostal(codigoPostal);
  const zona = zonaDeCodigoPostal(codigoPostal);

  return (
    <form action={accion} className={styles.formulario}>
      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.titulo}>Quién lo recibe</h2>

        <label className={styles.campo}>
          <span className={styles.etiqueta}>Nombre y apellidos</span>
          <input
            type="text"
            name="nombre"
            required
            autoComplete="name"
            defaultValue={envio?.nombre ?? ""}
            className={styles.entrada}
          />
        </label>

        <label className={styles.campo}>
          <span className={styles.etiqueta}>Correo</span>
          <span className={styles.ayuda}>
            Ahí te mandamos el código del pedido y el aviso de cuándo sale.
          </span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            defaultValue={envio?.email ?? ""}
            className={styles.entrada}
          />
        </label>

        <label className={styles.campo}>
          <span className={styles.etiqueta}>Teléfono</span>
          <span className={styles.ayuda}>
            Lo pide el transportista para avisarte antes de entregar. No lo usamos para nada
            más.
          </span>
          <input
            type="tel"
            name="telefono"
            required
            autoComplete="tel"
            inputMode="tel"
            placeholder="600 123 456"
            defaultValue={envio?.telefono ?? ""}
            className={styles.entrada}
          />
        </label>
      </section>

      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.titulo}>Dónde lo llevamos</h2>

        <label className={styles.campo}>
          <span className={styles.etiqueta}>Calle y número</span>
          <input
            type="text"
            name="calle"
            required
            autoComplete="street-address"
            defaultValue={envio?.calle ?? ""}
            className={styles.entrada}
          />
        </label>

        <label className={styles.campo}>
          <span className={styles.etiqueta}>
            Piso, puerta, escalera… <span className={styles.opcional}>si hace falta</span>
          </span>
          <input
            type="text"
            name="detalle"
            defaultValue={envio?.detalle ?? ""}
            className={styles.entrada}
          />
        </label>

        <div className={styles.pareja}>
          <label className={styles.campo}>
            <span className={styles.etiqueta}>Código postal</span>
            <input
              type="text"
              name="codigoPostal"
              required
              inputMode="numeric"
              maxLength={5}
              autoComplete="postal-code"
              value={codigoPostal}
              onChange={(e) => setCodigoPostal(e.target.value.replace(/\D/g, "").slice(0, 5))}
              className={`dato ${styles.entrada}`}
            />
          </label>

          <label className={styles.campo}>
            <span className={styles.etiqueta}>Ciudad</span>
            <input
              type="text"
              name="ciudad"
              required
              autoComplete="address-level2"
              defaultValue={envio?.ciudad ?? ""}
              className={styles.entrada}
            />
          </label>
        </div>

        {/* La provincia no se pregunta: sale del código postal. Un campo
            menos que rellenar y un error menos que cometer. */}
        {provincia && (
          <p className={styles.provincia}>
            Provincia: <strong>{provincia}</strong>
          </p>
        )}
        {codigoPostal.length === 5 && !provincia && (
          <p className={styles.errorCampo}>Ese código postal no existe en España.</p>
        )}

        {/* Fuera de la península el envío cambia de precio, de plazo y de
            papeleo. Decirlo ahora evita una reclamación después. */}
        {zona && zona !== "peninsula" && (
          <p className={styles.avisoZona}>
            {zona === "baleares"
              ? "Baleares: el transportista puede tardar un día más de lo indicado."
              : "Fuera de la península: el paquete pasa por aduana, puede tardar más y llevar gastos aparte. Te escribiremos para confirmarlo antes de cobrarte."}
          </p>
        )}
      </section>

      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.titulo}>Cómo lo mandamos</h2>
        <p className={styles.nota}>
          Las hojas van <strong>planas, en sobre rígido</strong>. Nunca dobladas ni enrolladas:
          el vinilo se queda con la curva y cuesta pegarlo.
        </p>

        <div className={styles.opciones} role="radiogroup" aria-label="Forma de envío">
          {opciones.map((opcion) => (
            <label
              key={opcion.metodoId}
              className={`${styles.opcion} ${
                metodoId === opcion.metodoId ? styles.opcionElegida : ""
              }`}
            >
              <input
                type="radio"
                name="metodoId"
                value={opcion.metodoId}
                checked={metodoId === opcion.metodoId}
                onChange={() => setMetodoId(opcion.metodoId)}
                className={styles.radio}
              />
              <span className={styles.opcionDatos}>
                <span className={styles.opcionNombre}>{opcion.nombre}</span>
                <span className={styles.opcionDescripcion}>{opcion.descripcion}</span>
              </span>
              <span className={`dato ${styles.opcionPrecio}`}>
                {opcion.precioCents === 0 ? "Gratis" : formatearEuros(opcion.precioCents)}
              </span>
            </label>
          ))}
        </div>
      </section>

      {estado && !estado.ok && (
        <p className={styles.error} role="alert">
          {estado.error}
        </p>
      )}
      {estado?.ok && (
        <p className={styles.guardado} role="status">
          Dirección guardada. El total de la derecha ya incluye el envío.
        </p>
      )}

      <button type="submit" className={`boton ${styles.guardar}`} disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar la dirección"}
      </button>
    </form>
  );
}

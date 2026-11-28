"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import styles from "./FormularioEnvio.module.css";
import { buscarMunicipios, guardarDireccion, type EstadoEnvio } from "@/app/envio/actions";
import { formatearEuros } from "@/lib/money";
import { llegaA, provinciaDeCodigoPostal, zonaDeCodigoPostal } from "@/lib/shipping/espana";
import type { FormaDeEntrega } from "@/lib/shipping/tarifas";
import type { PuntoDeRecogida } from "@/lib/shipping/recogida";
import type { Municipio } from "@/lib/shipping/municipios";
import type { EnvioResumen } from "@/lib/orders";

export type OpcionEnvio = {
  metodoId: string;
  nombre: string;
  descripcion: string;
  entrega: FormaDeEntrega;
  /** Zonas a las que llega, separadas por comas; "*" = todas. */
  zonas: string;
  precioCents: number;
  diasMin: number;
  diasMax: number;
};

/**
 * Paso 3: a dónde va el pedido y cómo (HU-6).
 *
 * Preguntas cortas y en el orden en que se piensan: quién lo recibe, cómo
 * lo recibe, y solo entonces dónde. **Ese orden importa**: si el cliente va
 * a recogerlo en un locker, su dirección no hace falta para nada, y pedirla
 * para luego tirarla es hacerle teclear de balde (FR-018a).
 *
 * Cuando sí hace falta, del código postal salen la ciudad y la provincia,
 * así que son dos campos menos que teclear y dos errores menos que cometer
 * (FR-016c). Cuando un código lo comparten varios pueblos —el 18 % de los
 * de España— no se adivina: se pregunta cuál.
 *
 * Y cada dato que puede extrañar lleva escrito al lado para qué lo
 * queremos: pedir un teléfono sin explicar por qué es la clase de cosa que
 * hace abandonar una compra.
 */
export function FormularioEnvio({
  opciones,
  puntos,
  envio,
}: {
  opciones: OpcionEnvio[];
  puntos: PuntoDeRecogida[];
  envio: EnvioResumen | null;
}) {
  const [estado, accion, enviando] = useActionState<EstadoEnvio, FormData>(
    guardarDireccion,
    null,
  );

  // Lo que ya se eligió antes manda sobre el valor de partida: quien vuelve
  // atrás a corregir el teléfono no debe encontrarse el envío cambiado.
  const [metodoId, setMetodoId] = useState(
    opciones.find((o) => o.metodoId === envio?.metodoId)?.metodoId ??
      opciones[0]?.metodoId ??
      "",
  );
  const [puntoId, setPuntoId] = useState(
    puntos.find((p) => p.id === envio?.puntoId)?.id ??
      (puntos.length === 1 ? puntos[0].id : ""),
  );

  const [codigoPostal, setCodigoPostal] = useState(envio?.codigoPostal ?? "");

  // Municipios de ese código postal: null mientras no se han consultado.
  const [municipios, setMunicipios] = useState<Municipio[] | null>(null);
  const [ciudad, setCiudad] = useState(envio?.ciudad ?? "");
  const [escribirCiudad, setEscribirCiudad] = useState(false);
  const [buscando, iniciarBusqueda] = useTransition();

  // Cada tarifa llega a unas zonas: mientras no hay código postal se
  // enseñan las de la península, y la recogida en mano siempre.
  const zona = zonaDeCodigoPostal(codigoPostal);
  const visibles = opciones.filter(
    (o) => o.entrega === "recogida" || llegaA(o.zonas, zona ?? "peninsula"),
  );
  const sinEnvioACasa = zona !== null && !visibles.some((o) => o.entrega === "domicilio");
  // Si la elegida ya no llega a ese código postal, pasa a la primera que sí.
  const elegido = visibles.some((o) => o.metodoId === metodoId)
    ? metodoId
    : (visibles[0]?.metodoId ?? "");

  const metodo = visibles.find((o) => o.metodoId === elegido) ?? null;
  const recoge = metodo?.entrega === "recogida";

  // Lo que se ahorra por ir a buscarlo, frente al envío a casa más barato.
  // Es el motivo entero de la opción, así que se dice con un número.
  const masBaratoACasa = visibles
    .filter((o) => o.entrega === "domicilio")
    .reduce<number | null>(
      (min, o) => (min === null ? o.precioCents : Math.min(min, o.precioCents)),
      null,
    );

  /**
   * En cuanto hay cinco dígitos se preguntan los municipios (FR-016c). Si
   * solo hay uno, se rellena solo: la mayoría de los códigos postales son
   * de un único pueblo y no tiene sentido hacerlo teclear.
   */
  useEffect(() => {
    if (recoge || codigoPostal.length !== 5) {
      setMunicipios(null);
      return;
    }

    let cancelado = false;
    iniciarBusqueda(async () => {
      const lista = await buscarMunicipios(codigoPostal);
      if (cancelado) return;

      setMunicipios(lista);
      if (lista.length === 1) {
        setCiudad(lista[0].nombre);
        setEscribirCiudad(false);
      } else if (lista.length === 0) {
        setEscribirCiudad(true);
      } else if (!lista.some((m) => m.nombre === ciudad)) {
        setCiudad("");
        setEscribirCiudad(false);
      }
    });

    return () => {
      cancelado = true;
    };
    // `ciudad` no entra a propósito: solo se consulta al cambiar el código.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoPostal, recoge]);

  // La provincia del municipio manda sobre la del código postal: hay
  // códigos que cruzan la frontera provincial.
  const provincia =
    municipios?.find((m) => m.nombre === ciudad)?.provincia ??
    provinciaDeCodigoPostal(codigoPostal);
  const hayQueElegir = municipios !== null && municipios.length > 1 && !escribirCiudad;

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
            {recoge
              ? "Ahí llega el aviso de que ya está en el punto, con el código para abrirlo. No lo usamos para nada más."
              : "Lo pide el transportista para avisarte antes de entregar. No lo usamos para nada más."}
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

      {/* Primero cómo, y después dónde: si lo recoge él, su dirección no
          hace falta y no se le pide. */}
      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.titulo}>Cómo lo recibes</h2>
        <p className={styles.nota}>
          Tus stickers van <strong>sueltos, ya cortados</strong>, en un sobre con un cartón
          para que lleguen planos. El envío se cobra por lo que pesan.
        </p>

        <div className={styles.opciones} role="radiogroup" aria-label="Forma de envío">
          {visibles.map((opcion) => {
            const ahorro =
              opcion.entrega === "recogida" && masBaratoACasa !== null
                ? masBaratoACasa - opcion.precioCents
                : 0;

            return (
              <label
                key={opcion.metodoId}
                className={`${styles.opcion} ${
                  elegido === opcion.metodoId ? styles.opcionElegida : ""
                }`}
              >
                <input
                  type="radio"
                  name="metodoId"
                  value={opcion.metodoId}
                  checked={elegido === opcion.metodoId}
                  onChange={() => setMetodoId(opcion.metodoId)}
                  className={styles.radio}
                />
                <span className={styles.opcionDatos}>
                  <span className={styles.opcionNombre}>{opcion.nombre}</span>
                  <span className={styles.opcionDescripcion}>{opcion.descripcion}</span>
                  {ahorro > 0 && (
                    <span className={styles.ahorro}>
                      Te ahorras <span className="dato">{formatearEuros(ahorro)}</span> frente a
                      llevarlo a casa
                    </span>
                  )}
                </span>
                <span className={`dato ${styles.opcionPrecio}`}>
                  {opcion.precioCents === 0 ? "Sin coste" : formatearEuros(opcion.precioCents)}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {recoge ? (
        <section className={`tarjeta ${styles.bloque}`}>
          <h2 className={styles.titulo}>Dónde lo recoges</h2>
          <p className={styles.nota}>
            Te avisamos cuando esté dentro, con el código para abrirlo. No hace falta que
            estés en casa esperando.
          </p>

          <div className={styles.opciones} role="radiogroup" aria-label="Punto de recogida">
            {puntos.map((punto) => (
              <label
                key={punto.id}
                className={`${styles.opcion} ${styles.opcionPunto} ${
                  puntoId === punto.id ? styles.opcionElegida : ""
                }`}
              >
                <input
                  type="radio"
                  name="puntoId"
                  value={punto.id}
                  required
                  checked={puntoId === punto.id}
                  onChange={() => setPuntoId(punto.id)}
                  className={styles.radio}
                />
                <span className={styles.opcionDatos}>
                  <span className={styles.opcionNombre}>{punto.nombre}</span>
                  <span className={styles.opcionDescripcion}>
                    {punto.detalle ? `${punto.calle}, ${punto.detalle}` : punto.calle} ·{" "}
                    <span className="dato">{punto.codigoPostal}</span> {punto.ciudad}
                  </span>
                  {punto.horario && (
                    <span className={styles.opcionDescripcion}>Abierto: {punto.horario}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </section>
      ) : (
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
              <span className={styles.etiqueta}>
                {hayQueElegir ? "¿Cuál de estos?" : "Ciudad o pueblo"}
              </span>
              {buscando && <span className={styles.ayuda}>Buscando…</span>}

              {hayQueElegir ? (
                <select
                  name="ciudad"
                  required
                  value={ciudad}
                  onChange={(e) => {
                    if (e.target.value === "__otra__") {
                      setEscribirCiudad(true);
                      setCiudad("");
                      return;
                    }
                    setCiudad(e.target.value);
                  }}
                  className={styles.entrada}
                >
                  <option value="">Elige el tuyo</option>
                  {municipios!.map((municipio) => (
                    <option key={municipio.nombre} value={municipio.nombre}>
                      {municipio.nombre}
                    </option>
                  ))}
                  <option value="__otra__">No está en la lista…</option>
                </select>
              ) : (
                <input
                  type="text"
                  name="ciudad"
                  required
                  autoComplete="address-level2"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  className={styles.entrada}
                />
              )}
            </label>
          </div>

          {/* Un código postal puede cubrir varios pueblos: en vez de adivinar,
              se pregunta. Pasa en el 18 % de los códigos de España. */}
          {hayQueElegir && (
            <p className={styles.ayudaMunicipios}>
              Este código postal lo comparten{" "}
              <span className="dato">{municipios!.length}</span> municipios.
            </p>
          )}
          {municipios !== null && municipios.length === 0 && codigoPostal.length === 5 && (
            <p className={styles.ayudaMunicipios}>
              No tenemos ese código postal en la lista. Escribe la ciudad a mano y lo
              comprobamos nosotros.
            </p>
          )}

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
              {sinEnvioACasa
                ? "De momento no enviamos a Canarias, Ceuta ni Melilla. Si puedes, elige la recogida en mano en Barcelona."
                : zona === "baleares"
                ? "Baleares: el transportista puede tardar un día más de lo indicado."
                : "Fuera de la península: el paquete pasa por aduana, puede tardar más y llevar gastos aparte. Te escribiremos para confirmarlo antes de cobrarte."}
            </p>
          )}
        </section>
      )}

      {estado && !estado.ok && (
        <p className={styles.error} role="alert">
          {estado.error}
        </p>
      )}
      {estado?.ok && (
        <p className={styles.guardado} role="status">
          {recoge
            ? "Guardado. El total de la derecha ya incluye la recogida."
            : "Dirección guardada. El total de la derecha ya incluye el envío."}
        </p>
      )}

      <button type="submit" className={`boton ${styles.guardar}`} disabled={enviando}>
        {enviando ? "Guardando…" : recoge ? "Guardar la recogida" : "Guardar la dirección"}
      </button>
    </form>
  );
}

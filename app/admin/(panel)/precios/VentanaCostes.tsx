"use client";

import { useMemo, useState, useTransition } from "react";
import { ControlImporte } from "@/components/admin/ControlImporte";
import { ControlPasos } from "@/components/editor/ControlPasos";
import { formatearEuros } from "@/lib/money";
import {
  aCentimos,
  costeDeHoja,
  pesoPorCiento,
  suplementoDeCorte,
  tramosDeCorte,
  type Consumibles,
  type Taller,
  type TramosGuardados,
} from "@/lib/pricing";
import {
  accionArchivarMaterial,
  accionBorrarMaterial,
  accionGuardarMaterial,
  accionGuardarTaller,
} from "@/app/admin/acciones-costes";
import { BloqueCantidad, type AjustesCantidadPanel } from "./BloqueCantidad";
import styles from "./page.module.css";

export type Material = Consumibles & {
  id: string;
  nombre: string;
  descripcion: string;
  muestra: string;
  activo: boolean;
  orden: number;
  precioHojaCents: number;
};

const TOPE_IMPORTE = 100_000;
/** El mismo número que FR-007a: lo que cabe en una hoja con el tamaño mínimo. */
const PIEZAS_HOJA_LLENA = 96;

function contribucion(milesimas: number, total: number): string {
  const pct = pesoPorCiento(milesimas, total);
  return `${formatearEuros(aCentimos(milesimas))} · ${pct.toFixed(1)} % de una hoja llena`;
}

export function VentanaCostes({
  materiales,
  taller: tallerInicial,
  tramos: tramosIniciales,
  ivaPorMil,
  cantidad,
  cantidadSinTabla,
}: {
  materiales: Material[];
  taller: Taller;
  tramos: TramosGuardados;
  ivaPorMil: number;
  cantidad: AjustesCantidadPanel;
  cantidadSinTabla: boolean;
}) {
  const [elegido, setElegido] = useState(materiales[0]?.id ?? "");
  const [borradores, setBorradores] = useState<Record<string, Material>>(() =>
    Object.fromEntries(materiales.map((m) => [m.id, m])),
  );
  const [taller, setTaller] = useState(tallerInicial);
  const [tramos, setTramos] = useState(tramosIniciales);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "mal"; texto: string } | null>(null);
  const [guardando, iniciar] = useTransition();

  const material = borradores[elegido];

  // La misma cuenta que hace el servidor al cobrar, para que lo que se ve
  // aquí sea exactamente lo que le va a pasar al dueño (constitución IV).
  const coste = useMemo(
    () =>
      material
        ? costeDeHoja(
            PIEZAS_HOJA_LLENA,
            {
              materialCents: material.materialCents,
              tintaCents: material.tintaCents,
              laminadoCents: material.laminadoCents,
            },
            taller,
          )
        : null,
    [material, taller],
  );

  // Lo que se cobra por esa misma hoja llena, y lo que le queda al taller
  // quitando el IVA y el coste.
  const venta = material
    ? material.precioHojaCents + suplementoDeCorte(PIEZAS_HOJA_LLENA, tramosDeCorte(tramos))
    : 0;
  const ventaNeta = Math.round((venta * 1000) / (1000 + ivaPorMil));
  const margen = coste ? ventaNeta - coste.totalCents : 0;

  if (!material) {
    return <p className={styles.vacio}>Todavía no hay materiales que configurar.</p>;
  }

  function cambiarMaterial(cambios: Partial<Material>) {
    setBorradores((previos) => ({ ...previos, [elegido]: { ...previos[elegido], ...cambios } }));
    setAviso(null);
  }

  function contar(respuesta: { ok: boolean; error?: string }, exito: string) {
    setAviso(
      respuesta.ok
        ? { tipo: "ok", texto: exito }
        : { tipo: "mal", texto: respuesta.error ?? "No se ha podido guardar." },
    );
  }

  function guardarMaterial() {
    iniciar(async () =>
      contar(
        await accionGuardarMaterial({
          acabadoId: material.id,
          nombre: material.nombre,
          descripcion: material.descripcion,
          muestra: material.muestra,
          orden: material.orden,
          activo: material.activo,
          materialCents: material.materialCents,
          tintaCents: material.tintaCents,
          laminadoCents: material.laminadoCents,
          precioHojaCents: material.precioHojaCents,
        }),
        `«${material.nombre}» guardado.`,
      ),
    );
  }

  function guardarTaller() {
    iniciar(async () =>
      contar(await accionGuardarTaller({ ...taller, ...tramos }), "Taller y suplemento de corte guardados."),
    );
  }

  function archivar() {
    if (!confirm(`¿Sacar «${material.nombre}» del catálogo? Los pedidos ya pagados no se tocan.`)) {
      return;
    }
    iniciar(async () => {
      const respuesta = await accionArchivarMaterial(material.id);
      contar(respuesta, `«${material.nombre}» archivado.`);
    });
  }

  function borrar() {
    if (!confirm(`¿Borrar «${material.nombre}» del todo? No se puede deshacer.`)) return;
    iniciar(async () => {
      const respuesta = await accionBorrarMaterial(material.id);
      contar(respuesta, `«${material.nombre}» borrado.`);
      if (respuesta.ok) window.location.reload();
    });
  }

  return (
    <div className={styles.ventana}>
      <div className={styles.cabecera}>
        <h1 className={styles.titulo}>Costes y precio</h1>
      </div>

      <div className={styles.dosColumnas}>
        {/* ---------- Lo que consume cada material ---------- */}
        <section className={`tarjeta ${styles.bloque}`}>
          <h2 className={styles.subtitulo}>Lo que consume una hoja de {material.nombre}</h2>
          <p className={styles.explica}>
            Material, tinta y laminado son los únicos gastos que cambian de un acabado a otro. El
            resto lo pone el taller y es igual para todos — está a la derecha.
          </p>

          <div className={styles.chips} role="tablist" aria-label="Elegir material">
            {materiales.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={m.id === elegido}
                className={`${styles.chip} ${m.id === elegido ? styles.chipActiva : ""}`}
                onClick={() => setElegido(m.id)}
              >
                {m.nombre}
                {!m.activo && " (archivado)"}
              </button>
            ))}
          </div>

          <div className={styles.importes}>
            <ControlImporte
              titulo="Material"
              valorCents={material.materialCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              etiquetaMenos="Bajar el coste de material"
              etiquetaMas="Subir el coste de material"
              ayuda={coste ? contribucion(coste.materialMilesimas, coste.totalMilesimas) : undefined}
              onCambiar={(materialCents) => cambiarMaterial({ materialCents })}
            />
            <ControlImporte
              titulo="Tinta"
              valorCents={material.tintaCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              etiquetaMenos="Bajar el coste de tinta"
              etiquetaMas="Subir el coste de tinta"
              ayuda={coste ? contribucion(coste.tintaMilesimas, coste.totalMilesimas) : undefined}
              onCambiar={(tintaCents) => cambiarMaterial({ tintaCents })}
            />
            <ControlImporte
              titulo="Laminado"
              valorCents={material.laminadoCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              etiquetaMenos="Bajar el coste de laminado"
              etiquetaMas="Subir el coste de laminado"
              ayuda={coste ? contribucion(coste.laminadoMilesimas, coste.totalMilesimas) : undefined}
              onCambiar={(laminadoCents) => cambiarMaterial({ laminadoCents })}
            />
          </div>

          <p className={styles.grupoTitulo}>Precio de venta</p>
          <div className={styles.importes}>
            <ControlImporte
              titulo="Precio de una hoja, IVA incluido"
              valorCents={material.precioHojaCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={50}
              etiquetaMenos="Bajar el precio de la hoja"
              etiquetaMas="Subir el precio de la hoja"
              ayuda="Cada hoja empezada se cobra entera. El suplemento de corte se suma aparte."
              onCambiar={(precioHojaCents) => cambiarMaterial({ precioHojaCents })}
            />
          </div>

          {coste && (
            <p className={styles.resumen}>
              Una hoja llena de {material.nombre} ({PIEZAS_HOJA_LLENA} piezas de 30 mm) cuesta{" "}
              <strong className="dato">{formatearEuros(coste.totalCents)}</strong> y se vende a{" "}
              <strong className="dato">{formatearEuros(venta)}</strong> con el corte. Sin IVA te
              quedan <strong className="dato">{formatearEuros(margen)}</strong>.
            </p>
          )}

          <div className={styles.botones}>
            <button type="button" className={styles.secundario} disabled={guardando} onClick={guardarMaterial}>
              Guardar {material.nombre}
            </button>
            <button type="button" className={styles.secundario} disabled={guardando} onClick={archivar}>
              Archivar
            </button>
            <button
              type="button"
              className={`${styles.secundario} ${styles.peligro}`}
              disabled={guardando}
              onClick={borrar}
            >
              Borrar del todo
            </button>
          </div>
        </section>

        {/* ---------- Lo que pone el taller, igual para todos ---------- */}
        <section className={`tarjeta ${styles.bloque}`}>
          <h2 className={styles.subtitulo}>Lo que pone el taller</h2>
          <p className={styles.explica}>
            Ocho partidas, cada una un número suelto. Las cuatro que van «cada 100» son fracciones
            de céntimo por unidad: escritas sueltas se redondearían a cero y desaparecerían de la
            cuenta.
          </p>

          <p className={styles.grupoTitulo}>Por hoja, dé igual las piezas que lleve</p>
          <div className={styles.importes}>
            <ControlImporte
              titulo="Mano de obra"
              valorCents={taller.manoDeObraCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={5}
              ayuda={coste ? contribucion(coste.manoDeObraMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar la mano de obra"
              etiquetaMas="Subir la mano de obra"
              onCambiar={(manoDeObraCents) => setTaller({ ...taller, manoDeObraCents })}
            />
            <ControlImporte
              titulo="Embalaje"
              valorCents={taller.embalajeCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              ayuda={coste ? contribucion(coste.embalajeMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar el embalaje"
              etiquetaMas="Subir el embalaje"
              onCambiar={(embalajeCents) => setTaller({ ...taller, embalajeCents })}
            />
            <ControlImporte
              titulo="Merma"
              valorCents={taller.mermaCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              ayuda={coste ? contribucion(coste.mermaMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar la merma"
              etiquetaMas="Subir la merma"
              onCambiar={(mermaCents) => setTaller({ ...taller, mermaCents })}
            />
            <ControlImporte
              titulo="Gastos generales"
              valorCents={taller.gastosGeneralesCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={1}
              ayuda={coste ? contribucion(coste.gastosGeneralesMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar los gastos generales"
              etiquetaMas="Subir los gastos generales"
              onCambiar={(gastosGeneralesCents) => setTaller({ ...taller, gastosGeneralesCents })}
            />
            <ControlImporte
              titulo="Energía cada 100 hojas"
              valorCents={taller.energiaPor100HojasCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={5}
              ayuda={coste ? contribucion(coste.energiaMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar la energía"
              etiquetaMas="Subir la energía"
              onCambiar={(energiaPor100HojasCents) => setTaller({ ...taller, energiaPor100HojasCents })}
            />
            <ControlImporte
              titulo="Amortización cada 100 hojas"
              valorCents={taller.amortizacionPor100HojasCents}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={10}
              ayuda={coste ? contribucion(coste.amortizacionMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar la amortización"
              etiquetaMas="Subir la amortización"
              onCambiar={(amortizacionPor100HojasCents) =>
                setTaller({ ...taller, amortizacionPor100HojasCents })
              }
            />
          </div>

          <p className={styles.grupoTitulo}>Por pieza, sube con cuántas lleve la hoja</p>
          <div className={styles.importes}>
            <ControlImporte
              titulo="Corte, cada 100 piezas"
              valorCents={taller.corteCentsPor100Piezas}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={5}
              ayuda={coste ? contribucion(coste.corteMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar el coste de corte"
              etiquetaMas="Subir el coste de corte"
              onCambiar={(corteCentsPor100Piezas) => setTaller({ ...taller, corteCentsPor100Piezas })}
            />
            <ControlImporte
              titulo="Retirar sobrante, cada 100 piezas"
              valorCents={taller.retirarCentsPor100Piezas}
              minCents={0}
              maxCents={TOPE_IMPORTE}
              pasoCents={5}
              ayuda={coste ? contribucion(coste.retirarMilesimas, coste.totalMilesimas) : undefined}
              etiquetaMenos="Bajar el coste de retirar sobrante"
              etiquetaMas="Subir el coste de retirar sobrante"
              onCambiar={(retirarCentsPor100Piezas) => setTaller({ ...taller, retirarCentsPor100Piezas })}
            />
          </div>

          <p className={styles.grupoTitulo}>Suplemento de corte, por hoja</p>
          <p className={styles.explica}>
            Se suma al precio de la hoja según cuántas piezas lleve. Manda el tramo más alto que
            alcance.
          </p>
          <div className={styles.importes}>
            {([1, 2, 3] as const).map((n) => {
              const desde = `corteTramo${n}Desde` as const;
              const importe = `corteTramo${n}Cents` as const;
              return (
                <div key={n} className={styles.tramo}>
                  <ControlPasos
                    titulo={`Tramo ${n}: desde cuántas piezas`}
                    valor={tramos[desde]}
                    unidad="uds"
                    min={1}
                    max={999}
                    paso={1}
                    decimales={0}
                    etiquetaMenos={`Bajar las piezas del tramo ${n}`}
                    etiquetaMas={`Subir las piezas del tramo ${n}`}
                    onCambiar={(x) => setTramos({ ...tramos, [desde]: Math.round(x) })}
                  />
                  <ControlImporte
                    titulo={`Tramo ${n}: suplemento`}
                    valorCents={tramos[importe]}
                    minCents={0}
                    maxCents={TOPE_IMPORTE}
                    pasoCents={50}
                    etiquetaMenos={`Bajar el suplemento del tramo ${n}`}
                    etiquetaMas={`Subir el suplemento del tramo ${n}`}
                    onCambiar={(cents) => setTramos({ ...tramos, [importe]: cents })}
                  />
                </div>
              );
            })}
          </div>

          <div className={styles.botones}>
            <button type="button" className={styles.secundario} disabled={guardando} onClick={guardarTaller}>
              Guardar taller y corte
            </button>
          </div>
        </section>
      </div>

      <BloqueCantidad
        inicial={cantidad}
        material={{
          nombre: material.nombre,
          materialCents: material.materialCents,
          tintaCents: material.tintaCents,
          laminadoCents: material.laminadoCents,
          precioHojaCents: material.precioHojaCents,
        }}
        taller={taller}
        tramosCorte={tramos}
        sinTabla={cantidadSinTabla}
      />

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

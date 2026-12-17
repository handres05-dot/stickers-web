"use client";

import { useMemo, useState, useTransition } from "react";
import { ControlPasos } from "@/components/editor/ControlPasos";
import { formatearEuros } from "@/lib/money";
import {
  precioDeHoja,
  precioPliegoCents,
  tramosDeVolumen,
  type Consumibles,
  type Taller,
  type TramosGuardados,
} from "@/lib/pricing";
import { tramosDeCorte } from "@/lib/pricing";
import {
  DESCUENTOS_RECOMENDADOS,
  MAX_TAMANOS,
  TAMANO_MAX_MM,
  TAMANO_MIN_MM,
  escribirTamanos,
  leerTamanos,
} from "@/lib/cantidad/ajustes";
import { HOJAS_OFRECIDAS, piezasPorHoja } from "@/lib/cantidad/calculo";
import { accionGuardarCantidad } from "@/app/admin/acciones-costes";
import styles from "./page.module.css";

/**
 * "Pedidos por cantidad": el producto de un diseño repetido (17-12-2026).
 *
 * Va aquí, al final de Costes, y no en una pestaña nueva, porque lo único
 * que se configura es precio: qué tamaños se ofrecen y cuánto se descuenta
 * según las hojas que lleve el pedido.
 *
 * El descuento se escribe **en porcentaje sobre el precio de hoja de cada
 * material**, no en euros: así una sola escalera vale para los cinco
 * acabados, en vez de veinte casillas que habría que repasar cada vez que
 * se mueve un precio.
 */

export type AjustesCantidadPanel = {
  activa: boolean;
  tamanosMm: number[];
  minimoHojas: number;
  volumenTramo1Desde: number;
  volumenTramo1PorMil: number;
  volumenTramo2Desde: number;
  volumenTramo2PorMil: number;
  volumenTramo3Desde: number;
  volumenTramo3PorMil: number;
  volumenTramo4Desde: number;
  volumenTramo4PorMil: number;
};

type Props = {
  inicial: AjustesCantidadPanel;
  /** El material que está abierto arriba, con sus costes sin guardar. */
  material: Consumibles & { nombre: string; precioHojaCents: number };
  taller: Taller;
  tramosCorte: TramosGuardados;
  /** true si la tabla todavía no existe en esta base de datos. */
  sinTabla: boolean;
};

/** El precio por unidad lleva dos decimales de céntimo: 0,56 €, no 1 €. */
function porUnidad(cents: number): string {
  return `${(cents / 100).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

const TAMANOS_POSIBLES = [20, 30, 40, 50, 60, 70, 80, 100, 120, 150] as const;

export function BloqueCantidad({ inicial, material, taller, tramosCorte, sinTabla }: Props) {
  const [ajustes, setAjustes] = useState(inicial);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "mal"; texto: string } | null>(null);
  const [guardando, iniciar] = useTransition();
  const [tamanoPrueba, setTamanoPrueba] = useState(
    inicial.tamanosMm[Math.floor(inicial.tamanosMm.length / 2)] ?? 50,
  );

  const tamanos = ajustes.tamanosMm;
  const prueba = tamanos.includes(tamanoPrueba) ? tamanoPrueba : (tamanos[0] ?? 50);
  const porHoja = piezasPorHoja(prueba);

  // La misma cuenta que se le va a cobrar al cliente, con el material que
  // está abierto arriba y sus costes aún sin guardar.
  const filas = useMemo(() => {
    const volumen = tramosDeVolumen(ajustes);
    const precioHoja = precioDeHoja(porHoja, material, taller, {
      precioHojaCents: material.precioHojaCents,
      suplementosCorte: tramosDeCorte(tramosCorte),
    }).precioCents;

    return HOJAS_OFRECIDAS.filter((hojas) => hojas >= ajustes.minimoHojas).map((hojas) => {
      const totalCents = precioPliegoCents({
        preciosPorHojaCents: [precioHoja],
        copiasCompletas: hojas,
        volumen,
      });
      const unidades = hojas * porHoja;
      return {
        hojas,
        unidades,
        totalCents,
        porHojaCents: Math.round(totalCents / hojas),
        porUnidadCents: unidades > 0 ? totalCents / unidades : 0,
      };
    });
  }, [ajustes, material, taller, tramosCorte, porHoja]);

  function cambiar(cambios: Partial<AjustesCantidadPanel>) {
    setAjustes((previos) => ({ ...previos, ...cambios }));
    setAviso(null);
  }

  function alternarTamano(mm: number) {
    const puesto = tamanos.includes(mm);
    if (!puesto && tamanos.length >= MAX_TAMANOS) {
      setAviso({ tipo: "mal", texto: `Como mucho ${MAX_TAMANOS} tamaños.` });
      return;
    }
    const nuevos = puesto ? tamanos.filter((t) => t !== mm) : [...tamanos, mm];
    cambiar({ tamanosMm: leerTamanos(escribirTamanos(nuevos)) });
  }

  function ponerRecomendados() {
    cambiar({
      volumenTramo1Desde: DESCUENTOS_RECOMENDADOS[0].desdeHojas,
      volumenTramo1PorMil: DESCUENTOS_RECOMENDADOS[0].descuentoPorMil,
      volumenTramo2Desde: DESCUENTOS_RECOMENDADOS[1].desdeHojas,
      volumenTramo2PorMil: DESCUENTOS_RECOMENDADOS[1].descuentoPorMil,
      volumenTramo3Desde: DESCUENTOS_RECOMENDADOS[2].desdeHojas,
      volumenTramo3PorMil: DESCUENTOS_RECOMENDADOS[2].descuentoPorMil,
      volumenTramo4Desde: DESCUENTOS_RECOMENDADOS[3].desdeHojas,
      volumenTramo4PorMil: DESCUENTOS_RECOMENDADOS[3].descuentoPorMil,
    });
  }

  function guardar() {
    iniciar(async () => {
      const respuesta = await accionGuardarCantidad(ajustes);
      setAviso(
        respuesta.ok
          ? { tipo: "ok", texto: "Pedidos por cantidad guardado." }
          : { tipo: "mal", texto: respuesta.error },
      );
    });
  }

  return (
    <section className={`tarjeta ${styles.bloque}`}>
      <h2 className={styles.subtitulo}>Pedidos por cantidad</h2>
      <p className={styles.explica}>
        Un diseño repetido hasta llenar la hoja. El cliente elige tamaño y unidades; las unidades
        son siempre hojas llenas, porque media hoja se imprime, se corta y se paga igual que una
        entera.
      </p>

      {sinTabla && (
        <p className={`${styles.mensaje} ${styles.mensajeMal}`}>
          La tabla de pedidos por cantidad todavía no existe en esta base de datos. Mira
          DESPLIEGUE.md: hay un SQL que crearla.
        </p>
      )}

      <label className={styles.interruptor}>
        <input
          type="checkbox"
          checked={ajustes.activa}
          onChange={(evento) => cambiar({ activa: evento.target.checked })}
        />
        <span>Ofrecer stickers por cantidad en la tienda</span>
      </label>
      <p className={styles.explica}>
        Apagado, la tarjeta desaparece de la portada y la dirección /cantidad no existe.
      </p>

      <p className={styles.grupoTitulo}>Tamaños que se ofrecen</p>
      <div className={styles.chips}>
        {TAMANOS_POSIBLES.filter((mm) => mm >= TAMANO_MIN_MM && mm <= TAMANO_MAX_MM).map((mm) => (
          <button
            key={mm}
            type="button"
            aria-pressed={tamanos.includes(mm)}
            className={`${styles.chip} ${tamanos.includes(mm) ? styles.chipActiva : ""}`}
            onClick={() => alternarTamano(mm)}
          >
            {mm / 10} cm
            <span className={styles.chipPie}> · {piezasPorHoja(mm)}/hoja</span>
          </button>
        ))}
      </div>

      <p className={styles.grupoTitulo}>Descuento por hojas del pedido</p>
      <p className={styles.explica}>
        En porcentaje sobre el precio de hoja de cada material, para que la misma escalera valga
        para los cinco acabados. Manda el tramo más alto que alcance el pedido.
      </p>
      <div className={styles.importes}>
        {([1, 2, 3, 4] as const).map((n) => {
          const desde = `volumenTramo${n}Desde` as const;
          const descuento = `volumenTramo${n}PorMil` as const;
          return (
            <div key={n} className={styles.tramo}>
              <ControlPasos
                titulo={`Tramo ${n}: desde`}
                valor={ajustes[desde]}
                unidad="hojas"
                min={1}
                max={999}
                paso={1}
                decimales={0}
                etiquetaMenos={`Bajar las hojas del tramo ${n}`}
                etiquetaMas={`Subir las hojas del tramo ${n}`}
                onCambiar={(x) => cambiar({ [desde]: Math.round(x) } as Partial<AjustesCantidadPanel>)}
              />
              <ControlPasos
                titulo={`Tramo ${n}: descuento`}
                valor={ajustes[descuento] / 10}
                unidad="%"
                min={0}
                max={90}
                paso={1}
                decimales={0}
                etiquetaMenos={`Bajar el descuento del tramo ${n}`}
                etiquetaMas={`Subir el descuento del tramo ${n}`}
                onCambiar={(x) =>
                  cambiar({ [descuento]: Math.round(x * 10) } as Partial<AjustesCantidadPanel>)
                }
              />
            </div>
          );
        })}
      </div>

      <div className={styles.importes}>
        <ControlPasos
          titulo="Mínimo del pedido"
          valor={ajustes.minimoHojas}
          unidad="hojas"
          min={1}
          max={99}
          paso={1}
          decimales={0}
          etiquetaMenos="Bajar el mínimo"
          etiquetaMas="Subir el mínimo"
          onCambiar={(x) => cambiar({ minimoHojas: Math.round(x) })}
        />
      </div>

      <p className={styles.grupoTitulo}>Comprobación, con {material.nombre}</p>
      <div className={styles.chips}>
        {tamanos.map((mm) => (
          <button
            key={mm}
            type="button"
            aria-pressed={mm === prueba}
            className={`${styles.chip} ${mm === prueba ? styles.chipActiva : ""}`}
            onClick={() => setTamanoPrueba(mm)}
          >
            {mm / 10} cm
          </button>
        ))}
      </div>
      <table className={styles.tabla}>
        <thead>
          <tr>
            <th scope="col">Unidades</th>
            <th scope="col">Hojas</th>
            <th scope="col">Precio</th>
            <th scope="col">Por hoja</th>
            <th scope="col">Por unidad</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.hojas}>
              <td className="dato">{fila.unidades}</td>
              <td className="dato">{fila.hojas}</td>
              <td className="dato">{formatearEuros(fila.totalCents)}</td>
              <td className="dato">{formatearEuros(fila.porHojaCents)}</td>
              <td className="dato">{porUnidad(fila.porUnidadCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.explica}>
        Con {prueba / 10} cm caben {porHoja} por hoja. Los importes llevan IVA y el suplemento de
        corte; salen de los costes que tengas escritos arriba, aunque no los hayas guardado.
      </p>

      <div className={styles.botones}>
        <button type="button" className={styles.secundario} disabled={guardando} onClick={guardar}>
          Guardar pedidos por cantidad
        </button>
        <button
          type="button"
          className={styles.secundario}
          disabled={guardando}
          onClick={ponerRecomendados}
        >
          Poner los descuentos recomendados
        </button>
      </div>

      {aviso && (
        <p
          className={`${styles.mensaje} ${aviso.tipo === "mal" ? styles.mensajeMal : ""}`}
          role="status"
        >
          {aviso.texto}
        </p>
      )}
    </section>
  );
}

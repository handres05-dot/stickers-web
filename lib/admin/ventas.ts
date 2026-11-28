import { db } from "@/lib/db";
import { desglosarIva } from "@/lib/money";

/**
 * Las ventas y devoluciones de un periodo, para el gestor.
 *
 * No es una factura ni sustituye al programa de facturación (Verifactu):
 * es la lista de lo que se cobró y se devolvió, con la base y el IVA, en un
 * CSV que abre Excel y que importan Holded, Quipu y casi todos los demás.
 *
 * Los precios de la tienda llevan el IVA dentro, así que la base y la cuota
 * salen de restar. El tipo es el que está puesto ahora en Precios.
 */

export type FilaVenta = {
  fecha: Date;
  tipo: "venta" | "devolución";
  codigo: string;
  cliente: string;
  email: string;
  provincia: string;
  /** Con IVA. Negativo en las devoluciones. */
  totalCents: number;
  /** Lo que de ese total es envío. Cero en las devoluciones. */
  envioCents: number;
  baseCents: number;
  ivaCents: number;
  referencia: string;
};

export async function ventasDelPeriodo(desde: Date, hasta: Date): Promise<FilaVenta[]> {
  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  const ivaPorMil = ajustes?.ivaPorMil ?? 210;

  const cobrados = await db.pedido.findMany({
    where: { pagadoEn: { gte: desde, lt: hasta }, cobradoCents: { not: null } },
    include: { envio: true },
  });
  const devoluciones = await db.reembolso.findMany({
    where: { creadoEn: { gte: desde, lt: hasta } },
    include: { pedido: { include: { envio: true } } },
  });

  const filas: FilaVenta[] = [];
  for (const p of cobrados) {
    const total = p.cobradoCents ?? 0;
    const { netoCents, ivaCents } = desglosarIva(total, ivaPorMil);
    filas.push({
      fecha: p.pagadoEn!,
      tipo: "venta",
      codigo: p.codigo,
      cliente: p.envio?.nombre ?? "",
      email: p.envio?.email ?? "",
      provincia: p.envio?.provincia ?? "",
      totalCents: total,
      envioCents: p.envio?.precioCents ?? 0,
      baseCents: netoCents,
      ivaCents,
      referencia: p.referenciaPago ?? "",
    });
  }
  for (const r of devoluciones) {
    const { netoCents, ivaCents } = desglosarIva(r.importeCents, ivaPorMil);
    filas.push({
      fecha: r.creadoEn,
      tipo: "devolución",
      codigo: r.pedido.codigo,
      cliente: r.pedido.envio?.nombre ?? "",
      email: r.pedido.envio?.email ?? "",
      provincia: r.pedido.envio?.provincia ?? "",
      totalCents: -r.importeCents,
      envioCents: 0,
      baseCents: -netoCents,
      ivaCents: -ivaCents,
      referencia: r.referencia,
    });
  }
  return filas.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}

export function sumar(filas: FilaVenta[]): { totalCents: number; baseCents: number; ivaCents: number } {
  return filas.reduce(
    (s, f) => ({ totalCents: s.totalCents + f.totalCents, baseCents: s.baseCents + f.baseCents, ivaCents: s.ivaCents + f.ivaCents }),
    { totalCents: 0, baseCents: 0, ivaCents: 0 },
  );
}

/** «1234» → «12,34». Coma decimal: es lo que espera Excel en español. */
function euros(cents: number): string {
  const signo = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${signo}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/** dd/mm/aaaa en hora de Madrid, que es la que cuenta para Hacienda. */
function fecha(d: Date): string {
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

function celda(texto: string): string {
  // Lo que empieza por =, +, - o @ Excel lo ejecuta como fórmula: un nombre
  // de cliente no puede convertirse en una.
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

/**
 * El CSV, separado por punto y coma y con BOM, para que Excel en español
 * lo abra bien a la primera, con las tildes y los decimales en su sitio.
 */
export function csvDeVentas(filas: FilaVenta[], ivaPorMil = 210): string {
  const cabecera = ["Fecha", "Tipo", "Pedido", "Cliente", "Correo", "Provincia", "Base imponible", `IVA ${ivaPorMil / 10} %`, "Total", "De ello envío", "Referencia de pago"];
  const lineas = filas.map((f) =>
    [
      fecha(f.fecha),
      f.tipo,
      f.codigo,
      celda(f.cliente),
      celda(f.email),
      celda(f.provincia),
      euros(f.baseCents),
      euros(f.ivaCents),
      euros(f.totalCents),
      euros(f.envioCents),
      f.referencia,
    ].join(";"),
  );
  return "﻿" + [cabecera.join(";"), ...lineas].join("\r\n") + "\r\n";
}

/** Primer día del mes «2026-11» en hora de Madrid, y el del mes siguiente. */
export function rangoDelMes(mes: string): { desde: Date; hasta: Date } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) return null;
  const anio = Number(m[1]);
  const numero = Number(m[2]);
  if (numero < 1 || numero > 12) return null;
  return { desde: medianocheMadrid(anio, numero), hasta: medianocheMadrid(numero === 12 ? anio + 1 : anio, numero === 12 ? 1 : numero + 1) };
}

function medianocheMadrid(anio: number, mes: number): Date {
  // La medianoche en Madrid es las 23:00 o las 22:00 UTC del día anterior,
  // según sea horario de invierno o de verano: se prueba y se corrige.
  const utc = Date.UTC(anio, mes - 1, 1);
  const hora = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" }).format(new Date(utc)),
  );
  return new Date(utc - hora * 60 * 60 * 1000);
}

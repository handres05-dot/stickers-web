/**
 * Tiempo contado como lo cuenta una persona.
 *
 * El panel lo usa para dos cosas distintas: decir hace cuánto llegó algo
 * ("hace 2 horas"), y saber si un pedido se está pasando del plazo que le
 * prometimos al cliente (FR-019), que se mide en días laborables porque el
 * taller no imprime en domingo.
 */

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

export function haceCuanto(desde: Date, ahora: Date = new Date()): string {
  const transcurrido = ahora.getTime() - desde.getTime();
  if (transcurrido < 0) return "ahora mismo";

  if (transcurrido < 2 * MINUTO) return "hace un momento";
  if (transcurrido < HORA) return `hace ${Math.floor(transcurrido / MINUTO)} minutos`;

  const horas = Math.floor(transcurrido / HORA);
  if (horas < 24) return horas === 1 ? "hace 1 hora" : `hace ${horas} horas`;

  const dias = Math.floor(transcurrido / DIA);
  if (dias === 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;

  const semanas = Math.floor(dias / 7);
  if (semanas === 1) return "hace 1 semana";
  if (semanas < 5) return `hace ${semanas} semanas`;

  const meses = Math.floor(dias / 30);
  return meses === 1 ? "hace 1 mes" : `hace ${meses} meses`;
}

/**
 * Días laborables enteros que han pasado desde una fecha.
 *
 * Un pedido que entra el viernes por la tarde y sigue sin imprimirse el
 * lunes por la mañana lleva **un** día laborable de espera, no tres: el
 * plazo que se le prometió al cliente está en días hábiles, y contar el
 * fin de semana haría saltar avisos que no tocan.
 */
export function diasHabilesDesde(desde: Date, ahora: Date = new Date()): number {
  const inicio = soloFecha(desde);
  const fin = soloFecha(ahora);
  if (fin <= inicio) return 0;

  let habiles = 0;
  const dia = new Date(inicio);

  while (dia < fin) {
    dia.setDate(dia.getDate() + 1);
    const semana = dia.getDay();
    if (semana !== 0 && semana !== 6) habiles++;
  }

  return habiles;
}

function soloFecha(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

export function fechaCorta(fecha: Date): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(fecha);
}

export function fechaLarga(fecha: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);
}

/**
 * Tiempo contado como lo cuenta una persona.
 *
 * El panel lo usa para dos cosas distintas: decir hace cuánto llegó algo
 * ("hace 2 horas"), y saber si un pedido se está pasando del plazo que le
 * prometimos al cliente (FR-019), que se mide en días laborables porque el
 * taller no imprime en domingo.
 */

/**
 * La tienda vive en hora de Madrid, no en la del servidor.
 *
 * En Cloud Run el servidor va en UTC, así que un pedido pagado a las 00:30
 * de Madrid en verano (22:30 UTC) se enseñaba con la fecha del día
 * anterior, y el conteo de días hábiles del aviso de retraso bailaba un día
 * entero. `lib/admin/ventas.ts` ya hacía bien esta cuenta para el CSV del
 * gestor; esto es lo mismo para el resto del panel.
 */
export const ZONA = "Europe/Madrid";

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
  const inicio = diaEnMadrid(desde);
  const fin = diaEnMadrid(ahora);
  if (fin.numero <= inicio.numero) return 0;

  let habiles = 0;
  for (let numero = inicio.numero + 1; numero <= fin.numero; numero++) {
    const semana = (inicio.semana + (numero - inicio.numero)) % 7;
    if (semana !== 0 && semana !== 6) habiles++;
  }

  return habiles;
}

/**
 * El día al que pertenece una fecha **en Madrid**, como número comparable.
 *
 * Se usa para contar días hábiles: lo único que hace falta es poder decir
 * qué día era y qué día de la semana cayó, los dos en hora de Madrid.
 */
function diaEnMadrid(fecha: Date): { numero: number; semana: number } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);

  const [anio, mes, dia] = partes.split("-").map(Number);
  // Mediodía UTC: lejos de cualquier cambio de día o de hora, así que
  // `getUTCDay` da el día de la semana que vio el cliente en Madrid.
  const comoUtc = Date.UTC(anio!, mes! - 1, dia!, 12);

  return { numero: Math.floor(comoUtc / DIA), semana: new Date(comoUtc).getUTCDay() };
}

export function fechaCorta(fecha: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: ZONA,
    day: "numeric",
    month: "short",
  }).format(fecha);
}

export function fechaLarga(fecha: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: ZONA,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);
}

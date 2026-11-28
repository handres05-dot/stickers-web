/**
 * Los tres correos al cliente (SDD §8): pedido pagado, pedido aprobado (ya
 * se imprime) y pedido enviado. En español y en catalán.
 *
 * Funciones puras: reciben los datos del pedido y devuelven asunto, HTML y
 * texto plano. No saben nada de la base de datos ni de quién los manda, y
 * por eso se pueden probar enteros.
 *
 * El HTML es deliberadamente sencillo: una columna, estilos en línea y nada
 * de imágenes, que es lo que se ve igual en Gmail, Outlook y el móvil.
 */

import { formatearEuros } from "@/lib/money";

export type Idioma = "es" | "ca";
export const IDIOMAS: readonly Idioma[] = ["es", "ca"];

export function idiomaDe(valor: string | null | undefined): Idioma {
  return valor === "ca" ? "ca" : "es";
}

export type TipoDeCorreo = "pagado" | "produccion" | "enviado";

export type DatosDelCorreo = {
  codigo: string;
  /** Nombre de la dirección de envío. Solo se usa el primero. */
  nombre: string;
  idioma: Idioma;
  materiales: { nombre: string; hojas: number; stickers: number }[];
  /** Lo que se cobró de verdad, stickers más envío. */
  totalCents: number;
  envio: {
    metodo: string;
    precioCents: number;
    /** Si el cliente lo recoge, el nombre del punto; si no, null. */
    puntoDeRecogida: string | null;
    /** La dirección tal y como va en la etiqueta, una línea por renglón. */
    direccion: string[];
  };
  plazo: { diasMin: number; diasMax: number };
  numeroSeguimiento: string | null;
  /** A dónde puede escribir el cliente; null si no hay correo de contacto. */
  contacto: string | null;
};

export type Correo = { asunto: string; html: string; texto: string };

/**
 * Los nombres de los materiales salen del panel, en castellano. Los cinco
 * de la tienda se traducen; uno nuevo que no esté aquí sale tal cual.
 */
const MATERIALES_CA: Record<string, string> = {
  "Papel adhesivo": "Paper adhesiu",
  "Vinilo blanco mate": "Vinil blanc mat",
  "Vinilo blanco brillante": "Vinil blanc brillant",
  "Vinilo transparente": "Vinil transparent",
  "Vinilo holográfico": "Vinil hologràfic",
};

function nombreDeMaterial(nombre: string, idioma: Idioma): string {
  return idioma === "ca" ? (MATERIALES_CA[nombre] ?? nombre) : nombre;
}

const TEXTOS = {
  es: {
    saludo: (n: string) => (n ? `Hola, ${n}:` : "Hola:"),
    hojas: (h: number) => (h === 1 ? "1 hoja" : `${h} hojas`),
    stickers: (s: number) => (s === 1 ? "1 sticker" : `${s} stickers`),
    dias: (min: number, max: number) =>
      min === max ? `${min} ${min === 1 ? "día hábil" : "días hábiles"}` : `${min} a ${max} días hábiles`,
    pedido: "Pedido",
    total: "Total pagado",
    envio: "Envío",
    recogida: "Recogida",
    sinCoste: "sin coste",
    direccion: "Dirección",
    seguimiento: "Número de seguimiento",
    sueltos: "Tus stickers van sueltos, ya cortados uno a uno.",
    dudas: (c: string) => `Si tienes cualquier duda, escríbenos a ${c} indicando el código de tu pedido.`,
    dudasSinCorreo: "Si tienes cualquier duda, responde a este correo indicando el código de tu pedido.",
    firma: "Gracias por confiar en Visual.",
    pagado: {
      asunto: (c: string) => `Hemos recibido tu pedido ${c}`,
      cuerpo: (plazo: string) => [
        "Hemos recibido tu pedido y el pago. Gracias.",
        `Antes de imprimir revisamos tus diseños uno a uno. Si vemos algo que pueda salir mal, te escribimos antes de seguir. Si todo está bien, lo imprimimos, lo cortamos y lo preparamos en ${plazo}.`,
      ],
    },
    produccion: {
      asunto: (c: string) => `Tu pedido ${c} ya se está imprimiendo`,
      cuerpo: (plazo: string) => [
        "Hemos revisado tus diseños y todo está bien: tu pedido ya está en el taller.",
        `Ahora lo imprimimos, cortamos los stickers y lo preparamos. Te avisamos en cuanto salga, normalmente en ${plazo}.`,
      ],
    },
    enviado: {
      asunto: (c: string) => `Tu pedido ${c} ya va de camino`,
      asuntoRecogida: (c: string) => `Tu pedido ${c} ya está listo para recoger`,
      cuerpo: ["Tu pedido ya ha salido del taller y lo hemos entregado a Correos."],
      cuerpoRecogida: (p: string) => [`Tu pedido ya está listo. Puedes pasar a recogerlo en: ${p}.`],
      comoSeguir:
        "Puedes seguirlo con este número en la web de Correos, en el apartado «Localizador».",
    },
  },
  ca: {
    saludo: (n: string) => (n ? `Hola, ${n}:` : "Hola:"),
    hojas: (h: number) => (h === 1 ? "1 full" : `${h} fulls`),
    stickers: (s: number) => (s === 1 ? "1 adhesiu" : `${s} adhesius`),
    dias: (min: number, max: number) =>
      min === max ? `${min} ${min === 1 ? "dia feiner" : "dies feiners"}` : `${min} a ${max} dies feiners`,
    pedido: "Comanda",
    total: "Total pagat",
    envio: "Enviament",
    recogida: "Recollida",
    sinCoste: "sense cost",
    direccion: "Adreça",
    seguimiento: "Número de seguiment",
    sueltos: "Els teus adhesius van solts, ja retallats un a un.",
    dudas: (c: string) => `Si tens qualsevol dubte, escriu-nos a ${c} indicant el codi de la teva comanda.`,
    dudasSinCorreo: "Si tens qualsevol dubte, respon aquest correu indicant el codi de la teva comanda.",
    firma: "Gràcies per confiar en Visual.",
    pagado: {
      asunto: (c: string) => `Hem rebut la teva comanda ${c}`,
      cuerpo: (plazo: string) => [
        "Hem rebut la teva comanda i el pagament. Gràcies.",
        `Abans d'imprimir revisem els teus dissenys un a un. Si veiem alguna cosa que pugui sortir malament, t'escrivim abans de continuar. Si tot està bé, l'imprimim, la retallem i la preparem en ${plazo}.`,
      ],
    },
    produccion: {
      asunto: (c: string) => `La teva comanda ${c} ja s'està imprimint`,
      cuerpo: (plazo: string) => [
        "Hem revisat els teus dissenys i tot està bé: la teva comanda ja és al taller.",
        `Ara l'imprimim, retallem els adhesius i la preparem. T'avisem tan bon punt surti, normalment en ${plazo}.`,
      ],
    },
    enviado: {
      asunto: (c: string) => `La teva comanda ${c} ja és en camí`,
      asuntoRecogida: (c: string) => `La teva comanda ${c} ja està a punt per recollir`,
      cuerpo: ["La teva comanda ja ha sortit del taller i l'hem lliurada a Correos."],
      cuerpoRecogida: (p: string) => [`La teva comanda ja està a punt. Pots passar a recollir-la a: ${p}.`],
      comoSeguir:
        "Pots seguir-la amb aquest número al web de Correos, a l'apartat «Localizador».",
    },
  },
} as const;

/** Primer nombre, para el saludo: «Ana María López» → «Ana». */
function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? "";
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Pares «etiqueta: valor» que van en la ficha del pedido. */
type Fila = [string, string];

export function correoParaCliente(tipo: TipoDeCorreo, datos: DatosDelCorreo): Correo {
  const t = TEXTOS[datos.idioma];
  const plazo = t.dias(datos.plazo.diasMin, datos.plazo.diasMax);
  const recogida = datos.envio.puntoDeRecogida;

  let asunto: string;
  let parrafos: string[];
  if (tipo === "pagado") {
    asunto = t.pagado.asunto(datos.codigo);
    parrafos = [...t.pagado.cuerpo(plazo)];
  } else if (tipo === "produccion") {
    asunto = t.produccion.asunto(datos.codigo);
    parrafos = [...t.produccion.cuerpo(plazo)];
  } else if (recogida) {
    asunto = t.enviado.asuntoRecogida(datos.codigo);
    parrafos = [...t.enviado.cuerpoRecogida(recogida)];
  } else {
    asunto = t.enviado.asunto(datos.codigo);
    parrafos = [...t.enviado.cuerpo];
  }

  const filas: Fila[] = [[t.pedido, datos.codigo]];
  for (const m of datos.materiales) {
    filas.push([nombreDeMaterial(m.nombre, datos.idioma), `${t.hojas(m.hojas)} · ${t.stickers(m.stickers)}`]);
  }
  if (tipo === "pagado") {
    const precioEnvio = datos.envio.precioCents === 0 ? t.sinCoste : formatearEuros(datos.envio.precioCents);
    filas.push([recogida ? t.recogida : t.envio, `${datos.envio.metodo} · ${precioEnvio}`]);
    filas.push([t.total, formatearEuros(datos.totalCents)]);
    if (datos.envio.direccion.length > 0) filas.push([t.direccion, datos.envio.direccion.join(", ")]);
  }

  // El número de seguimiento va aparte y bien grande: es lo que el cliente
  // va a copiar.
  const seguimiento = tipo === "enviado" && !recogida && datos.numeroSeguimiento ? datos.numeroSeguimiento : null;

  const cierre = [t.sueltos, datos.contacto ? t.dudas(datos.contacto) : t.dudasSinCorreo, t.firma];
  const saludo = t.saludo(primerNombre(datos.nombre));

  const texto = [
    saludo,
    "",
    ...parrafos.flatMap((p) => [p, ""]),
    ...(seguimiento ? [`${t.seguimiento}: ${seguimiento}`, t.enviado.comoSeguir, ""] : []),
    ...filas.map(([e, v]) => `${e}: ${v}`),
    "",
    ...cierre,
    "",
    "Visual",
  ].join("\n");

  const p = (contenido: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#1d1d1f">${contenido}</p>`;

  const html = `<!doctype html>
<html lang="${datos.idioma}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escaparHtml(asunto)}</title></head>
<body style="margin:0;padding:24px 16px;background:#f6f5f2;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px 24px">
<p style="margin:0 0 24px;font-size:20px;font-weight:700;letter-spacing:0.02em;color:#1d1d1f">Visual</p>
${p(escaparHtml(saludo))}
${parrafos.map((x) => p(escaparHtml(x))).join("\n")}
${
  seguimiento
    ? `<div style="margin:0 0 20px;padding:16px;border-radius:10px;background:#f2f6ff">
<p style="margin:0 0 4px;font-size:14px;color:#55555a">${escaparHtml(t.seguimiento)}</p>
<p style="margin:0 0 8px;font-size:22px;font-weight:700;letter-spacing:0.04em;color:#1d1d1f">${escaparHtml(seguimiento)}</p>
<p style="margin:0;font-size:14px;line-height:1.4;color:#55555a">${escaparHtml(t.enviado.comoSeguir)}</p>
</div>`
    : ""
}
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 20px">
${filas
  .map(
    ([e, v]) =>
      `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #e6e4df;font-size:14px;color:#55555a;vertical-align:top;white-space:nowrap">${escaparHtml(e)}</td><td style="padding:8px 0;border-top:1px solid #e6e4df;font-size:14px;color:#1d1d1f">${escaparHtml(v)}</td></tr>`,
  )
  .join("\n")}
</table>
${cierre.map((x) => p(escaparHtml(x))).join("\n")}
</div>
</body>
</html>
`;

  return { asunto, html, texto };
}

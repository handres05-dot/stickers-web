/**
 * Los textos del recorrido "stickers por cantidad", en castellano y en
 * catalán (17-12-2026).
 */

const es = {
  titulo: "Stickers por cantidad",
  entradilla:
    "Un diseño, el tamaño que quieras y las unidades que necesites. Nosotros lo repetimos hasta llenar la hoja.",
  paso1: "Tu diseño",
  paso2: "Tamaño",
  paso3: "Cuántos quieres",
  paso4: "Material",
  subir: "Subir mi diseño",
  cambiar: "Cambiar de diseño",
  formatos: "JPG, PNG o WEBP, hasta 10 MB",
  soloFormatos: "Solo admitimos imágenes JPG, PNG o WEBP.",
  pesaDemasiado: (nombre: string) => `"${nombre}" supera los 10 MB.`,
  subiendo: "Subiendo tu diseño…",
  quitandoFondo: "Quitando el fondo…",
  fondoNoVa: "No hemos podido quitar el fondo. Puedes seguir con la imagen como está.",
  primeroElDiseno: "Sube tu diseño y aquí verás los tamaños disponibles.",
  porHoja: (n: number) => `${n} por hoja`,
  otroTamano: "Otro tamaño",
  cm: "cm",
  entre: (min: string, max: string) => `Entre ${min} y ${max} cm`,
  otraCantidad: "Otra cantidad",
  uds: "uds",
  redondeado: (unidades: number, hojas: number) =>
    `Te llevas ${unidades} uds: son ${hojas === 1 ? "una hoja llena" : `${hojas} hojas llenas`}, y la hoja se cobra entera.`,
  unidades: (n: number) => `${n} uds`,
  hojas: (n: number): string => (n === 1 ? "1 hoja" : `${n} hojas`),
  porUnidad: (texto: string) => `${texto} por unidad`,
  total: "Total",
  anadir: "Añadir al pedido",
  guardando: "Guardando…",
  vistaPrevia: "Así queda la hoja",
  eligeMaterial: "Elige el material para ver el precio.",
  noCabe: "Ese tamaño no cabe en la hoja. Elige uno más pequeño.",
  aMedida: "¿Quieres varios diseños y tamaños en la misma hoja?",
  aMedidaEnlace: "Hazte una hoja a tu medida",
};

const ca: typeof es = {
  titulo: "Adhesius per quantitat",
  entradilla:
    "Un disseny, la mida que vulguis i les unitats que necessitis. Nosaltres el repetim fins a omplir el full.",
  paso1: "El teu disseny",
  paso2: "Mida",
  paso3: "Quants en vols",
  paso4: "Material",
  subir: "Pujar el meu disseny",
  cambiar: "Canviar de disseny",
  formatos: "JPG, PNG o WEBP, fins a 10 MB",
  soloFormatos: "Només admetem imatges JPG, PNG o WEBP.",
  pesaDemasiado: (nombre: string) => `"${nombre}" supera els 10 MB.`,
  subiendo: "Pujant el teu disseny…",
  quitandoFondo: "Traient el fons…",
  fondoNoVa: "No hem pogut treure el fons. Pots seguir amb la imatge tal com està.",
  primeroElDiseno: "Puja el teu disseny i aquí veuràs les mides disponibles.",
  porHoja: (n: number) => `${n} per full`,
  otroTamano: "Una altra mida",
  cm: "cm",
  entre: (min: string, max: string) => `Entre ${min} i ${max} cm`,
  otraCantidad: "Una altra quantitat",
  uds: "u.",
  redondeado: (unidades: number, hojas: number) =>
    `T'endus ${unidades} u.: són ${hojas === 1 ? "un full ple" : `${hojas} fulls plens`}, i el full es cobra sencer.`,
  unidades: (n: number) => `${n} u.`,
  hojas: (n: number): string => (n === 1 ? "1 full" : `${n} fulls`),
  porUnidad: (texto: string) => `${texto} per unitat`,
  total: "Total",
  anadir: "Afegir a la comanda",
  guardando: "Desant…",
  vistaPrevia: "Així queda el full",
  eligeMaterial: "Tria el material per veure el preu.",
  noCabe: "Aquesta mida no cap al full. Tria'n una de més petita.",
  aMedida: "Vols diversos dissenys i mides al mateix full?",
  aMedidaEnlace: "Fes-te un full a mida",
};

export const TEXTOS_CANTIDAD = { es, ca } as const;

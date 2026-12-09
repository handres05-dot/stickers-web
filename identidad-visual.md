# Identidad visual de Visual

**Versión 5 · 2026-12-09 · estilo «Taller Cálido».** Sustituye a la v4
(«Atelier Suizo de Imprenta»). Lo que sigue en «Versión 4», «Versión 3» y
«Versión 2» queda solo como historia: donde choque, manda esta sección.

**La idea:** una tienda de stickers que apetece. Papel crema cálido, naranja
de marca, esquinas redondeadas, sombras muy suaves y pasteles para etiquetar.
El taller sigue viéndose donde de verdad ayuda —el pliego blanco, las reglas
en milímetros, las marcas de registro y las cotas en azul—, pero la tienda
que lo rodea es amable, no un plano industrial.

## Color

| Token | Valor | Uso |
|---|---|---|
| `--papel` | `#FDF9F4` | Crema cálido: fondo de toda la tienda |
| `--hueso` | `#FDF1E5` | Crema tostado: bandas, hover, agrupación |
| `--tarjeta` / `--lienzo-blanco` | `#FFFFFF` | Tarjetas; y el pliego y el lienzo de retoque |
| `--tinta` | `#2B2320` | Marrón muy oscuro, no negro: sobre crema, el negro corta |
| `--gris` / `--gris-claro` | `#6B625C` / `#9A918B` | Texto secundario / notas |
| `--linea` / `--trazo` | `#F0E5D8` / `#E2D5C5` | Bordes de tarjeta / hilos internos |
| `--apagado` | `#F2EFEA` | Fondo de lo que no se puede tocar |
| `--naranja` / `--naranja-hover` | `#FF6B2C` / `#E8551A` | Acento de marca: botón principal, lo elegido, el paso en marcha |
| `--naranja-suave` / `--naranja-oscuro` | `#FFECE0` / `#C2410C` | Fondo y letra de las marcas de acento |
| `--azul` / `--azul-oscuro` | `#2563EB` / `#1D4ED8` | **Solo** cotas en mm y foco de teclado: medir, no actuar |
| `--lila` · `--menta` · `--cielo` · `--melocoton` · `--amarillo` | pasteles con su `-tinta` | Etiquetas: un par por material o por estado |
| `--rosa` | `#D9342B` | Avisos, errores y lo que no tiene vuelta atrás |
| `--cmyk-c/m/y/k` | `#00A0D2` `#E5007E` `#F5D400` `#2B2320` | Tiras de control del pliego (decorativas) |
| `--rejilla` / `--marcas-corte` | igual que en la v4 | Mesa de trabajo y marcas de registro |

Los nombres heredados (`--bermellon`, `--ia`, `--violeta`, `--cian`,
`--magenta`, `--verde`) siguen existiendo y apuntan al sistema nuevo:
`--bermellon` y `--ia` son el naranja de marca. Así no hay que tocar hoja
por hoja lo que ya estaba bien resuelto. Los únicos degradados de la tienda
son las muestras de material, que imitan el vinilo de verdad.

## Geometría

- `--radio: 14px`, `--radio-chico: 10px`. Lo que se pulsa —botones,
  casillas de material, etiquetas— va en píldora de 999 px.
- `--sombra` y `--sombra-chica`: sombras muy suaves, de cosa apoyada en la
  mesa. `--sombra-naranja` es la del botón principal.
- `--halo`: aro naranja de 3 px, para lo que está puesto.

## Tipografía

Dos familias y ninguna más (`app/layout.tsx`).

| Familia | Dónde |
|---|---|
| **Geist** | Todo lo que se lee: titulares (`h1`, `h2`, `h3`) y texto corrido. Solo el titular de la portada va en mayúsculas |
| **Geist Mono** | Cifras que se comparan: milímetros, precios, contadores, cotas del editor. Con `font-variant-numeric: tabular-nums` |

La clase `.dato` de `globals.css` es la que lleva la monoespaciada: cualquier
cifra del sitio la usa, así que no hace falta repetir la familia en cada
hoja. **La monoespaciada no se usa para frases**, solo para datos.

**Reglas**

1. **La tienda se divide por tarjetas y bandas de color**, no por hilos de
   retícula. La retícula se queda dentro del editor, bajo el pliego.
2. **Botón principal** (`.boton`): píldora naranja con su sombra de color,
   que se levanta un pelo al acercarse. Uno por pantalla. El secundario es
   la misma píldora en tinta.
3. **Lo que está puesto** (`.herramienta--activa`, material elegido, grosor
   del borde, forma de envío): naranja pleno con letra blanca y su aro.
4. **El azul solo mide.** Cotas en milímetros del editor y foco de teclado.
   Si algo se elige o se pulsa, es naranja.
5. **Los pasteles etiquetan**, no decoran: el fondo de la muestra de cada
   acabado, las etiquetas de lo que se le ha hecho a una imagen y la fila de
   datos del servicio.
6. **Los avisos son cajas pastel** con un filete de 3 px a la izquierda:
   cielo para informar, rosa claro para lo que hay que mirar.
7. **Los números van en disco**, no en casilla: pasos, contadores y vistos.
8. **La barra oscura de arriba lleva hechos, no reclamos.** Ni plazos, ni
   portes gratis, ni descuentos: Julio quitó todo eso de la portada el 7 de
   diciembre y no vuelve por la puerta de atrás.
9. **El pliego no se toca.** Blanco puro, esquinas rectas, reglas en
   milímetros sacadas del tamaño real del SRA3, marcas de registro, tiras de
   control CMYK y línea de troquelado alrededor de cada pieza. Es la pieza
   que se va a imprimir y tiene que verse como tal.
10. **El montón de stickers del escaparate** (`components/marca/
    ColeccionStickers.tsx`) son SVG planos escritos a mano, dibujados dos
    veces: un trazo blanco gordo por debajo (el troquel) y el dibujo encima.
    Si se añade uno nuevo, se sigue ese patrón y se coloca en porcentaje.

# Versión 4 (histórica)

**Versión 4 · 2026-12-09 · estilo «Atelier Suizo de Imprenta» (histórica).**
Duró un día: al verla, Julio pidió una tienda cálida y simpática. Se queda
aquí porque de ella salen la mesa técnica del editor (reglas en mm, marcas
de registro, tiras de control, cotas en azul) que la v5 conserva tal cual.

**La idea:** la tienda se ve como la mesa de un taller de preimpresión.
Papel de algodón crudo, tinta negra, retícula continua de 1 px, rótulos
monoespaciados en mayúsculas y dos tintas planas — bermellón para actuar y
azul de plano técnico para medir. Ni degradados, ni sombras, ni brillos: el
único color vivo de la pantalla es el diseño del cliente.

## Color

| Token | Valor | Uso |
|---|---|---|
| `--papel` | `#F7F5F0` | Papel de algodón crudo: fondo de toda la tienda |
| `--hueso` | `#EFECE6` | Superficie secundaria: hover, agrupación, sub-bloques |
| `--lienzo-blanco` | `#FFFFFF` | **Solo** el pliego y el lienzo de retoque: el blanco de mesa de luz |
| `--tinta` | `#111111` | Texto principal y líneas estructurales |
| `--gris` / `--gris-claro` | `#4A4A46` / `#787772` | Texto secundario / notas técnicas |
| `--linea` | `#111111` | Divisiones principales de 1 px (la retícula) |
| `--trazo` | `#C8C4BA` | Hilos de sub-bloque y bordes internos |
| `--bermellon` / `--bermellon-hover` | `#FF3B1D` / `#E02E12` | Botón principal, paso activo, llamadas a la acción |
| `--azul` / `--azul-oscuro` | `#0044FF` / `#0033CC` | Cotas en mm, herramienta puesta, interruptores, foco |
| `--rosa` | `#C81E14` | Avisos, errores y lo que no tiene vuelta atrás |
| `--cmyk-c/m/y/k` | `#00A0D2` `#E5007E` `#F5D400` `#111111` | Tiras de control del pliego (decorativas) |
| `--rejilla` | cuadrícula de `--rejilla-linea` cada 32 px | Tablero de la mesa de trabajo |
| `--marcas-corte` | cuatro escuadras de 10 px | Marcas de registro en las esquinas de una pieza |

Los nombres heredados de la v3 (`--ia`, `--violeta`, `--cian`, `--magenta`,
`--verde`) siguen existiendo para no tocar hoja por hoja lo que ya estaba
bien resuelto, pero apuntan al sistema nuevo: `--ia` es bermellón plano, y
los colores de luz son azul técnico o bermellón. **No queda ni un degradado
en la tienda.**

## Geometría

- `--radio: 2px`. Esquinas rectas o micro-radio técnico. Nada de píldoras
  de 999 px: lo único redondo que queda son las muestras de material.
- `--sombra`, `--sombra-chica`, `--brillo` y `--brillo-fuerte` valen `none`.
  La jerarquía la da la retícula, no la elevación.
- `--halo` es un aro de 2 px de azul técnico, para lo que está puesto.

## Tipografía

Dos familias y ninguna más (`app/layout.tsx`). Fuera Unbounded, que llevaba
el titular de la portada: una display geométrica se pelea con la neogrotesca
en vez de acompañarla.

| Familia | Dónde |
|---|---|
| **Geist** (neogrotesca) | Titulares (`h1`, `h2`, `h3`) en **mayúsculas**, peso 700 y tracking `-0.03em`; y el texto corrido |
| **Geist Mono** | Etiquetas de sección (`01 //`), medidas (`320 × 450 mm`), precios, contadores, estados, botones y rótulos de grupo. Siempre en mayúsculas y con `font-variant-numeric: tabular-nums` |

La clase `.dato` de `globals.css` es la que lleva la monoespaciada: cualquier
cifra del sitio la usa, así que no hace falta repetir la familia en cada
hoja. `.etiqueta` es el rótulo de sección.

**Reglas**

1. **Todo se divide por líneas, no por cajas flotantes.** La división
   principal es `1px solid var(--linea)` (negra, de borde a borde); el hilo
   interior, `1px solid var(--trazo)`.
2. **Botón principal** (`.boton`): rectángulo de bermellón, letra blanca,
   rótulo monoespaciado en mayúsculas. Uno por pantalla. El secundario es
   papel con filete negro, y al acercarse se invierte a tinta.
3. **Lo que está puesto** (`.herramienta--activa`, material elegido, grosor
   del borde): azul técnico pleno con letra blanca, como el contacto de un
   interruptor dado. Lo apagado es papel con hilo gris.
4. **Ficha** (`.tarjeta`): papel, filete negro de 1 px, esquinas rectas y
   ninguna sombra.
5. **El blanco puro es del pliego.** `--lienzo-blanco` solo se usa en el
   pliego (`SheetPreview`), en el lienzo de la mesa de trabajo y en el de
   retoque. Todo lo demás es papel o hueso: si otra superficie fuese igual
   de blanca, el pliego dejaría de leerse como una hoja.
6. **La mesa de trabajo tiene tablero.** `.panelPliego` lleva la rejilla de
   preimpresión (`--rejilla`) y su marco de 1 px; el pliego se apoya encima.
7. **Las medidas vienen de las constantes de producción.** Las reglas
   graduadas del pliego se dibujan con `calc(100% / 32)` y `calc(100% / 45)`
   —el SRA3 mide 320 × 450 mm—, y las marcas de registro y la tira CMYK
   cuelgan de `.areaUtil`, que el componente coloca desde `lib/packing`. Ni
   un número de milímetros escrito a mano en una hoja de estilo.
8. **Las cotas son azul técnico**: línea con topes perpendiculares y la
   cifra en una casilla con filete azul sobre el blanco, como en un plano.
9. **Lo decorativo del pliego no se imprime**: reglas, marcas de registro,
   tiras de control CMYK y la línea fina de troquelado alrededor de cada
   sticker son ayudas de vista. El corte lo marca el DXF y el PDF los pone
   por su cuenta (`lib/production/marcas.ts`).
10. **Avisos sin fondo de color.** Un aviso es papel con un filete de 3 px a
    la izquierda: rojo para lo que falla, azul para la nota técnica.
11. **Numeración técnica con contadores**, no escrita a mano: `01 //` en los
    titulares de sección, `01 /` en cada material, `01.` en la barra de
    pasos. Así no depende del idioma ni se queda vieja al reordenar.
12. **Sin franjas en blanco.** En pantalla ancha, nada estrecho y alto se
    queda solo en una fila. En la portada, los cinco acabados van como una
    **lista de tarifas** a todo lo ancho, no como rejilla de tarjetas: con
    cinco piezas la rejilla deja siempre media fila vacía, y una lista se
    lee además de arriba abajo, que es como se compara un precio con otro.
    (La página `/acabados` sí es rejilla: ahí cada ficha lleva muestra
    grande y descripción, y una fila incompleta no deja hueco muerto.)
    Mirar cada pantalla a 1300 px antes de darla por buena (julio,
    29-11-2026).
13. **El panel es denso.** Es una mesa de trabajo, no una pantalla para
    pasear: lo que hace falta para despachar un pedido cabe arriba sin bajar
    la página, y la lista de pedidos es una tabla de líneas juntas.
14. Una elección importante del cliente (material, fondo, borde, imagen
    añadida) saca una **etiqueta de imprenta** —rectángulo de tinta negra con
    el dato en bermellón— que se va sola a los 2,6 s
    (`components/editor/Cartel.tsx`).
15. La marca es **VISUAL®** con el subtítulo técnico del taller debajo, en
    monoespaciada (`components/marca/Marca.tsx`). El ® es el único punto de
    bermellón de la cabecera.

---

# Versión 3 (histórica)

**Versión 3 · 2026-11-28 · estilo «Filete».** Sustituye a la v2 (contorno
negro, sombra dura y piel de cuaderno), que julio descartó por básica y muy
vista. Lo que sigue en «Versión 2» queda solo como historia: donde choque,
manda esta sección.

**La idea:** interfaz ligera y vectorial, blanca, con colores RGB de luz.
La luz aparece solo en hilos finos (filetes de 1 px) con un degradado
cian, violeta y magenta, como un efecto de inteligencia artificial. Todo
lo demás es blanco, gris azulado y tinta. Así el color de verdad lo ponen
los diseños del cliente.

| Token | Valor | Uso |
|---|---|---|
| `--tinta` | `#0B0E1A` | Texto principal |
| `--papel` | `#FFFFFF` | Fondo de página, tarjetas y pliego |
| `--hueso` | `#F6F7FB` | Fondos suaves (hover, zonas de trabajo) |
| `--gris` / `--gris-claro` | `#5B6380` / `#8A92AD` | Texto secundario / notas |
| `--linea` / `--trazo` | `#E6E9F2` / `#D5DAE8` | Separadores / bordes de 1 px |
| `--cian` `--violeta` `--magenta` `--verde` | `#00B8F5` `#7A5CFF` `#FF2BD6` `#12C98F` | Los colores de luz |
| `--ia` | degradado cian → violeta → magenta | Filetes, texto destacado, elemento elegido, botón principal y cartel de confirmación |
| `--zona-imagen` / `--zona-material` / `--zona-resumen` | `#F4F1FF` / `#EBF6FF` / `#F6F7FB` | Fondo de zona: lo que subes / lo que eliges para la hoja / lo ya decidido |
| `--azul` | `#5A3DFF` (violeta) | Solo «dónde estás»: paso actual, foco, enlaces de acción |
| `--rosa` | `#E5194A` | Solo avisos, errores y acciones sin vuelta atrás |

**Reglas**
1. Los filetes son de 1 px (1,5 px en lo elegido). El degradado se rellena solo en piezas pequeñas: el botón principal y el cartel de confirmación. Nunca en fondos grandes.
2. Botón principal (`.boton`): relleno con la luz, letra blanca y resplandor RGB debajo. Uno por pantalla. El secundario es blanco con trazo gris. (Antes el principal era blanco con el borde girando; julio pidió el 29-11-2026 que destacara más.)
3. Elegido (`.herramienta--activa`, opción de envío): fondo lila muy claro, borde de luz y halo. Debe verse encendido; lo apagado es gris sin borde de color.
4. Tarjeta (`.tarjeta`): blanca, borde gris de 1 px, sombra suave y reflejo de luz en la arista de arriba.
5. Nada torcido ni sombras duras.
6. Letra: Geist para todo; Geist Mono solo en etiquetas pequeñas en mayúsculas y en el selector de idioma. Las cifras usan Geist con `tabular-nums`.
7. El pliego, el lienzo del editor y las cotas siguen blancos y sin adornos.
8. Las opciones se agrupan por color de zona, con un fondo muy suave y un borde de 1 px: violeta para la imagen, cian para lo que vale para toda la hoja (el material) y gris azulado para el resumen de lo ya decidido.
9. **Sin franjas en blanco.** En pantalla ancha, nada estrecho y alto se queda solo en una fila: la vista previa de la hoja va a un lado y su detalle al otro, en columnas (una columna medida para la hoja, porque se dibuja contra el ancho de su contenedor, y `minmax(0, 1fr)` para el detalle). Antes de dar por buena una pantalla, mirarla a 1300 px y comprobar que no queda media tarjeta vacía (julio, 29-11-2026, pedido varias veces).
10. **El panel es denso.** No es una pantalla para pasear, es una mesa de trabajo: lo que hace falta para despachar un pedido (quién es, en qué estado está, a dónde va, qué deja y de dónde se bajan los archivos) cabe arriba sin bajar la página, y la lista de pedidos es una tabla de líneas juntas, no una pila de tarjetas separadas (julio, 29-11-2026).
11. Una elección importante del cliente (material, fondo, borde, imagen añadida) saca un cartel con el degradado que la confirma y se va solo a los 2,6 s (`components/editor/Cartel.tsx`).

---

# Versión 2 (histórica)

**Versión 2 · 2026-09-17.** Rediseño completo. La versión 1 arrastraba sin
decirlo la estructura del proyecto anterior (STIKERS WEB); esta parte de
cero, a partir de una sola decisión de negocio: **quién compra**.

> **Cliente objetivo:** gente joven que decora sus cosas — portátil, móvil,
> botella, casco. Compra por impulso, **desde el móvil**, y quiere ver su
> diseño convertido en stickers cuanto antes.

De ahí sale todo lo demás. La tienda se llama **Visual** (nov 2026). El logo
es provisional: la palabra como pegatina, en `components/marca/Marca.tsx`.

---

## La idea: la interfaz se comporta como una pegatina

En vez de inventar una estética ajena al producto, la interfaz usa el
lenguaje visual del propio sticker: **contorno negro grueso** (como el
troquelado), **sombra dura desplazada** (como una pegatina despegándose del
papel), bloques de color plano y alguna pieza ligeramente girada. Es
reconocible al instante y encaja con un público joven sin caer en lo
infantil.

## Color

**La regla que manda:** la página se llena con los diseños del cliente, y
esos colores acaban impresos. Por eso **toda superficie que toque obra del
cliente es neutra** — blanco o casi blanco. El color fuerte vive en la
cabecera, los botones y las zonas de marketing, nunca detrás de un diseño.

| Token | Valor | Uso |
|---|---|---|
| `--tinta` | `#14121A` | Contornos, texto principal, cabecera. Es el "troquel" |
| `--papel` | `#FFFFFF` | Tarjetas, paneles, el pliego. Zona de trabajo: siempre neutra |
| `--hueso` | `#F7F6F4` | Fondo de página. Neutro cálido, sin tinte de marca |
| `--rosa` | `#E11D48` | Color de marca. Botón de acción, segunda palabra del logo |
| `--rosa-oscuro` | `#BE123C` | Hover y estado presionado del rosa |
| `--azul` | `#2563EB` | **Solo** el paso actual del proceso y el foco de teclado |
| `--azul-oscuro` | `#1D4ED8` | Hover del azul |
| `--gris` | `#5A5668` | Texto secundario |
| `--gris-claro` | `#8E8A9B` | Notas al pie, unidades |
| `--linea` | `#E3E0E6` | Separadores suaves (los bordes fuertes usan `--tinta`) |

Contraste comprobado: rosa y azul sobre blanco superan 4.5:1, y el blanco
sobre ambos también — cumplen AA para texto normal.

**Dos reglas de uso**

1. El rosa no es fondo de superficies grandes: es relleno de botón, palabra
   del logo o bloque de marketing corto. Extendido, cansa y compite con los
   diseños del cliente.
2. El azul está reservado a "dónde estás": el paso actual y el foco de
   teclado. Si se usa también para enlaces o adornos, deja de informar.
   *(Esta regla ya estaba en la versión anterior y se mantiene a propósito:
   reservar un color para la posición es de las pocas cosas que estaban
   bien resueltas.)*

## Tipografía

**Space Grotesk, una sola familia para todo.** Su perfil de uso incluye
literalmente "stickers", "pop art" y "gen-z": tiene carácter suficiente
para titulares grandes y sigue siendo legible en botones y etiquetas.

| Peso | Uso |
|---|---|
| 700 | Logo y titulares (32px o más, bien grandes) |
| 500 | Botones, navegación, etiquetas |
| 400 | Texto corrido |

Los números (milímetros, precios, cantidades) no llevan otra fuente: usan
`font-variant-numeric: tabular-nums` para que sigan alineando en columna.
*(La versión 1 usaba tres familias distintas, herencia del proyecto viejo;
una sola familia es más coherente y carga menos en móvil.)*

## Formas

- **Contorno:** 2px `--tinta` en tarjetas y botones. Es la firma visual.
- **Sombra dura:** `4px 4px 0 var(--tinta)`, sin desenfoque. Pegatina sobre papel.
- **Radio:** 14px en tarjetas y botones; 999px en etiquetas pequeñas.
- **Giro:** ±1.5° solo en elementos decorativos, nunca en algo que se pulsa.

## Estructura, pensada para el móvil primero

El cliente compra desde el teléfono, así que el móvil es el diseño real y
el escritorio es la ampliación — no al revés.

- **Cabecera:** 56px en móvil, 64px en escritorio. Fondo `--tinta`, con el
  logo y un único botón de acción.
- **Progreso:** en móvil, "Paso 1 de 4" con una barra fina — no cuatro
  galones que se comen la pantalla. En escritorio sí aparecen los cuatro
  con su rótulo.
- **Editor:** en móvil, el pliego arriba (que es lo que el cliente quiere
  ver) y los controles debajo, al alcance del pulgar. En escritorio, los
  dos paneles en paralelo.
- **Botón de compra:** siempre visible, fijo abajo en móvil.
- **Toques:** ningún control por debajo de 44×44px, con 8px de separación.

## Accesibilidad

- Contraste AA en todo el texto; nada de gris claro sobre gris.
- Foco de teclado siempre visible, en `--azul`.
- `prefers-reduced-motion` respetado en toda animación.
- Los campos numéricos abren el teclado numérico del móvil (`inputmode`).
- Nada de emojis como iconos.

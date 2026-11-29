# Identidad visual de Visual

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

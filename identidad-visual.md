# Identidad visual — Tienda de stickers (nombre provisional)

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

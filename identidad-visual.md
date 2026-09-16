# Identidad visual — Tienda de stickers (nombre provisional)

> Paleta e identidad diseñadas desde cero para este proyecto (no reutiliza
> la del proyecto anterior). El nombre de marca aún no está decidido — se
> usa el placeholder **"Pliego Stickers"** en todo el diseño; cambiarlo es
> solo texto y logo, no afecta a nada de la arquitectura ni del código.

**Idea central:** el color evoca el propio material de trabajo — papel y
vinilo de impresión — con un solo acento vivo que funciona como el "color
de pegatina": el naranja-coral de una etiqueta recién despegada.

## Color

| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#FAF6F0` | Fondo de página — blanco cálido, evoca el papel/vinilo del pliego |
| `--card` | `#FFFFFF` | Tarjetas, paneles, el propio pliego en el editor |
| `--ink` | `#1C1A1F` | Texto principal, fondo de la cabecera |
| `--muted` | `#6B6570` | Texto secundario |
| `--faint` | `#A39DA8` | Notas al pie, unidades (mm, ppp) |
| `--line` | `#E4DFE6` | Bordes y separadores |
| `--brand` | `#FF4B3E` | Acento principal — botón de acción, filo de cabecera, precio destacado |
| `--brand-2` | `#E23B2F` | Hover/presionado del acento principal |
| `--accent` | `#0F8B6C` | **Solo** el paso activo del proceso y el foco de teclado |
| `--accent-2` | `#0C6E56` | Hover del acento secundario |

**Reglas de uso**

1. `--brand` (coral) nunca es fondo de una superficie grande: es filo de la
   cabecera, subrayado de navegación, o el relleno de un botón de acción
   puntual ("Añadir al pedido", "Pagar"). Si se extiende a fondos grandes,
   pierde su función de señal y la página se vuelve estridente.
2. `--accent` (verde) está reservado para "aquí estás": el paso activo de
   la barra de progreso y el foco visible por teclado. Si se reutiliza para
   enlaces o decoración, deja de comunicar posición.
3. El cuerpo de la página es siempre claro (`--paper`/`--card`); `--ink`
   oscuro se limita a la cabecera y el texto — así el cliente ve sus
   colores reales sobre blanco, como se van a imprimir.
4. El acabado "Holograma" es el único lugar donde se admite un degradado
   decorativo (simulando el material), y solo en la muestra visual de ese
   acabado — nunca en botones ni fondos de interfaz.

## Tipografía

| Rol | Familia | Uso |
|---|---|---|
| Marca | **Fredoka** 600/700 | Solo el logotipo — redondeada y amigable, como una etiqueta |
| Interfaz | **Inter** 400/500/600/700 | Todo lo demás: navegación, botones, cuerpo de texto |
| Datos | **IBM Plex Mono** 400/500 | Milímetros, precios, código de pedido: todo lo que se alinea en columna o se compara |

## Cabecera

- Altura 64 px, fondo `--ink`, filo inferior de 3 px en `--brand`.
- Logo a la izquierda: nombre de marca en blanco, con la palabra
  "Stickers" (o equivalente) en `--brand`.
- Navegación a la derecha, mayúsculas, `letter-spacing: .08em`, subrayado
  en `--brand` al pasar el cursor y en la sección actual.
- Enlaces de contacto/redes sociales (FR-028) a la derecha del todo, con
  íconos, siempre visibles.

## Barra de pasos

Cuatro tramos bajo la cabecera, visibles durante todo el proceso de compra:

| Estado | Fondo | Texto | Círculo |
|---|---|---|---|
| Actual | `--accent` | blanco | blanco con número en `--accent` |
| Recorrido | `#D8D3DC` | `--muted` | `--faint` — clicable, se puede volver |
| Pendiente | `#EDEAF0` | `--faint` | `#C9C2CE` — no clicable |

Rótulos: **1 Diseña tu pliego · 2 Resumen y detalles · 3 Envío · 4 Pago**.
En pantallas estrechas se conservan los cuatro tramos y solo queda el
número visible.

## Accesibilidad (constitución, principio X)

- Contraste mínimo AA en todo texto sobre `--paper`, `--card` e `--ink`.
- `--brand` sobre `--paper` cumple AA para texto grande/botones, no para
  texto pequeño de párrafo — no se usa así.
- Foco de teclado siempre visible con `--accent`, nunca solo con color
  (se acompaña de contorno).
- `prefers-reduced-motion` respetado en cualquier transición o animación.

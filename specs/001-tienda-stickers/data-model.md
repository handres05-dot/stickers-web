# Modelo de datos — 001 · Tienda de pliegos de stickers

**Plan:** `plan.md` · **Estado:** Borrador · **Fecha:** 2026-09-16

> Alcance de esta versión: solo las entidades que necesitan las **fases
> 0-3** de `plan.md` (catálogo, editor/empaquetado, pedido y precio).
> Envío y pago (fases 4-5) se modelan cuando les toque — ver §6.

---

## 1. Entidades

### Acabado
El material/acabado que el cliente elige para un pliego (Brillante, Mate,
Holograma). Gestionado por el administrador (FR-025).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `nombre` | string | único, ej. "Brillante" |
| `precioPorCopiaCents` | int | precio por copia en céntimos de EUR — entero para evitar errores de coma flotante en dinero. Valor inicial (seed) de los tres acabados: `500` = 5,00 €, editable desde el panel de administración (FR-025) |
| `activo` | boolean | un acabado desactivado no aparece para clientes nuevos, pero no rompe pedidos ya creados con él |
| `creadoEn`, `actualizadoEn` | datetime | |

### Usuario (cuenta opcional)
Solo existe si el cliente decide crear cuenta (FR-014). Las tablas propias
de Auth.js (`Account`, `Session`, `VerificationToken`) se añaden aparte por
su adaptador de Prisma; esta es la tabla de dominio.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `email` | string | único |
| `creadoEn` | datetime | |

### Pedido
El conjunto de pliegos que un cliente arma antes de pagar. Empieza en
estado `borrador` y persiste en el servidor asociado a un token de sesión
de navegador (no requiere cuenta) — esto es lo que hace que "persista en la
sesión del navegador" (FR-014) sobreviva a un refresco de página o un cierre
accidental de pestaña.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `codigo` | string | único, asignado al crear el pedido (FR-023a) — ej. `PL-2026-000123` |
| `sessionToken` | string | identifica al invitado antes de pagar; se guarda en una cookie |
| `usuarioId` | string? | null si es invitado; se enlaza si el cliente crea/usa una cuenta |
| `estado` | enum | `borrador` en esta versión (`pagado`, `en_produccion`, `enviado` se activan en fases 5-6) |
| `creadoEn`, `actualizadoEn` | datetime | |

**Invariante:** un `Pedido` en `borrador` es mutable; a partir de `pagado`
(fase 5) se vuelve de solo lectura salvo el propio campo `estado`.

### Pliego
Una hoja dentro de un pedido. Un pliego tiene un solo acabado (FR-008) y
puede contener varios diseños distintos (FR-006a).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `pedidoId` | string | |
| `acabadoId` | string | |
| `copiasCompletas` | int | veces que se repite la hoja entera tal cual quedó armada (FR-011). Por defecto 1 |
| `creadoEn`, `actualizadoEn` | datetime | |

### DiseñoEnPliego
Una imagen del cliente dentro de un pliego, con su tamaño y cuántas copias
de ella se piden en esa hoja (FR-006a).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `pliegoId` | string | |
| `imagenOriginalUrl` | string | URL de Cloudinary de la imagen tal cual se subió |
| `imagenProcesadaUrl` | string? | URL de Cloudinary tras quitar el fondo; null si no se pidió o falló (FR-003) |
| `anchoMm` | int | 20-60 (FR-007) |
| `altoMm` | int | 20-60 (FR-007) — cuadrado en v1, pero se guardan los dos ejes por si deja de serlo |
| `copias` | int | cuántas copias de este diseño concreto van en la hoja |
| `posX`, `posY` | int? | posición en mm dentro de la hoja, resultado de `lib/packing`; se recalcula pero se guarda la última posición válida para que el resumen (HU-5) no "salte" entre pantallas |
| `orden` | int | orden de inserción, para reproducibilidad del empaquetado |
| `creadoEn`, `actualizadoEn` | datetime | |

## 2. Relaciones

```
Acabado 1───N Pliego N───1 Pedido
                │
                └──N DiseñoEnPliego

Usuario 1───N Pedido (opcional)
```

## 3. Invariantes de negocio

- Un `Pliego` referencia exactamente un `Acabado` (FR-008).
- `precioPliego = acabado.precioPorCopiaCents × (Σ copias de sus DiseñoEnPliego) × pliego.copiasCompletas` (FR-015) — se calcula siempre en servidor, nunca se lee un precio guardado del lado del cliente.
- Cada `anchoMm`/`altoMm` de `DiseñoEnPliego` está entre 20 y 60 (FR-007); se valida en el borde (cliente) y se revalida en el servidor antes de persistir (constitución, principio IX).
- Borrar un `DiseñoEnPliego` o cambiar su tamaño/copias invalida `posX`/`posY` de todos los diseños de ese pliego hasta que `lib/packing` recalcule (FR-009).
- No se permite un `Pliego` sin al menos un `DiseñoEnPliego`.

## 4. Esquema Prisma (borrador)

```prisma
model Acabado {
  id                  String   @id @default(cuid())
  nombre              String   @unique
  precioPorCopiaCents Int
  activo              Boolean  @default(true)
  creadoEn            DateTime @default(now())
  actualizadoEn       DateTime @updatedAt
  pliegos             Pliego[]
}

model Usuario {
  id       String   @id @default(cuid())
  email    String   @unique
  creadoEn DateTime @default(now())
  pedidos  Pedido[]
}

model Pedido {
  id            String    @id @default(cuid())
  codigo        String    @unique
  sessionToken  String
  usuarioId     String?
  usuario       Usuario?  @relation(fields: [usuarioId], references: [id])
  estado        String    @default("borrador")
  creadoEn      DateTime  @default(now())
  actualizadoEn DateTime  @updatedAt
  pliegos       Pliego[]
}

model Pliego {
  id               String          @id @default(cuid())
  pedidoId         String
  pedido           Pedido          @relation(fields: [pedidoId], references: [id])
  acabadoId        String
  acabado          Acabado         @relation(fields: [acabadoId], references: [id])
  copiasCompletas  Int             @default(1)
  creadoEn         DateTime        @default(now())
  actualizadoEn    DateTime        @updatedAt
  disenos          DisenoEnPliego[]
}

model DisenoEnPliego {
  id                 String   @id @default(cuid())
  pliegoId           String
  pliego             Pliego   @relation(fields: [pliegoId], references: [id])
  imagenOriginalUrl  String
  imagenProcesadaUrl String?
  anchoMm            Int
  altoMm             Int
  copias             Int
  posX               Int?
  posY               Int?
  orden              Int
  creadoEn           DateTime @default(now())
  actualizadoEn      DateTime @updatedAt
}
```

*(Nota: se usa `String`/`Int` en vez de enums de Postgres para `estado` por
simplicidad de migraciones en esta fase; se puede endurecer a un `enum`
nativo cuando la fase 5 defina todos sus valores posibles.)*

## 5. Trazabilidad

| FR | Entidad/campo |
|---|---|
| FR-001, 001a | `DiseñoEnPliego.imagenOriginalUrl`, `anchoMm/altoMm` |
| FR-002, 003, 004 | `DiseñoEnPliego.imagenProcesadaUrl` |
| FR-005, 025 | `Acabado` |
| FR-006, 006a, 009 | `DiseñoEnPliego.posX/posY`, `.copias` |
| FR-007 | `DiseñoEnPliego.anchoMm/altoMm` (validado 20-60) |
| FR-008 | `Pliego.acabadoId` (uno solo) |
| FR-010, 013 | `Pedido.pliegos` (colección mutable en `borrador`) |
| FR-011 | `Pliego.copiasCompletas` |
| FR-014 | `Pedido.sessionToken`, `.usuarioId` |
| FR-015 | Invariante de precio (§3) |
| FR-023a | `Pedido.codigo` |

## 6. Fuera de esta versión (se modela en fase 4-5)

- **Congelar el precio al pagar.** Hoy `Pliego` solo referencia `acabadoId`, así que el precio se lee siempre del catálogo vigente — correcto mientras el pedido es borrador (FR-015). Cuando llegue la fase 5, hay que guardar en el `Pliego` una copia del `precioPorCopiaCents` en el momento del pago, para que cambiar un precio en el panel de administración no altere retroactivamente lo que ya se cobró en pedidos anteriores.
- Dirección de envío y método de envío (FR-017, 018).
- Estados `pagado`/`en_producción`/`enviado` y su historial con timestamps (FR-024a) — el campo `Pedido.estado` ya existe, pero la tabla de historial append-only se añade cuando se implemente la fase 6.
- Todo lo relacionado con Stripe (referencia de pago, importe cobrado, moneda) — fase 5.

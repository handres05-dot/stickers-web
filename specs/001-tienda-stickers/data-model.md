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
| `activo` | boolean | un acabado desactivado no aparece para clientes nuevos, pero no rompe pedidos ya creados con él |
| `costeHojaCents` | int | lo que le cuesta al taller una hoja SRA3 de este material (FR-040) |
| `costeImpresionCents` | int | tóner o tinta por hoja impresa (FR-040) |
| `creadoEn`, `actualizadoEn` | datetime | |

El precio ya no vive aquí: depende de cuántos stickers lleve la hoja, y por
eso está en `TramoPrecio`.

### TramoPrecio
Escalón de precio por cantidad, dentro de un acabado (FR-015). Permite que
una hoja con muchos stickers pequeños no salga desproporcionadamente cara.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `acabadoId` | string | |
| `desdeStickers` | int | a partir de cuántos stickers en la hoja aplica este precio. Siempre existe un tramo con `1` |
| `precioPorCopiaCents` | int | precio por copia en céntimos de EUR — entero, para no arrastrar errores de coma flotante en dinero |

**Invariante:** cada acabado tiene al menos un tramo, y uno de ellos empieza
en 1. Para una hoja con N stickers se aplica el tramo de mayor
`desdeStickers` que no supere N.

### Ajustes
Valores de configuración general que el administrador cambia sin tocar
código. Una sola fila.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | int | siempre 1 |
| `costeManipulacionStickerCents` | int | pelado y manipulación por sticker (FR-040) |
| `costeFijoPedidoCents` | int | embalaje y etiqueta, por pedido (FR-040) |
| `margenRegistroMm` | int | franja reservada en cada borde de la hoja para las marcas del plóter (ADR-009); pendiente de medir con una hoja real |
| `diasProduccionMin`, `diasProduccionMax` | int | plazo mostrado antes de pagar (FR-019) |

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
| `precioPorCopiaCents` | int? | precio del tramo aplicado. Null mientras el pedido es borrador (se recalcula siempre); se fija al pagar y ya no cambia, aunque después se editen los tramos (FR-015a) |
| `creadoEn`, `actualizadoEn` | datetime | |

### DiseñoEnPliego
Una imagen del cliente dentro de un pliego, con su tamaño y cuántas copias
de ella se piden en esa hoja (FR-006a).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (cuid) | |
| `pliegoId` | string | |
| `publicId` | string | identificador de la imagen en Cloudinary; de él salen todas sus versiones |
| `publicIdOriginal` | string? | la imagen de la que salió esta, cuando el cliente retocó el recorte a mano (FR-031). Vacío mientras nadie retoque nada. El retoque se guarda como imagen nueva —la goma trabaja sobre píxeles, no sobre una transformación—, así que sin esto no habría vuelta atrás, y lo que sube el cliente no se sobrescribe nunca |
| `sinFondo` | boolean | si se le quitó el fondo (FR-002). Queda en falso tras un retoque: el recorte ya va dentro del archivo |
| `sinMargenes` | boolean | si se le recortó el margen vacío (FR-037) |
| `bordeMm` | decimal | grosor del borde blanco; 0 si no lleva (FR-029) |
| `anchoPx`, `altoPx` | int | píxeles de la imagen que se está usando. Sirven para avisar si no da la resolución al tamaño pedido (FR-039) |
| `anchoMm` | int | 20-60 (FR-007) |
| `altoMm` | int | 20-60 (FR-007) — cuadrado en v1, pero se guardan los dos ejes por si deja de serlo |
| `copias` | int | cuántas copias de este diseño concreto van en la hoja |
*No se guarda la posición de cada pieza en la hoja:* el empaquetado es una
función determinista —hay un test que lo comprueba— así que a partir de los
mismos diseños devuelve siempre exactamente el mismo acomodo. Guardarlo
obligaría a mantenerlo sincronizado a cada cambio, con el riesgo de que
quedara desfasado.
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

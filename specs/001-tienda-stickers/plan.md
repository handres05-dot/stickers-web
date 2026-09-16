# Plan técnico — 001 · Tienda de pliegos de stickers personalizados

**Spec:** `spec.md` · **Research:** `research.md` · **Estado:** Borrador · **Fecha:** 2026-09-16

---

## 1. Arquitectura general

Una sola aplicación Next.js (monolito modular) con tres superficies:

- **Tienda pública** — home, selección de acabado, editor de pliego,
  resumen del pedido, envío, pago, y el portal de seguimiento por código de
  pedido.
- **Panel de administración** — catálogo de acabados/precios, cola de
  pedidos pagados, descarga del archivo de producción.
- **API interna** (Server Actions + un único route handler HTTP para el
  webhook de Stripe, que por naturaleza debe ser un endpoint público
  verificable por firma).

```
Cliente (navegador)
   │
   ├─ Next.js App Router ── páginas + Server Actions
   │        │
   │        ├─ lib/packing    (función pura: empaquetado del pliego)
   │        ├─ lib/pricing    (cálculo de precio, server-only)
   │        ├─ lib/orders     (creación/estado de pedidos, idempotencia)
   │        ├─ lib/images     (cliente Cloudinary: subida, recorte, composición)
   │        └─ lib/production (composición final + PDF vía pdf-lib)
   │
   ├─ PostgreSQL (Neon) ── vía Prisma
   ├─ Cloudinary ── imágenes originales, recortadas, compuestas
   ├─ Stripe ── Checkout + webhook firmado (app/api/webhooks/stripe)
   ├─ Resend ── correo transaccional
   └─ Auth.js ── sesión de cliente (opcional) y de administrador
```

El módulo `lib/packing` es una función pura sin dependencias (recibe una
lista de piezas con su tamaño y cantidad, devuelve su posición en la hoja).
Por eso se desarrolla y testea desde el día uno, en paralelo a todo lo
demás — no depende de la base de datos, de Cloudinary ni de Stripe.

## 2. Stack técnico

| Capa | Elección | ADR |
|---|---|---|
| Frontend + backend | Next.js 15, TypeScript, App Router, Server Actions | ADR-002 |
| Base de datos | PostgreSQL en Neon | ADR-003 |
| ORM | Prisma | ADR-003 |
| Autenticación | Auth.js, enlace mágico por correo | ADR-004 |
| Pagos | Stripe (Checkout + webhooks) | ADR-005 |
| Correo transaccional | Resend | ADR-006 |
| Imágenes: subida, quitado de fondo, CDN, composición | Cloudinary | ADR-001 |
| Empaquetado del pliego | Algoritmo propio (tipo MaxRects), TypeScript puro | ADR-007 |
| Generación de PDF de producción | `pdf-lib` | ADR-007 |
| Hosting | Vercel | ADR-008 |
| Testing | Vitest (unit/integración) + fast-check (tests de propiedad para packing) | Constitución, principio VIII |

## 3. Mapeo FR → módulo

| Área (FR) | Módulo / ruta | Notas |
|---|---|---|
| Carga y edición de imagen (FR-001, 001a, 002, 003, 004) | `lib/images/`, `app/editor/` | Proxy a Cloudinary; degradación a imagen original si falla (FR-003) |
| Pliego y armado (FR-005, 006, 006a, 007, 008, 009) | `lib/packing/`, `app/editor/` | `lib/packing` no importa nada de Next/Prisma/Cloudinary — función pura |
| Pedido (FR-010…014) | `lib/orders/`, `app/pedido/` | Pedido en construcción vive en la sesión del navegador hasta confirmarse |
| Precio (FR-015, 016) | `lib/pricing/` | Server-only; nunca se invoca desde el cliente ni confía en datos del cliente (principio IV) |
| Envío (FR-017, 018, 019) | `lib/shipping/`, `app/envio/` | Tramos e importes configurables desde `app/admin/` |
| Pago (FR-020, 021, 022) | `app/pago/`, `app/api/webhooks/stripe/` | El estado "pagado" solo lo cambia el webhook (principio V) |
| Confirmación y seguimiento (FR-023, 023a, 024, 024a) | `lib/orders/`, `app/pedido/[codigo]/` | Historial de estados como tabla propia (append-only) |
| Administración (FR-025, 026, 027) | `app/admin/`, `lib/production/` | Protegido por Auth.js con rol `admin` |
| Contacto (FR-028) | `components/Header.tsx`, `components/Footer.tsx` | Estático, según `identidad-visual.md` |

## 4. Fases de implementación

1. **Fase 0 — Fundamentos.** Proyecto Next.js + TypeScript, `prisma/schema.prisma` inicial, cuentas de Cloudinary/Stripe/Resend/Neon/Vercel en modo prueba, CI con lint + test. Sin esto, nada más puede empezar.
2. **Fase 1 — Catálogo y home.** Acabados en base de datos (seed: Brillante, Mate, Holograma), home pública con la identidad visual de `identidad-visual.md`, selección de acabado (FR-005, FR-028).
3. **Fase 2 — Núcleo: imagen y empaquetado.** Subida y recorte de fondo vía Cloudinary (FR-001…004), y en paralelo — sin depender de lo anterior — el algoritmo de empaquetado `lib/packing` como función pura con tests de propiedad (FR-006, 006a, 007, 009).
4. **Fase 3 — Pedido multi-pliego y precio.** Añadir varios pliegos y varios diseños por pliego, resumen, cálculo de precio en servidor (FR-008, 010…016).
5. **Fase 4 — Envío.** Formulario de dirección y costo en dos tramos (FR-017…019).
6. **Fase 5 — Pago.** Stripe Checkout, webhook firmado, idempotencia (FR-020…022, principios IV-VI).
7. **Fase 6 — Confirmación y seguimiento.** Correo con código y enlace, portal con historial de estados (FR-023, 023a, 024, 024a).
8. **Fase 7 — Administración.** Panel de acabados/precios, cola de pedidos, generación del PDF de producción a 250 ppp (FR-025…027).
9. **Fase 8 — Cuenta de cliente.** Login con enlace mágico e historial de pedidos para quien decide registrarse (refuerzo de FR-014).

El hito que importa es el final de la **fase 6**: un cliente puede completar
la compra entera, de principio a fin, con pago real. Administración y
cuenta de cliente (fases 7-8) son necesarias para operar, pero no bloquean
que la tienda ya venda.

## 5. Desviaciones de la constitución

Ninguna identificada en este plan.

## 6. Estrategia de test

Test antes que código (principio VIII) en el núcleo transaccional:
`lib/packing`, `lib/pricing`, `lib/orders`, y el handler del webhook de
Stripe. `lib/packing` usa `fast-check` para probar propiedades (las piezas
nunca se solapan, ninguna piezas cruza el borde de la hoja, el número total
de copias coincide con lo pedido). El resto (home, contenido estático) no
exige test previo.

## 7. Observabilidad

Todo error de subida/recorte de imagen, de creación de pedido o de webhook
de pago se registra con `orderId` (o un identificador temporal antes de
crear el pedido) y sin datos personales en claro, según el principio XI.

## 8. Fuera de esta fase

- Multi-idioma y multi-moneda.
- Facturación electrónica fiscal (se evalúa aparte si la normativa lo exige).
- App móvil nativa.
- Cualquier funcionalidad marcada "fuera de alcance" en `spec.md` §6.

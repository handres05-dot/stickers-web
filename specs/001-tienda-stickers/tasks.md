# Tareas — 001 · Tienda de pliegos de stickers

**Plan:** `plan.md` · **Estado:** En curso · **Fecha:** 2026-09-16

> Alcance de este documento: **fases 0-3** de `plan.md` (fundamentos,
> catálogo/home, el núcleo de imagen + empaquetado, y el pedido con su
> resumen). Envío, pago, seguimiento y administración se planifican cuando
> les toque, según la prioridad acordada: primero los pasos 1 y 2 del
> proceso de compra.
>
> Convención: una tarea = un cambio revisable. `[test]` significa que debe
> fallar por la razón correcta antes de escribir la implementación
> (constitución, principio VIII).

---

## Fase 0 — Fundamentos

- [x] **T001** Proyecto Next.js + TypeScript (App Router), `tsconfig`, `next.config` — FR: — · Archivos: `package.json`, `tsconfig.json`, `next.config.mjs`
- [x] **T002** Entorno de test: Vitest + fast-check — FR: — · Archivo: `vitest.config.mts`
- [x] **T003** Esquema Prisma con las 5 entidades de `data-model.md` — FR: — · Archivo: `prisma/schema.prisma`
- [x] **T004** Variables de entorno documentadas (`.env.example`) — FR: — · Archivo: `.env.example`
- [x] **T005** Tokens de identidad visual como variables CSS + carga de fuentes — FR: — · Archivos: `app/globals.css`, `app/layout.tsx`
- [x] **T006** Seed de los tres acabados a 5,00 €/copia — FR: FR-005 · Archivo: `prisma/seed.ts`
- [x] **T007** Cabecera y pie con enlaces de contacto/redes — FR: FR-028 · Archivos: `components/Header.tsx`, `components/Footer.tsx`

## Fase 1 — Catálogo y home

- [ ] **T008** `[test]` Lectura del catálogo: solo acabados activos, ordenados — FR: FR-005 · Archivo: `lib/catalog/catalog.test.ts`
      · *Pendiente a propósito: leer el catálogo queda fuera del núcleo transaccional, y la constitución (principio VIII) permite escribir su test después. Necesita además una base de datos de test, que aún no existe.*
- [x] **T009** `lib/catalog` leyendo de la base de datos — FR: FR-005 · Archivo: `lib/catalog/index.ts`
- [x] **T010** Home pública con la identidad visual y llamada a la acción principal — FR: FR-028 · Archivo: `app/page.tsx`
- [x] **T011** Selección de acabado antes de entrar al editor, con su precio por copia — FR: FR-005 · Archivo: `app/acabados/page.tsx`
- [x] **T012** Barra de cuatro pasos según `identidad-visual.md` — FR: — · Archivo: `components/StepBar.tsx`

## Fase 2 — Núcleo: imagen y empaquetado

**Empaquetado (función pura — se puede hacer desde el día uno, en paralelo)**

- [x] **T013** `[test]` Propiedades de `lib/packing` con fast-check: las piezas nunca se solapan, ninguna cruza el borde de la hoja, la separación entre piezas es ≥ 3 mm, y el número de piezas colocadas nunca supera lo pedido — FR: FR-006, FR-006a · Archivo: `lib/packing/packing.test.ts`
- [x] **T014** Implementar `lib/packing` (tipo MaxRects, admite piezas de tamaños distintos) hasta que T013 pase — FR: FR-006, FR-006a, FR-009 · Archivo: `lib/packing/index.ts`

**Precio (server-only)**

- [x] **T015** `[test]` `lib/pricing`: precio = precio por copia × Σ copias de todos los diseños × copias completas del pliego — FR: FR-015 · Archivo: `lib/pricing/pricing.test.ts`
- [x] **T016** Implementar `lib/pricing`, sin aceptar ningún importe que venga del cliente — FR: FR-015 · Archivo: `lib/pricing/index.ts`

**Imagen**

- [x] **T017** Subida a Cloudinary con límites de formato y tamaño validados en cliente y servidor — FR: FR-001 · Archivos: `lib/images/upload.ts`, `app/editor/actions.ts`
- [x] **T018** Quitar fondo bajo demanda (nunca automático), con degradación a la imagen original si falla — FR: FR-002, FR-003 · Archivo: `lib/images/cutout.ts`
- [x] **T019** Ajuste automático de resolución al tamaño físico de la pieza — FR: FR-001a · Archivo: `lib/images/resolution.ts`

**Editor**

- [x] **T020** Editor de dos paneles: subir una o varias imágenes distintas, con vista previa de cada una antes y después del recorte — FR: FR-004, FR-006a · Archivo: `app/editor/page.tsx`
- [x] **T021** Control de tamaño por diseño (20-60 mm) con validación y mensaje de rango — FR: FR-007, FR-035 · Archivo: `components/editor/ControlPasos.tsx`
- [x] **T022** Control de copias por diseño, y recálculo en vivo del acomodo y del precio al cambiar tamaño/copias/añadir/quitar diseños — FR: FR-009 · Archivo: `components/editor/DesignList.tsx`
- [x] **T023** Vista previa del pliego A3 con las piezas acomodadas en su posición real — FR: FR-006 · Archivo: `components/editor/SheetPreview.tsx`


---

## Fase 3 — El pedido y su resumen (paso 2)

### Precio por tramos

- [x] **T024** `[test]` `precioPorCopiaSegunTramos`: se aplica el tramo mayor que no supera la cantidad, pedir más nunca encarece el precio unitario, y un catálogo sin tramo inicial falla en vez de inventarse un precio — FR: FR-015 · Archivo: `lib/pricing/pricing.test.ts`
- [x] **T025** Tramos de precio por acabado y cantidad, con sus costes y los ajustes del taller — FR: FR-015, FR-015a, FR-040 · Archivos: `prisma/schema.prisma`, `lib/pricing/index.ts`, `prisma/seed.ts`

### Guardar el pedido

- [x] **T026** `[test]` Base de datos de pruebas aparte, que se crea vacía en cada ejecución — FR: — · Archivos: `vitest.config.mts`, `test/preparar-db.ts`
- [x] **T027** `[test]` Código de pedido: forma fija, sin caracteres que se confundan al leerlos, y se acepta escrito de cualquier manera — FR: FR-023, FR-023a · Archivo: `lib/orders/codigo.test.ts`
- [x] **T028** `[test]` Cálculo del pliego: el importe siempre es stickers × precio × copias, solo se cobra lo que cabe, y se avisa si una imagen no da resolución — FR: FR-012, FR-015, FR-038, FR-039 · Archivo: `lib/orders/calculo.test.ts`
- [x] **T029** `[test]` Pedido borrador: una sesión = un pedido, añadir/editar/quitar pliegos, nadie toca el pliego de otra sesión, y el precio congelado no cambia aunque cambien los tramos — FR: FR-013, FR-014, FR-015a · Archivo: `lib/orders/orders.test.ts`
- [x] **T030** Implementar `lib/orders` hasta que T027-T029 pasen: sesión de invitado en cookie `httpOnly`, límites revalidados en el servidor y precio recalculado siempre — FR: FR-013, FR-014, FR-015a, FR-023 · Archivos: `lib/orders/`, `lib/piezas/limites.ts`
- [x] **T031** "Añadir al pedido" guarda el pliego de verdad y lleva al paso 2; el editor vuelve a abrir un pliego guardado — FR: FR-013, FR-014 · Archivos: `app/editor/actions.ts`, `app/editor/page.tsx`, `components/editor/Editor.tsx`

### Paso 2 — Resumen del pedido

- [x] **T032** Pantalla de resumen: pliegos con su hoja, medidas, copias colocadas e importe; total, plazo de producción y aviso de resolución — FR: FR-012, FR-019, FR-038, FR-039 · Archivos: `app/pedido/page.tsx`, `components/pedido/BotonQuitar.tsx`

---

## Fase 7 (adelantada) — Panel de administración

- [x] **T033** `[test]` Contraseña del administrador: reconoce la buena, rechaza cualquier otra, nunca repite huella y no revienta con una huella rota — FR: FR-025, FR-026 · Archivo: `lib/admin/clave.test.ts`
- [x] **T034** `[test]` Sesión del panel: no se puede estirar la caducidad, caduca, y una ficha de otro secreto no abre nada — FR: FR-025, FR-026 · Archivo: `lib/admin/sesion.test.ts`
- [x] **T035** `[test]` Coste y margen de un pedido, comprobables con una calculadora, y margen negativo que se enseña tal cual — FR: FR-040 · Archivo: `lib/orders/costes.test.ts`
- [x] **T036** Puerta del panel: contraseña con huella scrypt en `.env`, ficha de sesión firmada en cookie `httpOnly`, freno a los intentos repetidos y orden `npm run admin:clave` — FR: FR-025, FR-026 · Archivos: `lib/admin/`, `scripts/clave-admin.ts`
- [x] **T037** Pantalla "Hoy", lista de pedidos con filtro y búsqueda, y detalle con cobro, coste y margen — FR: FR-026, FR-040 · Archivos: `app/admin/`
- [x] **T038** Arreglo: las imágenes de más de 1 MB no llegaban al servidor, y el tope real del proveedor son 10 MB, no 20 — FR: FR-001 · Archivos: `next.config.mjs`, `lib/images/upload.ts`
- [x] **T039** Arreglo: la orden que genera la clave del panel se colgaba en la segunda pregunta, y la huella con `$` la destrozaba el cargador de variables — FR: FR-025 · Archivos: `scripts/clave-admin.ts`, `lib/admin/clave.ts`
- [x] **T040** `[test]` Tiempo contado como lo cuenta una persona, y días laborables sin contar el fin de semana — FR: FR-019 · Archivo: `lib/fechas.test.ts`
- [x] **T041** El panel se reordena alrededor del trabajo: cola de pedidos con su hoja a la vista, un solo botón con el paso siguiente, aviso cuando un pedido se pasa del plazo prometido, y el dinero en una frase — FR: FR-019, FR-026, FR-040 · Archivos: `app/admin/(panel)/`, `components/admin/`, `lib/fechas.ts`
- [x] **T042** Clientes agrupados por correo, con su gasto y su historial — FR: FR-041 · Archivos: `app/admin/(panel)/clientes/`, `lib/admin/pedidos.ts`

### Archivo de producción

- [x] **T043** `[test]` Las cuentas del PDF: milímetros a puntos, la vuelta al eje vertical (el empaquetado cuenta desde arriba y el PDF desde abajo), y la línea de datos de cada hoja sin datos personales — FR: FR-027, FR-042 · Archivo: `lib/production/geometria.test.ts`
- [x] **T044** PDF de producción: una página por hoja a tamaño SRA3 real, piezas a 250 ppp en su posición exacta, datos del pedido en el margen y marcas de registro — FR: FR-027, FR-042, FR-043 · Archivos: `lib/production/pdf.ts`, `app/admin/(panel)/pedidos/[codigo]/pdf/route.ts`
- [x] **T045** Un archivo por material, y en cada hoja el nombre y el correo del cliente con la fecha del pedido — FR: FR-027, FR-042 · Archivos: `lib/production/`, `prisma/schema.prisma` (`Usuario.nombre`), `app/admin/(panel)/pedidos/[codigo]/`
- [x] **T046** `[test]` Nota del cliente por pliego: se guarda, se borra dejándola vacía, sobrevive a editar el pliego y nadie puede escribir en el pliego de otra sesión — FR: FR-044 · Archivo: `lib/orders/orders.test.ts`
- [x] **T047** Aclaración por pliego en el paso 2, destacada en el panel y marcada en el archivo de producción — FR: FR-044 · Archivos: `components/pedido/NotaPliego.tsx`, `app/pedido/`, `components/admin/`, `lib/production/`
---

## Fase 4 — El envío (paso 3)

- [x] **T048** `[test]` Tarifa de envío en dos tramos, sin bajar nunca al añadir hojas, y peso estimado del paquete — FR: FR-018 · Archivo: `lib/shipping/tarifas.test.ts`
- [x] **T049** `[test]` Código postal español: provincia deducida y zona (península, Baleares, Canarias, Ceuta y Melilla) — FR: FR-016a · Archivo: `lib/shipping/espana.test.ts`
- [x] **T050** `[test]` Dirección de envío: se guarda, se cambia sin duplicar, el precio lo calcula el servidor y el cliente queda registrado por su correo — FR: FR-016, FR-016a, FR-018, FR-041 · Archivo: `lib/orders/orders.test.ts`
- [x] **T051** `lib/shipping` con la interfaz `Transportista`, lista para que cada API sea otra implementación; las tarifas de hoy salen de la tabla que configura el dueño — FR: FR-018 · Archivos: `lib/shipping/`
- [x] **T052** Paso 3: quién recibe, dónde y cómo, con la provincia deducida del código postal, aviso fuera de península y el total sumando el envío a la vista — FR: FR-016, FR-016a, FR-016b, FR-018 · Archivos: `app/envio/`, `components/envio/`
- [x] **T053** Dirección y enlace de WhatsApp en la ficha del pedido del panel — FR: FR-026, FR-045 · Archivos: `lib/whatsapp.ts`, `app/admin/(panel)/pedidos/[codigo]/`
- [x] **T055** `[test]` Papelera: el pedido desaparece del trabajo pero vuelve entero, el cliente deja de ver su borrador, y un pedido cobrado no se puede destruir — FR: FR-046 · Archivo: `lib/admin/papelera.test.ts`
- [x] **T056** Papelera en el panel: mover, recuperar y borrar del todo, con la protección de los registros contables — FR: FR-046 · Archivos: `app/admin/(panel)/papelera/`, `components/admin/AccionPapelera.tsx`, `lib/admin/pedidos.ts`
- [x] **T057** `[test]` Municipios por código postal y provincia de una dirección, con el caso del enclave de Treviño — FR: FR-016c · Archivos: `lib/shipping/municipios.test.ts`, `lib/shipping/espana.test.ts`
- [x] **T058** Callejero del INE cargado en base de datos y ciudad propuesta al escribir el código postal, con elección cuando el código lo comparten varios pueblos — FR: FR-016c · Archivos: `prisma/datos/`, `prisma/importar-codigos-postales.ts`, `lib/shipping/municipios.ts`, `components/envio/FormularioEnvio.tsx`
---

## Fase 5 — El pago (paso 4)

- [x] **T059** `[test]` Preparar y confirmar el cobro: precio congelado al pagar, consentimientos con su hora, nada se marca pagado sin confirmación, y el mismo aviso repetido no mueve nada — FR: FR-015a, FR-020, FR-022, FR-047 · Archivo: `lib/orders/pago.test.ts`
- [x] **T060** `lib/payments` con la interfaz `PasarelaDePago`, la implementación de Stripe y una simulación que solo existe en desarrollo — FR: FR-020 · Archivos: `lib/payments/`
- [x] **T061** Webhook firmado como único camino a "pagado" — FR: FR-020 · Archivo: `app/api/pagos/aviso/route.ts`
- [x] **T062** Paso 4: repaso, consentimientos, botón con el importe y pantalla de vuelta que espera la confirmación — FR: FR-021, FR-047 · Archivos: `app/pago/`, `components/pago/`
- [x] **T063** Páginas legales, marcadas como pendientes de los datos fiscales — FR: — · Archivos: `app/legal/`
- [ ] **T064** Correo de confirmación con el código y el resumen — FR: FR-023 · **Bloqueado** hasta tener cuenta de Resend (ADR-006)
- [ ] **T065** Portal de seguimiento del pedido por código — FR: FR-024, FR-024a
- [ ] **T066** El margen del panel no cuenta el envío: falta configurar lo que cobra el transportista — FR: FR-040

---

- [x] **T067** `[test]` De la transparencia al trazado: máscara, engordado por distancia, contorno exterior y simplificación — FR: FR-048 · Archivo: `lib/production/silueta.test.ts`
- [x] **T068** Línea de corte en el PDF: un camino cerrado por sticker, siguiendo la silueta, con vuelta al rectángulo cuando no se puede — FR: FR-048 · Archivos: `lib/production/silueta.ts`, `lib/production/pdf.ts`
- [ ] **T069** Si una imagen ya no está en Cloudinary, el PDF falla con un error técnico: el panel debería decir qué pedido y qué diseño, y que hay que pedírsela al cliente — FR: FR-026

- [ ] **T054** Conectar la API de un transportista real (etiqueta y seguimiento) — FR: FR-018, FR-024 · **Pendiente** de elegir transportista y firmar tarifas

---

---

## Al cerrar cada tarea

1. ¿Qué FR cubre este código?
2. ¿Hay algo aquí que ningún FR pida? (si lo hay, sobra o falta enmendar `spec.md`)

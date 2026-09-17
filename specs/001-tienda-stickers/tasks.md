# Tareas — 001 · Tienda de pliegos de stickers

**Plan:** `plan.md` · **Estado:** En curso · **Fecha:** 2026-09-16

> Alcance de este documento: **fases 0-2** de `plan.md` (fundamentos,
> catálogo/home, y el núcleo de imagen + empaquetado). Envío, pago,
> seguimiento y administración se planifican cuando les toque, según la
> prioridad acordada: primero los pasos 1 y 2 del proceso de compra.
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

## Al cerrar cada tarea

1. ¿Qué FR cubre este código?
2. ¿Hay algo aquí que ningún FR pida? (si lo hay, sobra o falta enmendar `spec.md`)

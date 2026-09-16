# Tienda de stickers — desarrollo dirigido por especificación (SDD)

La especificación es la fuente de verdad; el código es su consecuencia.

```
memory/
  constitution.md              Principios no negociables del proyecto
specs/
  001-tienda-stickers/
    spec.md                    QUÉ y POR QUÉ — sin tecnología
    plan.md                    (siguiente) CÓMO — arquitectura y fases
    research.md                (siguiente) ADRs: decisiones y alternativas
    data-model.md               (siguiente) Entidades y esquema
    contracts/                 (siguiente) Contratos de API antes de implementar
    tasks.md                   (siguiente) Tareas con FR y archivos
templates/
  spec-template.md  plan-template.md  tasks-template.md  adr-template.md
```

## Orden

```
constitution ──► spec ──► plan + research ──► data-model + contracts ──► tasks ──► código
   (reglas)     (qué)          (cómo)              (formas y límites)    (pasos)
```

Si `spec.md` tiene un `[NECESITA ACLARACIÓN]` sin resolver, no se pasa a
`plan.md`. Si el plan viola la constitución sin documentarlo, no se pasa a
las tareas.

## Estado actual

- [x] `memory/constitution.md` — 11 principios ratificados.
- [x] `specs/001-tienda-stickers/spec.md` — borrador completo, con preguntas
      de negocio pendientes (ver spec §9) antes de pasar a `plan.md`.
- [ ] `plan.md`, `research.md`, `data-model.md`, `contracts/`, `tasks.md`.

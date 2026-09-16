# Tareas — NNN · [Nombre de la funcionalidad]

**Plan:** `plan.md` · **Estado:** Borrador · **Fecha:** AAAA-MM-DD

> Una tarea = un cambio revisable en una sesión. Cada tarea referencia el FR
> que cumple y el archivo principal que toca. Orden: test rojo antes que
> implementación en el núcleo transaccional (constitución, principio VIII).

---

## Fase 0 — Fundamentos
- [ ] **T001** [descripción] — FR: — · Archivo: `…`

## Fase 1 — [nombre]
- [ ] **T0xx** [descripción] — FR: FR-xxx · Archivo: `…`

---

## Convención
- `T0xx` secuencial, no se reordena tras asignarse.
- Cada tarea marcada `[test]` debe fallar por la razón correcta antes de implementar.
- Al cerrar una tarea: verificar qué FR cubre y si hay código sin FR que lo pida.

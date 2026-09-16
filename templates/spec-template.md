# Especificación funcional — NNN · [Nombre de la funcionalidad]

**Rama:** `NNN-nombre-corto` · **Estado:** Borrador · **Fecha:** AAAA-MM-DD
**Entrada:** «[descripción en una frase, tal como se pidió]»

> **Regla de oro:** aquí solo el QUÉ y el POR QUÉ. Si aparece el nombre de una
> librería, un framework, una tabla o un endpoint, va en `plan.md`.
> Marca cada hueco con **[NECESITA ACLARACIÓN: pregunta concreta]** en vez de suponer.

---

## 1. Resumen ejecutivo
[Dos o tres frases. Qué problema resuelve y para quién.]
**Métrica de éxito:** [algo medible y observable]

## 2. Usuarios
| Actor | Descripción | Necesidad principal |
|---|---|---|

## 3. Historias de usuario

### HU-1 — [título] (P0)
Como [actor], quiero [acción] para [beneficio].

**Criterios de aceptación**
1. **Dado** [contexto], **cuando** [acción], **entonces** [resultado observable].

## 4. Requisitos funcionales
Numerados y agrupados por área. Cada uno verificable y sin ambigüedad.
- **FR-001** El sistema [comportamiento observable].

## 5. Requisitos no funcionales
- **NFR-01 Rendimiento** — [número y condición de medida]
- **NFR-02 Seguridad** — …
- **NFR-03 Accesibilidad** — …

## 6. Fuera de alcance
[Lista explícita. Lo que no se dice que queda fuera, alguien lo dará por dentro.]

## 7. Supuestos
- **S-01** …

## 8. Riesgos
| Riesgo | Impacto | Mitigación |
|---|---|---|

## 9. Preguntas abiertas
- **[NECESITA ACLARACIÓN]** …

## 10. Trazabilidad
Cada FR aparece en al menos una tarea de `tasks.md`.

---

## Lista de comprobación antes de pasar a `plan.md`
- [ ] Ninguna mención a tecnología concreta
- [ ] Todos los criterios de aceptación son verificables por un humano
- [ ] Requisitos numerados y sin duplicados
- [ ] Alcance delimitado: hay una sección de "fuera de alcance" con contenido real
- [ ] Cero **[NECESITA ACLARACIÓN]** pendientes, o cada uno con dueño y fecha

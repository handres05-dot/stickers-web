# Agentes de revisión del código

Cuatro revisores que se lanzaron en paralelo el 27 de diciembre de 2026 sobre
`main` = `9d90345`, cada uno con un área. Encontraron cinco fallos críticos, entre
ellos el precio congelado que dejaba pedir 25 hojas pagando el precio de una.
El informe de aquella vez está en los archivos del proyecto
(`revision-codigo/informe-2026-12-27.md`) y lo que se arregló, en el PR #54.

| Agente | Área |
|---|---|
| `dinero-y-pagos` | precios, precio congelado, envío, Stripe, webhooks, reembolsos |
| `seguridad-y-panel` | puerta del panel, acciones del editor, límites por IP, RGPD |
| `imagenes-y-aguante` | memoria, quitafondos, PDF y DXF, acomodo, factura de Cloudinary |
| `datos-y-correccion` | Neon, esquema, índices, N+1, fechas, pruebas |

## Cómo usarlos

Revisión entera, los cuatro a la vez:

> revisa el código con los cuatro agentes de `.claude/agents/`

Uno solo, antes de publicar un cambio:

> pasa el agente `dinero-y-pagos` por este cambio

Los cuatro son **solo de lectura**: entregan un informe y no tocan nada. Arreglar es
un paso aparte, que se decide al ver el informe.

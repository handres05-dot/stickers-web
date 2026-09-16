# Especificación funcional — 001 · Tienda de pliegos de stickers personalizados

**Rama:** `001-tienda-stickers` · **Estado:** Borrador · **Fecha:** 2026-09-16
**Entrada:** «Tienda web donde el cliente sube una imagen, se le quita el fondo,
se arma un pliego con el mayor número de copias posible según el acabado
elegido, y puede comprar uno o varios pliegos de acabados distintos en un
mismo pedido.»

> **Regla de oro:** aquí solo el QUÉ y el POR QUÉ. Ninguna mención a
> frameworks, bases de datos ni proveedores concretos — eso vive en `plan.md`.

---

## 1. Resumen ejecutivo

Una tienda en línea de venta de pliegos de stickers personalizados: el
cliente sube una imagen, el sistema le quita el fondo, acomoda
automáticamente tantas copias de la pieza como caben en un pliego del
acabado elegido, y el cliente arma un pedido con uno o varios pliegos
(iguales o de acabados distintos) antes de pagar en línea.

**Métrica de éxito:** un cliente nuevo completa el recorrido subir imagen →
armar pliego → pagar en una sola sesión, sin soporte humano, con el importe
final calculado y verificado por el servidor.

## 2. Usuarios

| Actor | Descripción | Necesidad principal |
|---|---|---|
| Cliente comprador | Persona que quiere stickers de su propio diseño o foto | Ver rápido cuántas piezas le caben en el pliego y cuánto cuesta, sin sorpresas al pagar |
| Administrador/operador | Gestiona el catálogo y produce los pedidos | Ver qué se vendió, con qué acabado, y descargar el archivo listo para imprimir |

**[NECESITA ACLARACIÓN: ¿el cliente compra como invitado (sin cuenta) o se exige registro? Afecta HU-1 y FR-014.]**

## 3. Historias de usuario

### HU-1 — Subir y limpiar la imagen (P0)
Como cliente, quiero subir una foto o diseño y quitarle el fondo, para ver
solo la pieza que se va a imprimir.

**Criterios de aceptación**
1. **Dado** que subo una imagen válida, **cuando** confirmo la subida,
   **entonces** veo una vista previa de la imagen original.
2. **Dado** que tengo una imagen subida, **cuando** presiono "Quitar fondo",
   **entonces** veo la vista previa actualizada con el fondo eliminado.
3. **Dado** que el quitado de fondo falla, **cuando** eso ocurre,
   **entonces** el sistema me lo indica y me deja seguir con la imagen
   original en vez de bloquear el proceso.

### HU-2 — Elegir acabado y armar el pliego automáticamente (P0)
Como cliente, quiero elegir un acabado y ver cuántas copias de mi pieza caben
en un pliego, para saber qué estoy comprando antes de decidir cantidad.

**Criterios de aceptación**
1. **Dado** que elegí un acabado, **cuando** entro al editor,
   **entonces** veo el precio fijo de ese pliego con ese acabado.
2. **Dado** que tengo una pieza recortada, **cuando** el sistema arma el
   pliego, **entonces** veo el mayor número de copias que caben respetando
   el margen del pliego y la separación entre piezas.
3. **Dado** que cambio el tamaño de mi pieza, **cuando** el cambio se aplica,
   **entonces** el número de copias que caben se recalcula al instante.

### HU-3 — Ajustar tamaño y cantidad dentro de límites (P1)
Como cliente, quiero ajustar el tamaño de mi pieza dentro de un rango
permitido, para adaptarla a su uso final.

**Criterios de aceptación**
1. **Dado** un tamaño fuera del mínimo o máximo permitido, **cuando** intento
   aplicarlo, **entonces** el sistema lo rechaza y muestra el rango válido.

### HU-4 — Añadir varios pliegos a un mismo pedido (P0)
Como cliente, quiero añadir más de un pliego (del mismo acabado o de
acabados distintos) a mi pedido, para pedir todo junto en un solo envío.

**Criterios de aceptación**
1. **Dado** que ya tengo un pliego armado, **cuando** elijo "Añadir otro
   pliego", **entonces** puedo repetir el proceso de diseño con un acabado
   igual o distinto sin perder el pliego anterior.
2. **Dado** un pedido con varios pliegos, **cuando** lo reviso,
   **entonces** veo cada pliego por separado con su propio acabado y precio.

### HU-5 — Revisar el resumen antes de pagar (P0)
Como cliente, quiero ver el detalle completo de mi pedido antes de pagar,
para confirmar que es lo que quiero comprar.

**Criterios de aceptación**
1. **Dado** un pedido con uno o más pliegos, **cuando** llego al resumen,
   **entonces** veo por cada pliego: acabado, número de piezas, copias
   solicitadas de esa hoja, precio de la hoja y el total del pedido.
2. **Dado** el resumen, **cuando** decido cambiar algo, **entonces** puedo
   editar o eliminar un pliego sin perder los demás.

### HU-6 — Envío (P1)
Como cliente, quiero indicar dónde quiero recibir mi pedido y conocer el
costo de envío, para decidir si continúo con la compra.

**Criterios de aceptación**
1. **Dado** que estoy en el paso de envío, **cuando** ingreso una dirección
   incompleta, **entonces** el sistema me indica qué falta antes de avanzar.
2. **Dado** una dirección válida, **cuando** la confirmo, **entonces** veo el
   costo de envío sumado al total antes de pagar.

### HU-7 — Pagar de forma segura (P0)
Como cliente, quiero pagar con tarjeta de forma segura, para completar mi
pedido sin exponer mis datos.

**Criterios de aceptación**
1. **Dado** un pedido confirmado con envío, **cuando** completo el pago,
   **entonces** recibo confirmación solo después de que el pago fue
   verificado (no solo por haber vuelto del formulario de pago).
2. **Dado** un pago rechazado, **cuando** eso ocurre, **entonces** mi pedido
   armado no se pierde y puedo reintentar el pago.

### HU-8 — Confirmación y seguimiento (P1)
Como cliente, quiero recibir confirmación de mi pedido y poder consultar su
estado, para saber cuándo llega.

**Criterios de aceptación**
1. **Dado** un pago aprobado, **cuando** se confirma, **entonces** recibo un
   número de pedido y un resumen por el medio de contacto que di.

### HU-9 — Gestionar catálogo de acabados (P1, administrador)
Como administrador, quiero crear, editar y desactivar acabados con su
precio, para mantener el catálogo actualizado sin tocar código.

### HU-10 — Ver cola de producción (P1, administrador)
Como administrador, quiero ver los pedidos pagados pendientes de producción
y descargar el archivo del pliego listo para imprimir, para poder
producirlos.

## 4. Requisitos funcionales

**Carga y edición de imagen**
- **FR-001** El sistema permite subir una imagen en los formatos [NECESITA ACLARACIÓN: ¿qué formatos — JPG/PNG/WEBP?] hasta un tamaño máximo de [NECESITA ACLARACIÓN: MB].
- **FR-002** El sistema quita el fondo de la imagen solo cuando el cliente lo pide explícitamente, nunca automáticamente al subir.
- **FR-003** Si el quitado de fondo falla, el sistema degrada a la imagen original sin bloquear el flujo y lo indica al cliente.
- **FR-004** El sistema muestra una vista previa de la imagen antes y después de quitar el fondo.

**Pliego y armado automático**
- **FR-005** El cliente elige un acabado antes de empezar a armar el pliego; el acabado determina el precio fijo del pliego completo.
- **FR-006** El sistema acomoda automáticamente el mayor número de copias posible de la pieza dentro del pliego, respetando un margen de seguridad de [NECESITA ACLARACIÓN: mm] y una separación entre piezas de [NECESITA ACLARACIÓN: mm].
- **FR-007** El cliente puede ajustar el tamaño de su pieza entre un mínimo de [NECESITA ACLARACIÓN] y un máximo de [NECESITA ACLARACIÓN].
- **FR-008** Un pliego contiene un solo acabado; un pedido puede contener varios pliegos de acabados distintos.
- **FR-009** El número de copias que caben se recalcula automáticamente cada vez que cambia el tamaño de la pieza.

**Pedido**
- **FR-010** El cliente puede añadir múltiples pliegos a un mismo pedido antes de pagar.
- **FR-011** El cliente indica cuántas copias completas de cada hoja desea.
- **FR-012** El sistema muestra un resumen del pedido con, por cada pliego: acabado, piezas por hoja, copias solicitadas, precio de la hoja y total del pedido.
- **FR-013** El cliente puede editar o eliminar un pliego del pedido antes de pagar.
- **FR-014** El pedido en construcción persiste mientras el cliente no lo confirme. **[NECESITA ACLARACIÓN: ¿mediante cuenta de cliente o sesión de navegador sin registro?]**

**Precio**
- **FR-015** El precio mostrado al cliente siempre se recalcula en el servidor a partir del catálogo de acabados vigente al momento del pago (nunca se confía en un precio enviado por el cliente).
- **FR-016** **[NECESITA ACLARACIÓN: ¿existen descuentos por volumen o cupones en esta versión?]**

**Envío**
- **FR-017** El cliente ingresa una dirección de envío con validación de los campos obligatorios antes de continuar.
- **FR-018** El sistema calcula el costo de envío según [NECESITA ACLARACIÓN: transportista, zonas y tarifas].
- **FR-019** El sistema muestra el plazo estimado de producción y envío antes de que el cliente pague. **[NECESITA ACLARACIÓN: cuántos días hábiles de producción?]**

**Pago**
- **FR-020** El pago se procesa mediante un proveedor externo; el pedido se marca como pagado únicamente al recibir confirmación verificada de ese proveedor, nunca por el simple retorno del navegador.
- **FR-021** El sistema comunica al cliente el resultado del pago (aprobado o rechazado).
- **FR-022** Un pago rechazado no descarta el pedido armado; el cliente puede reintentarlo.

**Confirmación y seguimiento**
- **FR-023** Tras un pago aprobado, el cliente recibe un número de pedido y un resumen de lo comprado.
- **FR-024** El cliente puede consultar el estado de su pedido. **[NECESITA ACLARACIÓN: ¿portal de cliente, o solo por correo?]**

**Administración**
- **FR-025** Un administrador autenticado puede crear, editar y desactivar acabados junto con su precio.
- **FR-026** Un administrador puede ver la lista de pedidos pagados, ordenados por fecha, con acceso al archivo de producción de cada pliego.
- **FR-027** El sistema genera el archivo del pliego a la resolución de impresión definida. **[NECESITA ACLARACIÓN: ppp objetivo y formato de archivo de salida?]**

## 5. Requisitos no funcionales

- **NFR-01 Rendimiento** — El quitado de fondo responde en menos de [NECESITA ACLARACIÓN: segundos] para el 95 % de los casos.
- **NFR-02 Seguridad** — Cumple los principios IV, V y VI de `constitution.md` (precio en servidor, datos de tarjeta fuera de nuestra infraestructura, idempotencia en cobros).
- **NFR-03 Accesibilidad** — Contraste AA mínimo, navegación completa por teclado, foco visible.
- **NFR-04 Disponibilidad** — El catálogo y el checkout no dependen de que el servicio de quitado de fondo esté disponible; debe existir una alternativa que degrade con calidad menor antes que bloquear la compra.

## 6. Fuera de alcance (v1)

- Marketplace multi-vendedor.
- Aplicaciones móviles nativas.
- Productos distintos a pliegos de stickers (ropa, tazas, etc.).
- Programa de afiliados o referidos.
- Facturación electrónica fiscal, salvo que la normativa del país de operación lo exija desde el lanzamiento.
- Multi-moneda (ver S-03).

## 7. Supuestos

- **S-01** El pliego se imprime en un tamaño fijo por acabado (por ejemplo A3), no a medida libre elegida por el cliente.
- **S-02** El cliente es responsable de los derechos de la imagen que sube; se incluye un aviso legal, no una verificación automática de copyright.
- **S-03** La tienda opera con una sola moneda y país de envío en esta versión. **[NECESITA ACLARACIÓN: cuál país/moneda?]**

## 8. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El servicio de quitado de fondo por IA falla o es costoso a escala | Alto — bloquea el flujo principal | Prever más de un proveedor con orden de respaldo, y un método local como último recurso |
| Fraude de pago o contracargos | Medio-alto | Todo el manejo de tarjeta delegado al proveedor de pago; estado de pedido solo cambia por webhook firmado |
| Márgenes/separación mal calibrados frente a la impresora real de producción | Alto — producto físico defectuoso | Validar imprimiendo una hoja de prueba antes de fijar FR-006 en piedra |
| Checkout largo genera abandono | Medio | Checkout como invitado si FR-014 lo permite, pasos mínimos, progreso visible |

## 9. Preguntas abiertas

- **[NECESITA ACLARACIÓN]** ¿Compra como invitado o requiere cuenta? (afecta FR-014, HU-1)
- **[NECESITA ACLARACIÓN]** Formatos y tamaño máximo de imagen aceptados (FR-001)
- **[NECESITA ACLARACIÓN]** Márgenes y separación en mm entre piezas — depende de la impresora/plotter real (FR-006)
- **[NECESITA ACLARACIÓN]** Tamaño mínimo y máximo de pieza permitido (FR-007)
- **[NECESITA ACLARACIÓN]** Catálogo inicial de acabados y su precio (FR-005, FR-015)
- **[NECESITA ACLARACIÓN]** ¿Descuentos por volumen o cupones? (FR-016)
- **[NECESITA ACLARACIÓN]** Transportista y tarifas de envío (FR-018)
- **[NECESITA ACLARACIÓN]** Plazo de producción en días hábiles (FR-019)
- **[NECESITA ACLARACIÓN]** ¿Portal de cliente para seguimiento, o solo correo? (FR-024)
- **[NECESITA ACLARACIÓN]** Resolución (ppp) y formato de archivo de salida para producción (FR-027)
- **[NECESITA ACLARACIÓN]** País y moneda de operación (S-03)

## 10. Trazabilidad

Cada FR se listará en `tasks.md` cuando se escriba, agrupado por la fase de
`plan.md` que lo implemente.

---

## Lista de comprobación antes de pasar a `plan.md`

- [x] Ninguna mención a tecnología concreta
- [x] Todos los criterios de aceptación son verificables por un humano
- [x] Requisitos numerados y sin duplicados
- [x] Alcance delimitado: hay una sección de "fuera de alcance" con contenido real
- [ ] Cero **[NECESITA ACLARACIÓN]** pendientes — quedan 11, todas de negocio (precio, mm, envío, país). No se pasa a `plan.md` hasta resolverlas.

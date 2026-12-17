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
cliente sube una o varias imágenes distintas, el sistema les quita el fondo
automáticamente cuando lo pide, y acomoda tantas copias de cada diseño como
caben en un pliego del acabado elegido — pudiendo mezclar varios diseños
distintos en la misma hoja. El cliente arma un pedido con uno o varios
pliegos (iguales o de acabados distintos) antes de pagar en línea.

**Métrica de éxito:** un cliente nuevo completa el recorrido subir imagen →
armar pliego → pagar en una sola sesión, sin soporte humano, con el importe
final calculado y verificado por el servidor.

## 2. Usuarios

| Actor | Descripción | Necesidad principal |
|---|---|---|
| Cliente comprador | Persona que quiere stickers de su propio diseño o foto | Ver rápido cuántas piezas le caben en el pliego y cuánto cuesta, sin sorpresas al pagar |
| Administrador/operador | Gestiona el catálogo y produce los pedidos | Ver qué se vendió, con qué acabado, y descargar el archivo listo para imprimir |

El cliente compra como invitado; crear cuenta es opcional (ver FR-014).

## 3. Historias de usuario

### HU-1 — Subir y limpiar imágenes (P0)
Como cliente, quiero subir una o varias fotos o diseños distintos y
quitarles el fondo, para ver solo las piezas que se van a imprimir.

**Criterios de aceptación**
1. **Dado** que subo una imagen válida, **cuando** confirmo la subida,
   **entonces** veo una vista previa de la imagen original, y puedo subir
   imágenes adicionales distintas al mismo pliego.
2. **Dado** que tengo una imagen subida, **cuando** presiono "Quitar fondo",
   **entonces** veo la vista previa de esa imagen actualizada con el fondo
   eliminado (el recorte se aplica por imagen, no a todas a la vez).
3. **Dado** que el quitado de fondo falla, **cuando** eso ocurre,
   **entonces** el sistema me lo indica y me deja seguir con la imagen
   original en vez de bloquear el proceso.

### HU-2 — Elegir acabado y armar el pliego automáticamente (P0)
Como cliente, quiero elegir un acabado y ver cuántas copias de mis diseños
caben en un pliego, para saber qué estoy comprando antes de decidir
cantidad.

**Criterios de aceptación**
1. **Dado** que elegí un acabado, **cuando** entro al editor,
   **entonces** veo el precio por copia de ese acabado.
2. **Dado** que tengo una o varias piezas recortadas y le indiqué cuántas
   copias quiero de cada una, **cuando** el sistema arma el pliego,
   **entonces** veo todas las piezas acomodadas juntas en la hoja —
   respetando la separación entre piezas y llegando hasta el borde de la
   hoja — y el precio total (precio por copia × copias totales de todas las
   piezas).
3. **Dado** que cambio el tamaño o la cantidad de copias de cualquier
   diseño, o añado/quito un diseño del pliego, **cuando** el cambio se
   aplica, **entonces** el acomodo y el precio total se recalculan al
   instante.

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
   **entonces** veo por cada pliego: acabado, los diseños que contiene con
   sus copias, copias completas del pliego solicitadas, precio de la hoja y
   el total del pedido.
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
estado en tiempo real, para saber cuándo llega.

**Criterios de aceptación**
1. **Dado** un pago aprobado, **cuando** se confirma, **entonces** recibo por
   correo el código único de mi pedido, un resumen y un enlace a mi pedido.
2. **Dado** ese enlace o mi código de pedido, **cuando** consulto,
   **entonces** veo el historial completo de estados (creado, pagado, en
   producción, enviado) con fecha y hora de cada uno, sin necesidad de
   iniciar sesión.
3. **Dado** que tengo una cuenta, **cuando** inicio sesión, **entonces** veo
   el mismo historial para todos mis pedidos.

### HU-9 — Gestionar catálogo de acabados (P1, administrador)
Como administrador, quiero crear, editar y desactivar acabados con su
precio, para mantener el catálogo actualizado sin tocar código.

### HU-10 — Ver cola de producción (P1, administrador)
Como administrador, quiero ver los pedidos pagados pendientes de producción
y descargar el archivo del pliego listo para imprimir, para poder
producirlos.

## 4. Requisitos funcionales

**Carga y edición de imagen**
- **FR-001** El sistema permite subir una o varias imágenes distintas (formato JPG, PNG o WEBP, hasta 10 MB cada una) a un mismo pliego. *(Enmienda 2026-09-18: eran 20 MB. El proveedor de imágenes rechaza en el plan actual todo lo que pase de 10 MB —comprobado: «File size too large. Got 16652630. Maximum is 10485760»—, así que prometer 20 MB era prometer algo que iba a fallar. El límite se comprueba antes de subir, para avisar en vez de hacer esperar.)*
- **FR-001a** El sistema ajusta automáticamente la resolución de cada imagen a la calidad justa para el tamaño físico de su pieza (sin que el cliente tenga que pensar en píxeles ni DPI), equilibrando calidad de impresión y tamaño de archivo.
- **FR-002** El sistema quita el fondo de una imagen solo cuando el cliente lo pide explícitamente para esa imagen, nunca automáticamente al subir.
- **FR-003** Si el quitado de fondo falla, el sistema degrada a la imagen original sin bloquear el flujo y lo indica al cliente.
- **FR-004** El sistema muestra una vista previa de cada imagen antes y después de quitar el fondo.

**Herramientas de edición de la imagen**

*Distinción que ordena este grupo: FR-029 a FR-031 cambian lo que se
imprime; FR-032 y FR-033 solo cambian lo que el cliente ve en pantalla.*

- **FR-029** Cada imagen lleva un borde blanco alrededor de la pieza recortada desde que se sube, con grosor ajustable, para darle el acabado de pegatina troquelada. El cliente puede quitarlo. Va puesto de serie porque tapa los defectos de un recorte automático que no salió fino y deja sitio a la tolerancia de la cuchilla, y porque es lo que hace el resto del sector.
- **FR-030** El cliente puede recortar o encuadrar su imagen, quedándose solo con la parte que quiere imprimir. *Sin hacer: hasta el 17-12-2026 la barra de herramientas enseñaba una casilla «Recortar» apagada; se quitó, porque un botón que nunca responde es ruido.*
- **FR-031** El cliente puede retocar el recorte a mano con dos pinceles, Borrar y Restaurar: borra lo que el recorte automático dejó de más y devuelve lo que eliminó de menos. No hay más herramientas ni más ajustes que el grosor del pincel.
- ~~**FR-031a**~~ *Retirado el 17-12-2026.* Había una varita que quitaba el fondo por color, con una tolerancia que el cliente ajustaba. Era la herramienta que salía puesta al entrar a retocar, y obligaba a entender qué es una tolerancia antes de poder tocar la imagen. Las imágenes que no reconoce el recorte automático se arreglan con los dos pinceles de FR-031.
- **FR-032** El cliente puede activar una vista con fondo a cuadros que distingue las zonas transparentes de las blancas. Es una ayuda visual: no altera el archivo que se imprime.
- **FR-033** El sistema muestra sobre la vista previa la medida física de la pieza (cotas en milímetros), para que el cliente sepa de qué tamaño real es su sticker. También es ayuda visual y no se imprime.
- **FR-034** Al subir una imagen, el cliente la ve ampliada en una zona de trabajo donde puede apreciar el detalle y aplicarle las herramientas. Solo cuando está conforme la añade al pliego. Puede volver a abrir en esa misma zona cualquier diseño ya añadido, para seguir ajustándolo.
- **FR-035** El cliente ajusta el tamaño de su pieza milímetro a milímetro, con un control de más y menos — no con un deslizador, que en un móvil es difícil de acertar con el pulgar.
- **FR-036** Mientras trabaja una imagen, el cliente ve dibujadas sus cotas al lado, marcando hasta dónde llega la pieza. Esa zona muestra siempre el fondo a cuadros, que es donde se juzga si el recorte quedó bien.
- **FR-037** El cliente puede eliminar el margen transparente o vacío que rodea a su dibujo, de modo que el dibujo ocupe de verdad el tamaño indicado. Sin esto, una imagen con mucho margen se imprime más pequeña de lo que dicen sus medidas.
- **FR-038** Cuando lo que el cliente pide no cabe en una hoja, el sistema añade automáticamente las hojas que hagan falta, todas del mismo acabado, y se lo comunica. El cliente nunca ve un "no cabe": ve cuántas hojas lleva su pedido.

**Pliego y armado automático**
- **FR-005** El cliente elige un acabado (material) antes de empezar a armar el pliego; cada acabado tiene su propio precio por copia, configurado por el administrador. Todas las piezas de un mismo pliego comparten ese acabado.
- **FR-006** El sistema acomoda automáticamente, dentro de un mismo pliego, todas las piezas que el cliente definió (una o varias imágenes distintas, cada una con su cantidad de copias), maximizando cuántas caben en el área útil de la hoja SRA3 (ver S-01), con una separación de 3 mm entre piezas. Las piezas llegan hasta el borde de esa área útil; la franja reservada para las marcas de registro queda siempre libre.
- **FR-006a** El cliente puede añadir varios diseños distintos a un mismo pliego, indicando cuántas copias quiere de cada uno, y puede quitar o modificar un diseño sin afectar a los demás del mismo pliego.
- **FR-007** Cada pieza conserva la proporción de su dibujo: no se fuerza a cuadrada. El cliente ajusta el ancho o el alto y el otro lado le sigue solo. Cada lado va de 30 a 100 mm. El sistema reajusta la resolución de la imagen automáticamente al cambiar el tamaño (ver FR-001a). *(Enmienda 2026-09-22: antes iba de 20 a 60 mm, con el lado corto libre de bajar de 20 mm si el dibujo era muy alargado. El dueño amplió el máximo y subió el mínimo; se deja de admitir la excepción del lado corto porque el nuevo mínimo ya es una medida "normal" y no una casi vacía.)*
- **FR-007a** Una hoja SRA3 no admite más de **96 piezas**, sea cual sea su tamaño dentro del rango de FR-007. Es una consecuencia de FR-007 y FR-006, no una regla aparte: 96 es cuántas piezas de 30×30 mm (el tamaño mínimo) caben en el área útil con su separación de 3 mm; con piezas más grandes, siempre caben menos. Este número es también la unidad de referencia de la escala de precios (ver FR-015).
- **FR-008** Un pliego contiene un solo acabado (aunque varios diseños distintos); un pedido puede contener varios pliegos de acabados distintos.
- **FR-009** El acomodo de piezas en la hoja se recalcula automáticamente cada vez que cambia el tamaño o la cantidad de copias de cualquier diseño, o se añade o quita un diseño del pliego.

**Pedido**
- **FR-010** El cliente puede añadir múltiples pliegos a un mismo pedido antes de pagar.
- **FR-011** Además de la cantidad de copias por diseño dentro de una hoja (FR-006a), el cliente puede indicar cuántas copias completas e idénticas de esa misma hoja ya compuesta quiere imprimir (repetir el pliego entero tal cual quedó armado).
- **FR-012** El sistema muestra un resumen del pedido con, por cada pliego: acabado, los diseños que contiene con sus copias por hoja, copias completas del pliego solicitadas, precio de la hoja y total del pedido.
- **FR-013** El cliente puede editar o eliminar un pliego del pedido antes de pagar.
- **FR-044** En el resumen del pedido, el cliente puede escribir una nota o aclaración para cada pliego (por ejemplo, algo que quiera advertir sobre un diseño). La nota se guarda con el pliego, se enseña destacada en el panel de administración —es una instrucción para el taller, no un adorno— y el archivo de producción avisa de que ese pliego lleva nota.
- **FR-014** El cliente puede comprar como invitado, sin necesidad de crear una cuenta. El pedido en construcción persiste en la sesión del navegador mientras no lo confirme. Si el cliente crea una cuenta (opcional), puede además consultar el historial de sus pedidos anteriores.

**Precio**
- **FR-015** El precio por copia depende del acabado elegido y de cuántos stickers lleva la hoja: el administrador define tramos por cantidad (por ejemplo, de 1 a 20 un precio, de 21 a 50 otro más bajo). El precio de un pliego es (precio por copia del tramo que le corresponde) × (stickers colocados en la hoja) × (copias completas del pliego, FR-011). El precio mostrado al cliente siempre se recalcula en el servidor a partir del catálogo vigente (nunca se confía en un precio enviado por el cliente).
- **FR-015a** Al pagar, el precio por copia aplicado queda guardado con el pliego. Cambiar después los tramos en el panel de administración no altera lo que ya se cobró.
- **FR-016** No hay descuentos por volumen ni cupones en esta versión; queda fuera de alcance (ver §6).

**Envío**
- **FR-017** El cliente ingresa una dirección de envío con validación de los campos obligatorios antes de continuar.
- **FR-018** El sistema calcula el costo de envío en dos tramos según el número de **hojas físicas** del pedido (un pliego pedido tres veces son tres hojas, porque es lo que va dentro del paquete): tarifa plana mientras quepan en sobre rígido, y un suplemento por cada hoja de más a partir de ahí, que es cuando hay que pasar a caja. El importe base, el suplemento y el punto de corte son configurables desde el panel de administración (no fijos en el código).
- **FR-018a** Además de la entrega a domicilio, el cliente puede elegir **recogerlo él** en un punto de la lista del taller (un locker tipo Citypaq o InPost, un punto de conveniencia, o el propio taller). Sale más barato porque el transportista hace una sola parada para muchos paquetes, y ese ahorro se le pasa al cliente: el precio de esa forma de envío se configura en el panel como cualquier otra. Al elegirla **no se le pide su dirección**, sino cuál de los puntos; la dirección que se guarda con el pedido es la del punto, copiada, para que la ficha siga diciendo adónde fue aunque ese punto se dé de baja. La lista de puntos la escribe el dueño en el panel, y mientras no haya ninguno encendido la opción no se le ofrece a nadie.
- **FR-016a** El cliente indica a dónde va el pedido: quién lo recibe, correo, teléfono y dirección postal en España. La provincia no se pregunta —se deduce del código postal—, y el sistema avisa cuando el destino está fuera de la península (Baleares, Canarias, Ceuta o Melilla), porque cambian el plazo y el papeleo.
- **FR-016c** Al escribir el código postal, el sistema propone la ciudad y deduce la provincia a partir del callejero del INE. Si ese código postal lo comparten varios municipios, se le pide al cliente que elija cuál, en vez de adivinar; si no está en la lista, puede escribirlo a mano. La provincia que se guarda es la del municipio elegido, no la de los dos primeros dígitos del código postal, porque hay códigos que cruzan la frontera provincial.
- **FR-016b** Las hojas se envían **planas, en sobre rígido**, nunca dobladas ni enrolladas: el vinilo enrollado conserva la curva y el laminado del holograma puede cuartearse al desenrollarlo. Se le dice al cliente en el paso de envío.
- **FR-019** El sistema muestra el plazo estimado de producción y envío antes de que el cliente pague. La producción tarda 1-2 días hábiles desde el pago hasta la salida a envío; el valor es configurable desde el panel de administración.

**Pago**
- **FR-020** El pago se procesa mediante un proveedor externo; el pedido se marca como pagado únicamente al recibir confirmación verificada de ese proveedor, nunca por el simple retorno del navegador.
- **FR-021** El sistema comunica al cliente el resultado del pago (aprobado o rechazado). La pantalla de vuelta espera a la confirmación del proveedor en vez de darla por hecha, y si tarda demasiado dice qué hacer, empezando por no volver a pagar.
- **FR-047** Antes de pagar, el cliente acepta expresamente dos cosas, y de cada una queda constancia con su hora: las condiciones de venta con la política de privacidad, y que **un pliego hecho a medida no tiene derecho de devolución**. El botón de pago dice el importe que se va a cobrar, no solo "continuar": en España un botón que compromete un pago tiene que decirlo sin ambigüedad.
- **FR-022** Un pago rechazado no descarta el pedido armado; el cliente puede reintentarlo.

**Confirmación y seguimiento**
- **FR-023** Todo pedido recibe un código único al crearse. Tras un pago aprobado, el cliente recibe por correo ese código, un resumen de lo comprado y el enlace para ver el estado de su pedido (ver FR-024).
- **FR-023a** El código de pedido es la referencia que usan tanto el cliente como el administrador para consultar, buscar o rastrear ese pedido en cualquier momento.
- **FR-024** El cliente puede consultar el estado de su pedido en tiempo real (pagado / en producción / enviado) en un portal, buscándolo por su código de pedido. Si compró como invitado, accede mediante ese código o el enlace único que recibió por correo (sin necesidad de cuenta); si tiene cuenta, lo ve además en su historial de pedidos.
- **FR-024a** El portal muestra el historial completo de estados del pedido (creado, pagado, en producción, enviado), cada uno con su fecha y hora, no solo el estado actual.

**Administración**
- **FR-025** Un administrador autenticado puede crear, editar y desactivar acabados, y configurar el precio por copia de cada uno (y cualquier otro costo del catálogo) sin tocar código.
- **FR-046** Un administrador puede mandar un pedido a la papelera: deja de aparecer en la cola de trabajo, en la lista y en el recuento, pero no se destruye y se puede recuperar entero desde la papelera. **Un pedido que llegó a pagarse no se puede borrar definitivamente**, solo dejarlo en la papelera: es un registro contable, y en España las facturas hay que conservarlas varios años. Los pedidos que nunca se pagaron —carritos abandonados— sí se pueden borrar del todo.
- **FR-026** Un administrador puede ver la lista de pedidos pagados, ordenados por fecha, buscar por código de pedido, y acceder al archivo de producción de cada pliego.
- **FR-027** El sistema genera el archivo de producción en PDF a 250 ppp, a tamaño real de la hoja física (SRA3), con las piezas en la posición exacta que calculó el empaquetado. **Un PDF por material**: si un pedido lleva dos acabados, salen dos archivos, cada uno solo con las hojas de ese material, para poder llevarlos a imprimir y clasificarlos por separado. Dentro de cada archivo, una página por hoja a imprimir: si un pliego se pide tres veces, salen sus tres hojas, numeradas. *(Enmienda 2026-09-18: antes era un único PDF por pedido; el dueño pidió separarlos por material porque así se imprimen y se clasifican.)*
- **FR-042** Cada página del PDF de producción lleva impresos, **en una sola línea y en un solo borde** —el de abajo—, nunca sobre el área de stickers, los datos que permiten identificarla y clasificarla con la hoja en la mano: el código del pedido, el acabado, el número de stickers, qué hoja es de cuántas, qué copia es de cuántas, el nombre y el correo del cliente y la fecha del pedido. El texto va al tamaño mínimo que se lee impreso (2 mm), porque el margen es sitio reservado, no sitio libre; lo que no aporta en un pedido concreto no se escribe. *(Enmienda 2026-09-18: la primera versión excluía los datos del cliente por consejo del equipo técnico —son hojas que acaban en la basura del taller—. El dueño pidió expresamente el nombre y luego confirmó también el correo: es lo que le permite emparejar la hoja con el cliente sin tocar el ordenador.)*
- **FR-048** El archivo de producción incluye, además de lo impreso, **el trazado por el que el plóter tiene que cortar**: un camino cerrado por sticker, en magenta puro y trazo fino, que el programa de corte reconoce por su color. El trazado **sigue la silueta del dibujo**, separado un milímetro para que la cuchilla no lo roce; esa separación va por dentro del tamaño pedido, igual que el borde blanco, así que un sticker de 40 mm sigue midiendo 40 mm cortado. Cuando el dibujo queda en varios trozos sueltos, o no se puede trazar, se corta el rectángulo de la pieza: vale más un sticker cuadrado que uno partido por la mitad.
- **FR-043** *(Apagado.)* Cada página puede llevar las marcas de registro que el plóter necesita para cortar por donde toca, dentro de la franja reservada (ver ADR-009). **Están desactivadas**: su tamaño y su posición nunca se comprobaron con una impresión real, así que eran cuatro cuadrados negros que el sensor quizá ni encuentre. Se vuelven a encender —con las medidas que pida la máquina, no adivinadas— en la primera prueba con el Graphtec CE8000. La franja de 15 mm sigue reservada para ellas.

**Contacto**
- **FR-028** El sitio muestra enlaces de contacto y redes sociales (visibles en cabecera o pie de página) para que el cliente pueda escribir fuera del flujo de compra.
- **FR-045** Desde el panel, el administrador puede abrir una conversación de WhatsApp con el cliente de un pedido en un toque, con el saludo y el código del pedido ya escritos, para preguntarle algo sin buscar su número a mano. *(Se desbloqueó al construir el paso de envío, que es donde se recoge el teléfono.)*

**Calidad de impresión y control del negocio**
- **FR-039** Si una imagen no alcanza la resolución necesaria para el tamaño físico al que se va a imprimir, el sistema avisa al cliente antes de que pague, indicando a qué medida se le quedaría corta. No lo impide: lo advierte, porque después de pagar ya es una reclamación.
- **FR-040** El administrador configura once partidas de coste, cada una independiente — un número suelto que él mismo estima y escribe, nada se deriva de otro dato. Ocho son iguales para todos los acabados (las pone el taller); tres cambian según el material (material, tinta y laminado). El panel enseña, al lado de cada partida, cuánto representa esa partida sobre una hoja llena. *(Enmienda 2026-09-22, dos veces el mismo día: primero se borró el desglose por pedirlo más simple —949 líneas de formulario con calculadoras de amortización y energía, y un simulador—, dejando solo dos precios por acabado. Después el dueño pidió que cada partida se pudiera volver a tocar sola, para poder subir el coste del material sin tener que adivinar cuánto mover el precio final. Se hizo así, pero sin traer de vuelta las calculadoras ni el simulador: cada partida sigue siendo un único número.*

  *Fijas por hoja — dan igual las piezas que lleve:*
  1. *Material (vinilo o papel adhesivo SRA3). Por acabado.*
  2. *Tinta o tóner de la pasada de impresión. Por acabado.*
  3. *Laminado, si ese acabado lo lleva. Por acabado.*
  4. *Cargar la máquina, vigilarla y empaquetar la hoja terminada (mano de obra fija).*
  5. *Bolsa o sobre para protegerla en el envío (embalaje).*
  6. *Energía de impresora y plóter — escrita cada 100 hojas: suelta sería una fracción de céntimo.*
  7. *Amortización: la máquina también se gasta hoja a hoja — también cada 100 hojas.*
  8. *Merma: hojas que se estropean por pruebas de color o fallos de registro.*
  9. *Gastos generales del taller (alquiler, seguros...).*

  *Por pieza — suben con cuántos stickers lleve la hoja, no con el área que ocupen. También van cada 100, por el mismo motivo que energía y amortización:*

  10. *Corte de cada pieza: el plóter recorre un contorno más por cada una.*
  11. *Retirar el sobrante alrededor de cada pieza a mano ("weeding").*

  *No entra aquí el coste del envío al cliente: eso lo fija el administrador aparte, en FR-018. Tampoco entra el precio de venta en sí — hoy sigue siendo un multiplicador sobre el coste más un mínimo por hoja, a la espera de la fórmula de fichas de 3×3 cm que sustituirá a ambos.)*
- **FR-041** El administrador ve los clientes agrupados por su correo, con su historial de pedidos y su gasto total, aunque hayan comprado como invitados.

## 5. Requisitos no funcionales

- **NFR-01 Rendimiento** — El quitado de fondo responde en menos de 8 segundos para el 95 % de los casos.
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
- Descuentos por volumen y cupones.

## 7. Supuestos

- **S-01** El pliego es una hoja SRA3 (320 × 450 mm), que es el formato que sale de la impresora. De ella se reservan 15 mm en cada borde para las marcas de registro del plóter y los rodillos de arrastre, así que el área donde se colocan los stickers es de 290 × 420 mm. El tamaño de hoja no lo elige el cliente.
- **S-02** El cliente es responsable de los derechos de la imagen que sube; se incluye un aviso legal, no una verificación automática de copyright.
- **S-03** La tienda opera desde España, en euros (EUR), con envíos nacionales en esta versión.
- **S-04** Los acabados de lanzamiento son: Brillante, Mate y Holograma, los tres con un precio inicial de 5,00 € por copia. Ese precio es solo un valor de partida: se configura por acabado desde el panel de administración (FR-025), no es un valor fijo en el código ni en esta spec.
- **S-05** El nombre de marca de la tienda aún no está decidido; se usa un nombre provisional (ver `identidad-visual.md`) fácil de reemplazar antes de lanzar — es solo texto y branding, no afecta la arquitectura.
- **S-06** Los datos legales de la empresa/autónomo (razón social, NIF/CIF, dirección fiscal) para el aviso legal y las condiciones de venta aún no están definidos. Se usa un placeholder marcado como pendiente; es obligatorio completarlo antes de operar realmente en España (normativa LSSI-CE de comercio electrónico), pero no bloquea el desarrollo.

## 8. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El servicio de quitado de fondo por IA falla o es costoso a escala | Alto — bloquea el flujo principal | Prever más de un proveedor con orden de respaldo, y un método local como último recurso |
| Fraude de pago o contracargos | Medio-alto | Todo el manejo de tarjeta delegado al proveedor de pago; estado de pedido solo cambia por webhook firmado |
| El corte a sangre (0 mm de margen) queda mal calibrado frente al recorte real de SRA3 a A3 | Alto — producto físico defectuoso | Validar con una hoja de prueba impresa y recortada antes de lanzar, aunque los valores de FR-006 ya estén definidos |
| Checkout largo genera abandono | Medio | Checkout como invitado si FR-014 lo permite, pasos mínimos, progreso visible |
| Acomodar varios diseños distintos en una misma hoja (FR-006) deja más espacio desperdiciado que repetir un solo diseño | Medio | Usar un algoritmo de empaquetado que soporte piezas de tamaños distintos (no solo repetición uniforme) desde el diseño inicial del módulo |
| Faltan los datos legales reales de la empresa (S-06) al momento de lanzar de verdad | Alto — no se puede operar legalmente en España sin ellos | Placeholder claramente marcado como pendiente; bloquea el lanzamiento a producción, no el desarrollo |
| Las marcas de registro del plóter obligan a reservar área y el pliego deja de aprovechar todo el A3 | Medio-alto — cambia cuántos stickers caben y cuánto factura cada hoja | Colocarlas en el sobrante del SRA3, fuera del área vendible; confirmarlo con una hoja real antes de producir (§9) |

## 9. Preguntas abiertas

Resuelto el reparto de la hoja: el pliego es SRA3 y se reservan 15 mm por
borde para las marcas de registro (S-01, FR-006).

- **[NECESITA ACLARACIÓN]** Confirmar esos 15 mm con una hoja real. El
  valor sale de que las marcas del CE8000 miden de 5 a 20 mm y de que los
  rodillos de arrastre deben quedar por fuera de ellas (`research.md`,
  ADR-009), pero dónde agarran los rodillos en esta máquina concreta solo
  se sabe cargando una hoja. Si hace falta menos, se gana área vendible;
  si hace falta más, entran menos stickers por hoja.

## 10. Trazabilidad

Cada FR se listará en `tasks.md` cuando se escriba, agrupado por la fase de
`plan.md` que lo implemente.

---

## Lista de comprobación antes de pasar a `plan.md`

- [x] Ninguna mención a tecnología concreta
- [x] Todos los criterios de aceptación son verificables por un humano
- [x] Requisitos numerados y sin duplicados
- [x] Alcance delimitado: hay una sección de "fuera de alcance" con contenido real
- [ ] Cero **[NECESITA ACLARACIÓN]** pendientes — queda una, la de las marcas de registro (§9). No bloquea el desarrollo del editor, pero sí la primera producción real.

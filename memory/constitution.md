# Constitución del proyecto — Tienda de stickers personalizados

> Documento raíz del flujo Spec-Driven Development (SDD). Toda spec, plan y
> tarea se valida contra estos principios. Si una decisión los contradice, se
> documenta como excepción explícita en `plan.md` (sección "Desviaciones de la
> constitución") con su justificación; nunca se ignora en silencio.

**Versión:** 1.1.1 · **Ratificada:** 2026-09-16 · **Última enmienda:** 2026-09-17 (aclaración al principio XII)

---

## I. La spec manda sobre el código

Ninguna funcionalidad se implementa sin un requisito funcional (FR-xxx) que la
justifique en `spec.md`. Si al programar aparece una necesidad no prevista, se
detiene la implementación, se enmienda la spec y luego se continúa. El código
es la consecuencia de la spec, no al revés.

**Verificable:** cada commit de funcionalidad referencia al menos un FR-xxx.

## II. Separación estricta QUÉ / CÓMO

`spec.md` describe comportamiento observable por el usuario y reglas de
negocio. No menciona frameworks, bases de datos, proveedores ni endpoints.
`plan.md` es el único sitio donde entra la tecnología.

**Verificable:** un `grep` de nombres de tecnologías concretas en `spec.md` sale vacío.

## III. Contrato antes que implementación

Todo límite entre módulos (HTTP, cola, servicio externo) se define primero en
`contracts/` y se acompaña de un test de contrato que falla antes de existir
la implementación. Orden: contrato → test rojo → implementación → test verde.

**Verificable:** el commit del test de contrato precede al de la implementación.

## IV. El dinero se calcula en el servidor, siempre

El cliente nunca envía precios, totales, descuentos ni importes de envío. El
servidor recalcula el importe completo desde el catálogo y la configuración
del pedido antes de crear cualquier intento de pago. Un precio que llega del
navegador se ignora, no se valida.

**Verificable:** ningún endpoint acepta un campo `price`, `total` o `amount` propuesto por el cliente.

## V. Datos de pago: nunca en nuestra infraestructura

Los datos de tarjeta viven exclusivamente en el proveedor de pago. No se
guardan, ni se registran en logs, ni transitan por nuestros servidores. El
estado de un pedido pagado solo cambia por webhook verificado con firma,
nunca por una redirección del navegador (esa redirección se puede falsificar).

**Verificable:** el handler de retorno del navegador no marca pedidos como pagados; solo lo hace el webhook.

## VI. Idempotencia en todo lo que cobra o produce

Webhooks de pago, creación de pedidos y jobs de procesamiento de imagen se
ejecutan bajo una clave de idempotencia. Un doble clic o un reintento de red
nunca cobra dos veces, ni duplica un pedido, ni genera dos archivos de
producción.

**Verificable:** ejecutar el mismo evento dos veces deja el sistema en idéntico estado.

## VII. El diseño del cliente es un activo, no un adjunto

El archivo que sube el usuario y su versión procesada (recorte de fondo,
composición del pliego) son inmutables y se conservan con el pedido durante
el periodo de retención definido. Nunca se sobrescribe un diseño ya asociado
a un pedido pagado: se crea una versión nueva.

**Verificable:** no existe ninguna operación de escritura sobre el archivo de un diseño con pedido pagado.

## VIII. Test primero en el núcleo transaccional

Precios, carrito, pedidos y pagos se desarrollan con test antes que código.
Fuera de ese núcleo (contenido de marketing, animaciones, páginas
informativas) se permite escribir el test después.

**Verificable:** cobertura del núcleo transaccional ≥ 80 %.

## IX. Toda entrada del usuario tiene límites explícitos, validados en el borde

Ningún archivo, texto o petición entra sin un límite escrito de tamaño,
formato, dimensiones y frecuencia. El límite se comprueba lo antes posible
—en el navegador, antes de gastar red— y se vuelve a comprobar en el
servidor, porque la primera capa es una cortesía para el usuario, no una
defensa. Todo procesamiento de imagen pesado corre a una resolución acotada
y con una cola de concurrencia fija, para que un pico de tráfico alargue la
espera en vez de tumbar el servicio.

**Verificable:** cada endpoint que acepta datos del usuario tiene un test que envía la entrada máxima permitida y otro que envía una por encima y espera su rechazo.

## X. Accesibilidad e identidad visual no son opcionales

Contraste AA mínimo, navegación completa por teclado, foco visible y
`prefers-reduced-motion` respetado. La identidad de marca se define una vez
en un documento de diseño y se aplica sin excepción; no se decide el color
de un botón caso por caso.

**Verificable:** auditoría automatizada de accesibilidad en CI sin errores críticos.

## XI. Observabilidad desde el día uno

Todo error de pago, de procesamiento de imagen o de creación de pedido se
registra con un identificador correlacionable (`orderId`, `jobId`) y sin
datos personales en claro. Si algo falla en producción, debe poder
reconstruirse la secuencia sin acceder a la base de datos.

**Verificable:** cada camino de fallo del checkout tiene su propio log estructurado.

## XII. Un control se diseña una vez y se repite igual en toda la tienda

La interfaz se construye con piezas compartidas, no con controles nuevos
cada vez. Quien aprende a usar algo en una pantalla ya sabe usarlo en el
resto.

- **Un único botón de herramienta** para todas: misma forma, mismo tamaño,
  icono arriba y palabra debajo. Lo que distingue unas herramientas de
  otras es **dónde están agrupadas**, no cómo se ven. Su estado activo se
  marca rellenando el botón, para saber de un vistazo qué está aplicado.
- **Nada de deslizadores.** Todo valor numérico se ajusta con flechas de
  más y menos, y el número del centro se puede escribir para los saltos
  largos. Un deslizador no se acierta con el pulgar, y aquí cada
  milímetro cambia el resultado impreso.
- **Un icono nunca va solo.** Siempre acompañado de su palabra: un icono
  sin etiqueta obliga al cliente a adivinar. Única excepción: los signos
  **−** y **+** de un control de pasos, que no son pictogramas que haya
  que interpretar — aun así llevan su etiqueta accesible.
- **Ningún control por debajo de 44 px** de zona táctil, con 8 px de
  separación entre ellos.
- **Nada de emojis como iconos:** se ven distintos en cada teléfono y no se
  pueden colorear.
- **Compacto y alineado:** los controles de un mismo bloque comparten
  alineación y anchura. Nada de huecos sueltos ni elementos flotando cada
  uno a su aire.

**Verificable:** un control nuevo que no reutilice los componentes compartidos —el botón de herramienta o el control de pasos— se rechaza en revisión; y una búsqueda de `input type="range"` en el proyecto debe salir vacía.

---

## Gobernanza

- La constitución prevalece sobre cualquier otra práctica del repositorio.
- Enmendarla exige: (1) documentar el cambio, (2) subir la versión semántica,
  (3) revisar las specs abiertas que dependan del principio modificado.
- Versionado: MAYOR = principio eliminado o redefinido · MENOR = principio
  nuevo · PARCHE = aclaración de redacción.
- En cada revisión de código se comprueba explícitamente el cumplimiento de
  los principios IV, V y VI antes de aprobar.

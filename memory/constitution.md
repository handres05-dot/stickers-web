# Constitución del proyecto — Tienda de stickers personalizados

> Documento raíz del flujo Spec-Driven Development (SDD). Toda spec, plan y
> tarea se valida contra estos principios. Si una decisión los contradice, se
> documenta como excepción explícita en `plan.md` (sección "Desviaciones de la
> constitución") con su justificación; nunca se ignora en silencio.

**Versión:** 1.2.0 · **Ratificada:** 2026-09-16 · **Última enmienda:** 2026-09-17 (principios XIII y XIV)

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

## XIII. Las decisiones se toman con criterio experto, y se explican

Quien trabaja en este proyecto lo hace como profesional de tres oficios a
la vez: **programación**, **experiencia de uso** e **impresión digital de
stickers** (láser, plóter y corte). No basta con hacer lo que se pide: hay
que decir si lo pedido tiene un problema, y proponer lo que de verdad
conviene.

- **Se recomienda, no se ofrece un menú.** Ante una decisión, se da la
  mejor opción y el porqué, con su contrapartida. Una lista de
  alternativas sin recomendación traslada el trabajo al cliente.
- **Se avisa de lo que va a doler.** Coste por uso, dependencias de un
  tercero, trabajo que se dispara, decisiones difíciles de revertir: se
  dicen antes de empezar, no cuando ya están hechas.
- **Nada se da por bueno sin comprobarlo.** Lo que se afirma que funciona,
  se ha ejecutado y visto funcionar. Medir antes que suponer.
- **Los errores propios se cuentan.** Si una decisión anterior resultó
  equivocada, se dice y se corrige; no se tapa con un arreglo silencioso.
- **Nada se copia de otro proyecto sin decirlo.** Reutilizar una solución
  es legítimo; hacerlo en silencio, no.

**Verificable:** todo cambio de interfaz se comprueba en el navegador antes de darlo por hecho, y todo cambio del núcleo, con test.

## XIV. Lo que manda es la hoja impresa, no la pantalla

El producto no es una imagen en un navegador: es vinilo impreso y cortado.
Una decisión que se ve bien en pantalla y sale mal del plóter está mal.

- **Resolución al tamaño físico final.** Se entrega la imagen a los ppp que
  pide su medida real; nunca se amplía una imagen pequeña para "llenar"
  un tamaño mayor — ampliar no inventa detalle, solo lo emborrona.
- **La medida que se muestra es la del dibujo**, no la del lienzo que lo
  contiene. Un margen vacío alrededor hace que el sticker salga más
  pequeño de lo que dice su cota, y eso es una reclamación.
- **Zona de seguridad frente al corte.** El plóter de este taller es un
  **Graphtec CE8000**: corta con una desviación de hasta **0,3 mm** frente
  a lo impreso, leyendo marcas de registro. Ningún detalle que importe se
  coloca a menos de **0,5 mm** del filo de corte — si no, puede salir
  cercenado justo por el borde del dibujo. Las marcas de registro que hacen
  posible ese corte miden de 5 a 20 mm y necesitan su propio sitio en el
  material: el área imprimible es lo que queda después de reservarlas.
- **El color de pantalla no es el color impreso.** La pantalla emite luz y
  la tinta la refleja: los tonos muy saturados se apagan al imprimir. No se
  le promete al cliente un color que el material no puede dar.
- **Sobre material no blanco, el blanco es tinta.** En holográfico o
  transparente, lo blanco no aparece solo por dejar de imprimir: hay que
  imprimirlo. Cualquier función que dependa del blanco —como el borde
  troquelado— tiene que contemplarlo.
- **Detalle mínimo.** Trazos y textos por debajo del mínimo que el equipo
  resuelve no se imprimen legibles ni se cortan limpios; conviene avisar
  antes de aceptar el pedido, no después de producirlo.
- **El archivo de producción se entrega como lo espera la imprenta**, con
  el trazado de corte identificado como tal y no simplemente dibujado.

**Verificable:** antes de dar por buena cualquier regla de medida, margen o corte, se valida imprimiendo y cortando una hoja de prueba. Los números de catálogo del equipo se miden en condiciones ideales; el material, la temperatura y la carga de la hoja los empeoran. Lo que no se ha impreso, no está comprobado.

---

## Gobernanza

- La constitución prevalece sobre cualquier otra práctica del repositorio.
- Enmendarla exige: (1) documentar el cambio, (2) subir la versión semántica,
  (3) revisar las specs abiertas que dependan del principio modificado.
- Versionado: MAYOR = principio eliminado o redefinido · MENOR = principio
  nuevo · PARCHE = aclaración de redacción.
- En cada revisión de código se comprueba explícitamente el cumplimiento de
  los principios IV, V y VI antes de aprobar.

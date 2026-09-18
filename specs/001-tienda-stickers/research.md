# Investigación y decisiones técnicas — 001 · Tienda de pliegos de stickers

**Spec:** `spec.md` · **Fecha:** 2026-09-16

> Cada ADR responde una decisión no trivial de `plan.md`. Formato: contexto,
> alternativas consideradas, decisión, consecuencias.

---

## ADR-001 · Servicio de imágenes (subida, almacenamiento, CDN y quitado de fondo)

**Contexto.** El sistema necesita subir la imagen del cliente, quitarle el
fondo, servirla en vistas previas y conservarla para producción. La
constitución (NFR-04 del spec) exige que el checkout no dependa de que un
único servicio de quitado de fondo esté disponible.

**Alternativas**
1. **Cloudinary** (todo en uno: subida, almacenamiento, CDN, transformación de imágenes, quitado de fondo por IA).
2. **remove.bg** (solo quitado de fondo) + almacenamiento propio (S3) + CDN propio (CloudFront/Cloudflare).
3. **Servicio propio autoalojado** (`rembg` en FastAPI) + S3 + CDN propio.

**Decisión.** Cloudinary, empezando en el plan Free (25 créditos/mes) y
subiendo a Plus (~$89-99/mes, 225 créditos) cuando haya volumen real de
pedidos.

**Por qué.** Un solo proveedor resuelve subida + almacenamiento + CDN +
quitado de fondo, evitando integrar y operar tres servicios distintos. Su
infraestructura ya tiene alta disponibilidad sin que nosotros gestionemos
servidores. El quitado de fondo cuesta 75 unidades de transformación por uso
(de las 1.000 que trae cada crédito) — para el volumen de lanzamiento
estimado, el plan Free o Plus cubre cómodamente.

**Consecuencias.** Dependencia de un proveedor externo para una función
central del negocio — mitigado por FR-003 (si falla, se degrada a la imagen
original sin bloquear la compra). El costo crece con el volumen de
transformaciones; se revisa el plan según uso real.

---

## ADR-002 · Framework de aplicación

**Contexto.** Se necesita un frontend interactivo (editor de dos paneles con
recálculo en vivo del empaquetado y el precio) y un backend seguro (precio,
pedido y pago siempre calculados en servidor — principio IV) en un proyecto
mantenible por un equipo pequeño.

**Alternativas**
1. **Next.js (React + TypeScript)**, full-stack, App Router.
2. SPA en React + API separada en Node/Express.
3. Remix.

**Decisión.** Next.js con TypeScript, App Router, Server Actions para toda
operación que deba ejecutarse en el servidor (precio, pedido, pago,
generación del PDF).

**Por qué.** Un solo repositorio y un solo despliegue cubren frontend y
backend; Server Actions hacen natural cumplir el principio IV (el cliente
nunca calcula ni envía precios) sin tener que mantener una API HTTP aparte
para cada operación interna. Ecosistema maduro de librerías para edición de
imagen en canvas y para integrar Cloudinary y Stripe.

---

## ADR-003 · Base de datos y ORM

**Contexto.** Pedidos, catálogo de acabados con su precio por copia,
historial de estados de cada pedido y diseños de clientes deben persistir de
forma transaccional y consultable.

**Alternativas**
1. **PostgreSQL** (alojado en Neon, serverless) **+ Prisma**.
2. SQLite.
3. MongoDB.

**Decisión.** PostgreSQL en Neon + Prisma ORM.

**Por qué.** Transacciones ACID reales para pedidos y pagos (principio VI,
idempotencia), tipos `Json` y `enum` nativos (SQLite no los soporta bien,
como ya documentaba el proyecto anterior), y Neon da un nivel gratuito
suficiente para lanzar sin operar un servidor de base de datos propio.

**Enmienda (2026-09-16), en desarrollo local: SQLite.** Para poder trabajar
sin depender de que haya una cuenta de Neon creada, el desarrollo local usa
SQLite (`file:./dev.db`). El esquema evita deliberadamente tipos `Json` y
`enum` nativos, así que pasar a PostgreSQL es cambiar el `provider` en
`prisma/schema.prisma` y la `DATABASE_URL`, sin tocar el modelo.

**Enmienda (2026-09-16), versión de Prisma: 6, no 7.** Prisma 7 reorganizó
su CLI alrededor de su plataforma alojada (comandos `contract`, `db sign`,
`deploy`) y eliminó `prisma generate`. Para un proyecto que debe ser
mantenible con la documentación y los ejemplos que hay hoy, se fija la
versión 6, que cubre todo lo que necesitamos.

---

## ADR-004 · Autenticación de cliente y administrador

**Contexto.** FR-014 exige compra como invitado con cuenta opcional;
FR-025/FR-026 exigen un panel de administración autenticado.

**Alternativas**
1. **Auth.js (NextAuth)** con inicio de sesión por enlace mágico (sin contraseña).
2. Supabase Auth.
3. Contraseñas propias.

**Decisión.** Auth.js, con enlace mágico por correo para clientes, y un rol
`admin` separado protegido por el mismo sistema.

**Por qué.** Sin gestión de contraseñas se reduce la superficie de riesgo
(nada que filtrar, nada que hashear mal). Encaja de forma natural con el
checkout como invitado: crear cuenta es simplemente "confirmar tu correo",
no un formulario de registro aparte.

**Consecuencias.** El login depende de que el correo transaccional (ADR-006)
funcione.

### Enmienda 2026-09-18 — El administrador entra con contrasena

El acceso del administrador se separa del de los clientes: entra con una
contrasena propia, no con enlace por correo.

**Por que.** El enlace magico ata el acceso al panel a tener cuenta en
Resend y a que el correo llegue. El administrador es una sola persona -el
dueno-, y bloquear su propio taller porque un correo se retrasa o cae en
spam es un riesgo peor que el que evitabamos. Los clientes siguen con
enlace magico cuando se implemente ADR-006: ahi si compensa, porque son
muchos y no queremos custodiar sus contrasenas.

**Como, para que siga sin haber nada que robar.** La contrasena **no se
guarda en ninguna parte**: en la configuracion del servidor va solo su
huella (scrypt con sal aleatoria, de la biblioteca estandar de Node, sin
dependencias nuevas). De la huella no se puede volver a la contrasena. La
sesion es una ficha firmada con HMAC y con caducidad, en una cookie
`httpOnly`, asi que tampoco hay sesiones que guardar ni que se puedan
inventar. Los intentos fallidos se frenan, para que nadie pueda ir
probando contrasenas a ciegas.

**Consecuencia.** La contrasena la elige el dueno y la pega el mismo en
`.env`; no pasa por el chat ni queda escrita en ningun archivo del
proyecto.

---

## ADR-005 · Procesamiento de pagos

**Contexto.** Principios IV y V de la constitución: el dinero se calcula en
servidor y los datos de tarjeta nunca tocan nuestra infraestructura.

**Alternativas**
1. **Stripe** (Checkout + webhooks firmados).
2. Redsys (pasarela bancaria española tradicional).
3. PayPal.

**Decisión.** Stripe.

**Por qué.** Cumple PCI por diseño, el flujo de webhook firmado que exige el
principio V está documentado y es el patrón estándar de la plataforma,
soporta tarjetas y métodos de pago europeos, y su DX reduce el riesgo de
implementar mal el idempotency (principio VI) — Stripe ya expone claves de
idempotencia nativas en su API.

---

## ADR-006 · Correo transaccional

**Contexto.** FR-023 exige enviar el código de pedido y el enlace de
seguimiento por correo; ADR-004 depende de correo para el login.

**Decisión.** Resend.

**Por qué.** Integración simple con Next.js/TypeScript, buena
entregabilidad, nivel gratuito suficiente para el volumen de lanzamiento.

---

## ADR-007 · Empaquetado del pliego y generación del PDF de producción

**Contexto.** FR-006 (empaquetado automático de copias en la hoja, a sangre,
3 mm entre piezas) y FR-027 (archivo final en PDF a 250 ppp).

**Alternativas**
1. Algoritmo de empaquetado propio (tipo MaxRects) en TypeScript, función
   pura y testeada + composición de la imagen final vía Cloudinary +
   `pdf-lib` para envolver el resultado en un PDF a 250 ppp.
2. Todo el renderizado con `node-canvas` en el propio servidor, sin
   Cloudinary.
3. Puppeteer renderizando HTML/CSS a PDF.

**Decisión.** Opción 1.

**Por qué.** El algoritmo de empaquetado es la pieza de lógica de negocio
más crítica y más fácil de equivocar — como función pura, sin dependencias,
se puede escribir y testear con casos de propiedad (`fast-check`) desde el
día uno del proyecto, en paralelo a todo lo demás (igual que ya se hacía en
el proyecto anterior). Cloudinary compone la imagen final (ya estamos
pagando por el servicio); `pdf-lib` da control exacto sobre el tamaño físico
del documento (A3) y su resolución, sin depender de un motor de navegador
pesado como Puppeteer solo para generar un PDF.

---

## ADR-008 · Hosting

**Decisión.** Vercel, para la app Next.js.

**Por qué.** Integración nativa con Next.js (Server Actions, App Router,
funciones edge), buena latencia desde España/UE, y un nivel gratuito
adecuado para lanzar antes de tener tráfico real.

---

## ADR-009 · El equipo de corte: Graphtec CE8000

**Contexto.** El corte de los stickers se hace en un plóter **Graphtec
CE8000**. Sus límites físicos mandan sobre cualquier decisión de medidas,
márgenes o separaciones del pliego (constitución, principio XIV).

**Datos del fabricante** (ver fuentes al final):

| Dato | Valor | Qué implica aquí |
|---|---|---|
| Precisión de corte con marcas de registro | **máx. 0,3 mm** | Es la desviación a prever entre lo impreso y el corte |
| Repetibilidad | **0,1 mm** (trazados de hasta 2 m) | El error no se acumula pieza a pieza |
| Sistema de registro | **ARMS** (sensor óptico, detección automática, alineación en 4 ejes) | Permite imprimir primero y cortar el contorno después |
| Tamaño de marca de registro | **5 a 20 mm** | Las marcas ocupan sitio real en la hoja |
| Grosor de línea de la marca | **0,3 a 1,0 mm** | |
| Colocación de las marcas | Apartadas del borde del material, y **los rodillos de arrastre por fuera de ellas** | Condiciona dónde puede empezar el área imprimible |

**Consecuencias para el pliego**

1. **Zona de seguridad de 0,5 mm.** Con 0,3 mm de desviación posible, ningún
   detalle que importe debe quedar a menos de ~0,5 mm del filo de corte. No
   es que el sticker salga mal: es que puede salir cercenado justo por el
   borde del dibujo.
2. **La separación de 3 mm entre piezas va sobrada**, y está bien que así
   sea: es diez veces la tolerancia del equipo.
3. **Las marcas de registro necesitan sitio.** Esto choca con FR-006, que
   hoy permite llegar a sangre hasta el borde del A3 — ver la pregunta
   abierta de `spec.md` §9.

**Lo que no está comprobado.** Estos números son de catálogo, medidos en
condiciones ideales. El material, la temperatura y cómo se cargue la hoja
empeoran el resultado real. Sigue en pie la regla del principio XIV:
ninguna medida está validada hasta imprimir y cortar una hoja de prueba.

**Fuentes:** especificaciones de la serie CE8000 de Graphtec y su manual de
usuario (capítulo 5, ARMS).

---

## Resumen de dependencias externas

| Servicio | Rol | Plan de inicio |
|---|---|---|
| Cloudinary | Imágenes: subida, quitado de fondo, CDN, composición | Free → Plus según volumen |
| Neon (PostgreSQL) | Base de datos | Free |
| Stripe | Pagos | Sin costo fijo, comisión por transacción |
| Resend | Correo transaccional | Free |
| Vercel | Hosting | Free (Hobby) → Pro si hace falta |

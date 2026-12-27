# Dónde vive la tienda

Apuntes para dentro de seis meses, cuando no te acuerdes de nada.

La tienda está publicada **para poder enseñarla**, no para vender. Desde el
19-09-2026 se entra sin contraseña, pero **no está abierta**: manda
`noindex` y un `robots.txt` que lo prohíbe todo, porque hasta que no haya
alta y datos fiscales en el aviso legal no puede figurar como tienda
(LSSI-CE).

## Las piezas

| Qué | Dónde | Detalle |
|---|---|---|
| La tienda | Google Cloud Run | proyecto `pliegostickers-tienda`, servicio `tienda`, región `europe-west3` (Fráncfort) |
| La base de datos | Neon | proyecto `tiendaweb6` (`muddy-unit-10139206`), rama `production`, región `eu-central-1` |
| Las imágenes | Cloudinary | igual que en desarrollo |
| El cobro | Stripe | **sandbox**, dinero de mentira (`acct_1U7cLvC1PdzVnSfq`) |

La tienda está en Fráncfort y no en Madrid a propósito: cada página hace
varias consultas seguidas a la base de datos, y tenerlas pegadas ahorra más
tiempo del que cuesta el salto extra hasta España.

## La dirección

```
https://tienda-358865130609.europe-west3.run.app
```

Se entra sin contraseña.

## Verse y estar abierta no son lo mismo

Que cualquiera pueda mirarla no significa que sea una tienda en marcha.
Mientras no exista la variable `TIENDA_ABIERTA`:

- cada respuesta lleva `X-Robots-Tag: noindex, nofollow`;
- `/robots.txt` dice `Disallow: /`.

El día que haya alta, datos fiscales y Stripe en modo real, se abre así:

```bash
gcloud run services update tienda --project=pliegostickers-tienda   --region=europe-west3 --update-env-vars=TIENDA_ABIERTA=si
```

Y se cierra otra vez quitando esa variable con `--remove-env-vars`.

> **`--update-env-vars`, no `--set-env-vars`.** El segundo no añade: deja
> **solo** lo que le escribas y borra el resto. Con `--set-env-vars` aquí se
> llevaría por delante `ADMIN_SIN_CLAVE` y el panel volvería a pedir la
> contraseña vieja sin que nadie hubiera tocado nada.

La contraseña de visita **ya no está puesta**, pero el andamiaje sigue en
`proxy.ts` y `lib/puerta.ts` por si hace falta volver a cerrarla:

```bash
gcloud run services update tienda --project=pliegostickers-tienda   --region=europe-west3 --update-secrets=TIENDA_CLAVE_VISITA=tienda-clave-visita:latest
```

El secreto `tienda-clave-visita` sigue guardado en la caja fuerte.

## El panel de administración

No hay que montarlo aparte: va dentro de la misma aplicación que la tienda,
así que sube con ella en cada despliegue.

```
https://tienda-358865130609.europe-west3.run.app/admin
```

**En la tienda publicada el panel pide siempre contraseña.** Hasta el
2026-11-29 entraba sin ella por `ADMIN_SIN_CLAVE=si` (decisión del
2026-09-19), y desde la nube de pruebas cualquiera que escribiera `/admin`
podía cambiar estados, ver clientes y pulsar «Devolver dinero». La revisión
de esa fecha lo cambió: en producción ni `ADMIN_SIN_CLAVE` ni
`TIENDA_ABIERTA` quitan la contraseña. En el ordenador de desarrollo todo
sigue como antes. Ver «El panel en producción» al final.

Todo esto vive en `panelSinClave()`, en `lib/admin/acceso.ts`, con sus
pruebas al lado. Cuando hay contraseña, el panel además limita los intentos:
a partir de cinco fallos seguidos, cada tanda dobla la espera.

## Volver a subir un cambio

No hay que hacer nada. **Desde el 07-12-2026, cada vez que algo entra en
`main` la tienda se publica sola.** Un activador de Cloud Build construye la
imagen con el `Dockerfile` de la raíz y saca una revisión nueva en Cloud Run.
Tarda unos minutos.

Dónde mirar mientras tanto:

- En GitHub, en el propio commit de `main`, aparece una marca de Google Cloud
  Build que se pone en verde si ha ido bien y en rojo si no.
- En la consola: **Cloud Build › Historial**, proyecto `pliegostickers-tienda`.

Los secretos y las variables del servicio no se tocan al publicar: la
revisión nueva hereda las que ya tenía la anterior.

El despliegue a mano sigue valiendo, por si alguna vez hace falta forzar uno:

```bash
gcloud run deploy tienda --source . --project pliegostickers-tienda --region europe-west3
```

### Las piezas del despliegue automático

Por si algún día hay que rehacerlo o quitarlo:

| Qué | Dónde |
|---|---|
| La app **Google Cloud Build** en GitHub, con acceso **solo** a `handres05-dot/stickers-web` | github.com/settings/installations |
| El repositorio conectado | Cloud Build › Repositorios › 1ª gen. |
| El activador `Build and deploy to Cloud Run service tienda on push to "^main$"` | Cloud Build › Activadores |

Para apagarlo sin borrar nada, basta con desactivar el activador en esa
última pantalla.

## Los secretos

Ninguno viaja dentro de la imagen. Viven en Secret Manager y Cloud Run se los
pasa al arrancar:

```
database-url · cloudinary-cloud-name · cloudinary-api-key ·
cloudinary-api-secret · admin-clave-huella · admin-sesion-secreto ·
stripe-clave-secreta · stripe-secreto-webhook · tienda-clave-visita
```

Para cambiar uno:

```bash
printf '%s' "el-valor-nuevo" | gcloud secrets versions add NOMBRE --data-file=- --project=pliegostickers-tienda
gcloud run services update tienda --project=pliegostickers-tienda --region=europe-west3
```

El segundo comando hace falta: los que ya están corriendo no se enteran solos.

> **Cuidado en Windows:** `gcloud secrets versions access` devuelve el valor
> con un retorno de carro pegado al final. Si lo pasas a otro comando, quítalo
> con `tr -d '\r\n'` o pasarás una contraseña con un carácter de más y no
> entenderás por qué falla.

## La base de datos

El esquema vive en `prisma/schema.prisma` con `provider = "sqlite"`, que es lo
que se usa en desarrollo. El `Dockerfile` lo cambia a `postgresql` al
construir, con un `grep` delante que hace fallar la construcción si esa línea
cambia de forma — así nunca se publica una imagen apuntando al SQLite local.

Para tocar las tablas de producción usa **ese mismo** `prisma/schema.prisma`,
con el `provider` cambiado a `postgresql` como hace el `Dockerfile`. Hubo un
`prisma/schema.produccion.prisma` aparte y se quedó atrás sin que nadie lo
notara: el 29-11-2026 iba a borrar seis columnas de costes del panel al
aplicarlo. Se ha quitado. Dos copias del esquema se desincronizan siempre, y
la que no se usa a diario es la que miente.

Antes de aplicar nada, mira qué cambiaría sin aplicarlo. Si sale un `DROP` de
algo que no esperabas, para: en producción hay datos que no están en ningún
otro sitio.

Para tocar las tablas de producción desde tu ordenador hace falta la conexión
**directa** (la de `-pooler` no sirve para crear tablas). Las dos cadenas están
en `.env.produccion`, que está ignorado por git.

El SQL que ya se aplicó en su día está guardado en
`prisma/sql/ya-aplicados/`, solo como historia: **no se vuelve a pegar**,
porque crea tablas y columnas que el esquema de hoy ya no tiene. Lo que hay
que ejecutar en una base nueva está en `prisma/sql/`, un archivo por cambio.

### La cadena de conexión del servicio (importante)

La tienda, en Cloud Run, tiene que usar la cadena **con `-pooler`** y con
estos parámetros al final:

```
?pgbouncer=true&connection_limit=5&pool_timeout=20
```

Sin ellos, Prisma abre su propio pool en **cada instancia** que levanta Cloud
Run (unas cuantas conexiones por instancia), y las conexiones de Neon se
agotan justo cuando llega gente, que es cuando hay más instancias. La cadena
directa, sin `-pooler`, se queda solo para `prisma db push` desde tu
ordenador.

### Índices (27-12-2026)

`prisma/sql/indices-2026-12-27.sql` crea los índices que faltaban en
`Pedido`, `Pliego` y `Envio`. No borra ni cambia nada, y si ya existen no
hace nada. Con pocos pedidos no se nota; con unos cientos, cada pestaña del
panel recorre la tabla entera.

### Pedidos por cantidad: una tabla nueva (17-12-2026)

El producto "stickers por cantidad" guarda sus ajustes en una tabla nueva,
`AjustesCantidad`. **El producto funciona sin ella**: la portada enseña las
dos tarjetas y `/cantidad` abre con los tamaños de serie (3, 5, 7 y 10 cm) y
sin ningún descuento por volumen. La tabla solo hace falta para afinar eso.

Para poder configurarlo hay que crearla en Neon, de una de estas dos formas:

- pegar `prisma/sql/ajustes-cantidad.sql` en la consola SQL de Neon, que no
  toca ninguna otra tabla; o
- `prisma db push` contra la conexión **directa**, como cualquier otro cambio
  de esquema (mirando antes qué cambiaría).

Después, en **Panel › Costes**, al final: elegir los tamaños y poner la
escalera de descuento. La tabla de comprobación enseña el precio y el precio
por unidad de cada cantidad antes de guardar.

## Lo que falta para vender de verdad

Nada de esto impide enseñarla. Todo esto impide cobrar.

0. **La clave de Resend**. Hoy no está puesta en Cloud Run, así que **ningún
   cliente recibe el correo de confirmación**. Desde el 27-12-2026 la tienda
   publicada falla en voz alta en vez de dar el correo por enviado, pero
   sigue sin salir: hay que crear la clave en Resend y añadirla como secreto
   `RESEND_API_KEY`, junto con `CORREO_REMITENTE`.
1. **Alta**: modelo 036 y autónomos.
2. **Datos fiscales** en `/legal/condiciones` y `/legal/privacidad`. Ahora
   llevan datos de relleno.
3. **Stripe en modo real**: pasar de `sk_test_` a `sk_live_`, que exige
   verificar la cuenta con esos datos fiscales. Ese cambio hace otra cosa, sin
   que haya que acordarse: desde ese momento el panel deja de enseñar los
   carritos que nadie pagó (ver «Los carritos sin pagar», más abajo).
4. **El IVA**, que hoy no existe en el código. Sin él no hay factura correcta,
   y el margen que enseña el panel está inflado un 21 %.
5. **La tabla de precios de verdad**. Hoy son 5,00 € por copia para todo, un
   número de relleno del `seed`.

## Los carritos sin pagar

El pedido se crea en cuanto el cliente guarda su primer pliego, así que los
carritos a medias existen en la base como pedidos en estado `borrador`. Solo
pasan a `pagado` cuando llega el aviso firmado de Stripe.

El panel los esconde o no según el prefijo de `stripe-clave-secreta`
(`ocultarSinPagar`, en `lib/admin/pedidos.ts`):

- Con `sk_test_` —hoy— sale todo, que es lo que hace falta para probar el
  circuito entero.
- Con `sk_live_` la lista de **Pedidos** y la pantalla de **Hoy** enseñan solo
  lo que se ha cobrado.

Esconder no es borrar: los carritos siguen enteros, en la pestaña «Sin
terminar», y buscar un código los encuentra igual. Para verlos en la lista
estando en modo real, `PANEL_VER_SIN_PAGAR=si`. Los que llevan 30 días sin
tocar los recoge la limpieza, que es otra cosa y está apagada por defecto.

## Pendientes de seguridad

- Rotar el **API Secret de Cloudinary**: se expuso en una conversación y sigue
  vivo.
- La contraseña del panel **no se usa**, porque el panel entra sin ella
  (`ADMIN_SIN_CLAVE`). La huella que hay guardada se vio una vez en una
  captura, así que el día que se vuelva a cerrar el panel hay que cambiarla
  con `npm run admin:clave` **antes**, no después: si no, se estaría
  cerrando con una contraseña que ya vio alguien. El secreto de sesión de
  producción sí se regeneró en su día.

## Limpieza diaria (opcional)

Borra los carritos sin pagar que nadie toca desde hace 30 días y las imágenes
de Cloudinary que no están en ningún pedido. Nunca toca un pedido cobrado. Se
puede hacer a mano desde **Papelera › Limpiar carritos abandonados**.

Para que se haga sola cada noche:

```
# 1. El secreto, en Secret Manager y en el servicio
openssl rand -hex 32 | gcloud secrets create limpieza-secreto --data-file=- --project=pliegostickers-tienda
gcloud run services update tienda --project=pliegostickers-tienda --region=europe-west3 --update-secrets=LIMPIEZA_SECRETO=limpieza-secreto:latest

# 2. La tarea, a las 4:00 de Madrid
gcloud scheduler jobs create http limpieza-diaria --project=pliegostickers-tienda --location=europe-west3 \
  --schedule="0 4 * * *" --time-zone="Europe/Madrid" --http-method=POST \
  --uri="https://tienda-358865130609.europe-west3.run.app/api/limpieza" \
  --headers="Authorization=Bearer $(gcloud secrets versions access latest --secret=limpieza-secreto --project=pliegostickers-tienda)"
```

## Encender el quitafondos del navegador

Sin esto, el fondo lo quita siempre Cloudinary (más lento, unos segundos
por imagen, y gasta cuota). Con esto, en ordenador lo quita el navegador.

1. Prepara el modelo con `scripts/modelo-fondo/preparar.py` (sale un
   `isnet-fp16.onnx` de unos 90 MB).
2. Súbelo a un sitio público con CORS abierto. Cloudinary no vale (el plan
   gratis no admite archivos de 90 MB). Con un bucket de Cloud Storage del
   mismo proyecto:

   ```bash
   gcloud storage buckets create gs://visual-modelo-fondo --project=pliegostickers-tienda --location=europe-west3
   gcloud storage cp isnet-fp16.onnx gs://visual-modelo-fondo/
   gcloud storage buckets add-iam-policy-binding gs://visual-modelo-fondo --member=allUsers --role=roles/storage.objectViewer
   echo '[{"origin":["*"],"method":["GET"],"maxAgeSeconds":86400}]' > cors.json
   gcloud storage buckets update gs://visual-modelo-fondo --cors-file=cors.json
   ```

3. Dile a la tienda dónde está, sin reconstruir:

   ```bash
   gcloud run services update tienda --project=pliegostickers-tienda --region=europe-west3 --update-env-vars=URL_MODELO_FONDO=https://storage.googleapis.com/visual-modelo-fondo/isnet-fp16.onnx
   ```

`NEXT_PUBLIC_URL_MODELO_FONDO` no sirve en Cloud Run: Next la copia dentro
del código al construir, y el Dockerfile no la recibe.

## El panel en producción

Desde la revisión del 29-11-2026, la tienda publicada pide siempre la
contraseña del panel: `ADMIN_SIN_CLAVE` y `TIENDA_ABIERTA` ya no la quitan
en producción. Antes de publicar este cambio, comprueba que tienes la
contraseña que corresponde a `admin-clave-huella`. Si no la recuerdas,
genera otra con `npm run admin:clave` y sube la huella nueva a ese secreto.
Después puedes borrar la variable sobrante:

```bash
gcloud run services update tienda --project=pliegostickers-tienda --region=europe-west3 --remove-env-vars=ADMIN_SIN_CLAVE
```

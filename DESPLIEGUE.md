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

**El panel entra sin contraseña, y seguirá así también cuando la tienda
abra.** Es una decisión tomada a propósito el 2026-09-19, no un descuido.
Está puesta en la variable `ADMIN_SIN_CLAVE=si` del servicio.

Lo que eso significa, dicho sin rodeos: el día que la tienda venda de
verdad, cualquiera que escriba `/admin` verá los pedidos, los correos y las
direcciones de los clientes, y podrá cambiar estados y mandar a la papelera.
Mientras la tienda esté cerrada no hay nada real detrás —solo los datos de
relleno del `seed`—, así que hoy no expone nada.

Para volver a cerrarlo, quitar la variable y redesplegar la configuración:

```bash
gcloud run services update tienda --project=pliegostickers-tienda   --region=europe-west3 --remove-env-vars=ADMIN_SIN_CLAVE
```

Sin esa variable queda la regla automática: el panel se abre solo mientras
la tienda esté cerrada, y vuelve a pedir contraseña en cuanto se ponga
`TIENDA_ABIERTA`. Ojo entonces con el orden: hay que tener la contraseña
puesta **antes**, porque con la tienda abierta y sin `ADMIN_CLAVE_HUELLA`
válida no entra nadie, ni tú.

Todo esto vive en `panelSinClave()`, en `lib/admin/acceso.ts`, con sus
pruebas al lado. Cuando hay contraseña, el panel además limita los intentos:
a partir de cinco fallos seguidos, cada tanda dobla la espera.

## Volver a subir un cambio

```bash
gcloud run deploy tienda --source . --project pliegostickers-tienda --region europe-west3
```

Tarda unos minutos: construye la imagen en los servidores de Google con el
`Dockerfile` de la raíz. No hace falta tener Docker instalado.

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

Para tocar las tablas de producción desde tu ordenador hace falta la conexión
**directa** (la de `-pooler` no sirve para crear tablas). Las dos cadenas están
en `.env.produccion`, que está ignorado por git.

## Lo que falta para vender de verdad

Nada de esto impide enseñarla. Todo esto impide cobrar.

1. **Alta**: modelo 036 y autónomos.
2. **Datos fiscales** en `/legal/condiciones` y `/legal/privacidad`. Ahora
   llevan datos de relleno.
3. **Stripe en modo real**: pasar de `sk_test_` a `sk_live_`, que exige
   verificar la cuenta con esos datos fiscales.
4. **El IVA**, que hoy no existe en el código. Sin él no hay factura correcta,
   y el margen que enseña el panel está inflado un 21 %.
5. **La tabla de precios de verdad**. Hoy son 5,00 € por copia para todo, un
   número de relleno del `seed`.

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

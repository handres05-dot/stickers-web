# Dónde vive la tienda

Apuntes para dentro de seis meses, cuando no te acuerdes de nada.

La tienda está publicada **para poder enseñarla**, no para vender. Está
cerrada con contraseña a propósito: hasta que no haya alta y datos fiscales
en el aviso legal, no puede estar abierta al público (LSSI-CE).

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

Pide usuario y contraseña. **El usuario da igual**, pon cualquier cosa. La
contraseña se lee así:

```bash
gcloud secrets versions access latest --secret=tienda-clave-visita --project=pliegostickers-tienda
```

Esa puerta es andamiaje: vive en `proxy.ts` y `lib/puerta.ts`. El día que la
tienda abra de verdad se borran esos dos archivos y la variable
`TIENDA_CLAVE_VISITA`, y no queda rastro.

No tapa `/api/pagos/aviso`, y eso es a propósito: ese lo llama Stripe, no una
persona, y ya viene firmado. Taparlo dejaría los pedidos pagados sin
confirmar.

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
- Cambiar la contraseña del panel con `npm run admin:clave`. El secreto de
  sesión de producción ya se regeneró, pero la huella de la contraseña se vio
  en una captura.

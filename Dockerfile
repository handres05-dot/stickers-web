# La tienda empaquetada para Cloud Run.
#
# Tres pasos a propósito: lo que se descarga y lo que se compila se queda por
# el camino, y la imagen que de verdad se publica lleva solo el servidor y
# los archivos que sirve. Menos peso es menos tiempo de arranque, y en Cloud
# Run el arranque lo paga esperando el primer cliente que entra.

# ── 1. Las dependencias ───────────────────────────────────────────────────
FROM node:24-slim AS dependencias
WORKDIR /app

# Prisma necesita openssl para hablar con Postgres; la imagen slim no lo trae.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci


# ── 2. La construcción ────────────────────────────────────────────────────
FROM node:24-slim AS constructor
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=dependencias /app/node_modules ./node_modules
COPY . .

# Las imágenes de los clientes viven en Cloudinary; en `public` solo están
# los pocos archivos fijos de la tienda (el vídeo de la portada). Si alguna
# vez no existiera la carpeta, el COPY del último paso fallaría.
RUN mkdir -p public

# Prisma no deja elegir el motor con una variable de entorno, así que la
# línea del esquema se cambia aquí, al construir.
#
# El `grep` de delante es a propósito: si algún día esa línea cambia de
# forma, la construcción falla en voz alta en vez de publicar una imagen que
# sigue apuntando al SQLite de desarrollo, que es un fallo que nadie ve
# hasta que la tienda ya está en internet perdiendo pedidos.
RUN grep -q 'provider = "sqlite"' prisma/schema.prisma \
 && sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma \
 && npx prisma generate

# Ninguna página que consulte la base de datos se genera al construir (todas
# son dinámicas), así que aquí no se conecta a nada. Esta dirección de
# mentira existe solo para que Prisma no se queje de que le falta la
# variable: si alguna vez alguien hornea una página que consulta, fallará
# aquí, que es donde queremos enterarnos.
ENV DATABASE_URL="postgresql://construccion:construccion@localhost:5432/construccion"
RUN npm run build


# ── 3. El servidor ────────────────────────────────────────────────────────
FROM node:24-slim AS servidor
WORKDIR /app
ENV NODE_ENV=production
# El contenedor va en hora de Madrid. El código que formatea fechas ya pide
# la zona explícitamente, pero esto hace que el registro del servidor y
# cualquier cuenta nueva que se escriba sin pensarlo cuadren con la hora a
# la que trabaja el taller, en vez de con UTC.
ENV TZ=Europe/Madrid

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system tienda \
 && useradd --system --gid tienda tienda

COPY --from=constructor /app/public ./public
COPY --from=constructor --chown=tienda:tienda /app/.next/standalone ./
COPY --from=constructor --chown=tienda:tienda /app/.next/static ./.next/static

# No corre como administrador: si alguien encuentra un agujero en la tienda,
# se encuentra dentro con los permisos de un usuario que no puede nada.
USER tienda

# Cloud Run dice en qué puerto quiere escuchar a través de PORT. Lo de
# 0.0.0.0 no es opcional: escuchando solo en localhost, el contenedor
# arranca bien y Cloud Run no consigue hablar con él nunca.
ENV PORT=8080
ENV HOSTNAME=0.0.0.0
EXPOSE 8080

CMD ["node", "server.js"]

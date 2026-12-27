# SQL que ya está aplicado

Estos archivos **ya se ejecutaron** en la base de datos de producción en su
día. Están aquí solo como historia.

**No los vuelvas a pegar en Neon.** Crean tablas y columnas que hoy ya no
existen en `prisma/schema.prisma` (la tabla `TramoPrecio`, varias columnas
viejas de `Acabado`), así que volver a correrlos deja la base diciendo una
cosa y el código otra.

Lo que hay que ejecutar en una base nueva está siempre en `prisma/sql/`, un
archivo por cambio y con la fecha en el nombre.

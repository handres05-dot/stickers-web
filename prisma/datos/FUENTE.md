# Códigos postales y municipios de España

`codigos-postales-ine.csv` — 13.987 filas, 10.797 códigos postales.

**Fuente: sitio web del INE, www.ine.es.** El archivo procede del conjunto
de datos abiertos [regi-es/ds-codigos-postales-ine-es][repo], generado del
Callejero del Censo Electoral y del Diccionario de Municipios del Instituto
Nacional de Estadística. El código de ese repositorio está bajo licencia
MIT; los datos son del INE y su uso exige citar la fuente, que es lo que
hace este archivo.

[repo]: https://github.com/regi-es/ds-codigos-postales-ine-es

## Columnas

`codigo_postal, municipio_id, municipio_nombre`

## Dos cosas que conviene saber antes de tocar esto

1. **Un código postal no es un municipio.** 1.971 códigos (el 18 %) se
   reparten entre varios: el 01211 cubre cinco pueblos distintos. Por eso
   la tienda ofrece a elegir cuando hay más de uno, en vez de adivinar.

2. **La provincia no siempre sale de los dos primeros dígitos del código.**
   Ese mismo 01211 empieza por 01 (Álava) pero incluye Condado de Treviño,
   que es de Burgos. La provincia de verdad está en los dos primeros
   dígitos del **municipio**, no del código postal.

## Cómo actualizarlo

El INE publica el callejero dos veces al año. Para refrescarlo, se
descarga el CSV del repositorio de arriba, se sustituye este archivo y se
ejecuta `npm run db:codigos-postales`.

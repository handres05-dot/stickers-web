"""Rehace el dibujo de la hoja de "stickers por cantidad".

El dibujo anterior era una marca abstracta (arco y punto en el degradado de
la marca) repetida en cuadrados de colores. Julio lo descartó el 27 dic 2026:
no se parecía a una hoja de stickers y chocaba con la otra tarjeta.

Ahora se recorta uno de los stickers de la lámina de Julio
(`public/imagenes/hoja-a-medida-color.webp`, el gato de arriba a la
izquierda) y se repite en rejilla. Las dos tarjetas de la portada quedan así
dibujadas con el mismo trazo, y la diferencia entre ellas se ve sin leer:
el mismo sticker muchas veces, o muchos stickers distintos.

Uso:  python3 disenos/hoja-cantidad-repetida.py
Sale: public/imagenes/hoja-cantidad-repetida.webp
"""

from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ORIGEN = "public/imagenes/hoja-a-medida-color.webp"
DESTINO = "public/imagenes/hoja-cantidad-repetida.webp"

# El gato, dentro de la lámina. Medido a ojo sobre el original de 760 × 1056.
RECORTE = (20, 35, 418, 400)

# La hoja, en proporción A4 de pie, y la rejilla que se dibuja dentro. Los
# márgenes de arriba y abajo son mayores que los de los lados, como en una
# hoja de verdad: ahí van las marcas de registro.
ANCHO, ALTO = 760, 1075
COLUMNAS, FILAS, HUECO, MARGEN = 4, 6, 26, 39


def recortar_pieza(lamina: Image.Image) -> Image.Image:
    """El sticker suelto, con su borde blanco y sin el papel de alrededor."""
    pieza = lamina.crop(RECORTE).convert("RGB")

    # El papel es blanco y el borde del sticker también: lo que los separa es
    # el hilo gris del troquel. Se rellena desde las cuatro esquinas con una
    # tolerancia que ese hilo detiene.
    marcada = pieza.copy()
    for esquina in [
        (0, 0),
        (marcada.width - 1, 0),
        (0, marcada.height - 1),
        (marcada.width - 1, marcada.height - 1),
    ]:
        ImageDraw.floodfill(marcada, esquina, (255, 0, 255), thresh=28)

    pintada = np.array(marcada)
    papel = (pintada[:, :, 0] > 240) & (pintada[:, :, 1] < 30) & (pintada[:, :, 2] > 240)
    con_alfa = np.dstack([np.array(pieza), np.where(papel, 0, 255).astype(np.uint8)])

    # En el recorte asoman las esquinas de los stickers vecinos: se queda la
    # mancha más grande, que es el gato.
    return Image.fromarray(solo_la_mancha_mayor(con_alfa), "RGBA")


def solo_la_mancha_mayor(con_alfa: np.ndarray) -> np.ndarray:
    opaco = con_alfa[:, :, 3] > 0
    alto, ancho = opaco.shape
    visto = np.zeros_like(opaco)
    mayor: list[tuple[int, int]] = []
    for y0 in range(alto):
        for x0 in range(ancho):
            if not opaco[y0, x0] or visto[y0, x0]:
                continue
            cola = deque([(y0, x0)])
            visto[y0, x0] = True
            mancha = []
            while cola:
                y, x = cola.popleft()
                mancha.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < alto and 0 <= nx < ancho and opaco[ny, nx] and not visto[ny, nx]:
                        visto[ny, nx] = True
                        cola.append((ny, nx))
            if len(mancha) > len(mayor):
                mayor = mancha
    queda = np.zeros_like(opaco)
    for y, x in mayor:
        queda[y, x] = True
    con_alfa[:, :, 3] = np.where(queda, con_alfa[:, :, 3], 0)
    return con_alfa


def main() -> None:
    pieza = recortar_pieza(Image.open(ORIGEN))
    pieza = pieza.crop(pieza.getbbox())

    lado = (ANCHO - 2 * MARGEN - (COLUMNAS - 1) * HUECO) // COLUMNAS
    alto_pieza = round(lado * pieza.height / pieza.width)
    rejilla_ancho = COLUMNAS * lado + (COLUMNAS - 1) * HUECO
    rejilla_alto = FILAS * alto_pieza + (FILAS - 1) * HUECO
    x0 = (ANCHO - rejilla_ancho) // 2
    y0 = (ALTO - rejilla_alto) // 2

    hoja = Image.new("RGB", (ANCHO, ALTO), "white")
    pequena = pieza.resize((lado, alto_pieza), Image.LANCZOS)
    for fila in range(FILAS):
        for columna in range(COLUMNAS):
            hoja.paste(
                pequena,
                (x0 + columna * (lado + HUECO), y0 + fila * (alto_pieza + HUECO)),
                pequena,
            )
    hoja.save(DESTINO, "WEBP", quality=88, method=6)
    print(f"{DESTINO}: {COLUMNAS} × {FILAS} piezas de {lado} × {alto_pieza} px")


if __name__ == "__main__":
    main()

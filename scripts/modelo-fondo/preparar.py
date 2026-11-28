"""Prepara el modelo del quitafondos del navegador (SDD §4 y §7).

Parte de los pesos oficiales de ISNet general-use que publica rembg
(licencia Apache-2.0):
  https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx
  md5 fc16ebd8b0c10d971d3513d564d01e29

Hace dos cambios y comprueba que el recorte sale igual que el original:
  1. MaxPool con ceil_mode=1 -> 0. La tarjeta gráfica del navegador
     (WebGPU) no admite ceil_mode, y con entradas de 1024 px todas las
     medidas son pares, así que el resultado es idéntico.
  2. Pesos en media precisión (fp16): la mitad de tamaño (unos 90 MB) y es
     lo que mejor corre en WebGPU. La versión cuantizada a 8 bits es más
     pequeña pero en WebGPU va más lenta que sin tarjeta.

Uso:
  pip install onnx onnxruntime numpy
  python scripts/modelo-fondo/preparar.py isnet-general-use.onnx isnet-fp16.onnx

El archivo resultante se sube a un almacenamiento público con CORS
(no al repositorio) y su URL va en NEXT_PUBLIC_URL_MODELO_FONDO.
"""

import hashlib
import sys

import numpy as np
import onnx
import onnxruntime as ort
from onnxruntime.transformers.float16 import convert_float_to_float16

MD5_ORIGINAL = "fc16ebd8b0c10d971d3513d564d01e29"


def main(origen: str, destino: str) -> None:
    with open(origen, "rb") as f:
        md5 = hashlib.md5(f.read()).hexdigest()
    if md5 != MD5_ORIGINAL:
        sys.exit(f"El modelo de partida no es el oficial (md5 {md5}).")

    modelo = onnx.load(origen)
    cambiados = 0
    for nodo in modelo.graph.node:
        if nodo.op_type == "MaxPool":
            for atributo in nodo.attribute:
                if atributo.name == "ceil_mode" and atributo.i == 1:
                    atributo.i = 0
                    cambiados += 1
    print(f"MaxPool cambiados: {cambiados}")

    onnx.save(convert_float_to_float16(modelo, keep_io_types=True), destino)

    x = np.random.default_rng(0).random((1, 3, 1024, 1024), dtype=np.float32) - 0.5
    a = ort.InferenceSession(origen, providers=["CPUExecutionProvider"])
    b = ort.InferenceSession(destino, providers=["CPUExecutionProvider"])
    ya = a.run(None, {a.get_inputs()[0].name: x})[0]
    yb = b.run(None, {b.get_inputs()[0].name: x})[0]
    diferencia = float(np.abs(ya - yb).max())
    print(f"Diferencia máxima con el original: {diferencia:.6f}")
    if diferencia > 0.01:
        sys.exit("El modelo convertido no recorta igual que el original.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])

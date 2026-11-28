// Mensajes entre el editor y el Worker del quitafondos.

export type MensajeAlWorker =
  | { tipo: "precargar"; id: number; urlModelo: string; urlMotor: string }
  | {
      tipo: "recortar";
      id: number;
      imagen: Blob;
      ladoMax: number;
      urlModelo: string;
      urlMotor: string;
    };

export type RespuestaDelWorker =
  | { tipo: "listo"; id: number }
  | { tipo: "recorte"; id: number; png: Blob; ancho: number; alto: number; dibujo: number; ms: number }
  | { tipo: "error"; id: number; motivo: string };

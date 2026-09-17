/**
 * Error cuyo mensaje es apto para enseñárselo al cliente: le dice algo que
 * puede entender y corregir ("la imagen pesa demasiado").
 *
 * Todo lo demás —fallos de configuración, caídas de un proveedor, errores
 * de red— se registra en el servidor y al cliente se le da un mensaje
 * genérico. Un mensaje técnico en pantalla no le sirve de nada, y además
 * cuenta de nuestra infraestructura más de lo que debería.
 */
export class ErrorDeCliente extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeCliente";
  }
}

export function mensajeParaCliente(error: unknown, generico: string): string {
  return error instanceof ErrorDeCliente ? error.message : generico;
}

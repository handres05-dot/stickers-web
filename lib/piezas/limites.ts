// Límites de una pieza y de un pliego. Están aquí, en un solo sitio, porque
// los usan tres capas distintas: el editor para no dejar pasarse al
// cliente, el servidor para volver a comprobarlo (constitución IX) y la
// base de datos para no guardar un disparate.

/** FR-007: el lado más largo de la pieza va de 20 a 60 mm. */
export const LADO_MIN_MM = 20;
export const LADO_MAX_MM = 60;

/** FR-029: grosor del borde blanco. */
export const BORDE_MIN_MM = 0.5;
export const BORDE_MAX_MM = 3;

/**
 * Topes de cantidad. No son caprichos: una petición con cien mil copias
 * tarda una eternidad en acomodarse y deja el servidor ocupado, así que se
 * corta en la puerta.
 */
export const MAX_COPIAS_DISENO = 500;
export const MAX_DISENOS_PLIEGO = 30;
export const MAX_COPIAS_COMPLETAS = 99;

/**
 * Lo que cabe en una aclaración (FR-044). Es una nota, no una carta: da de
 * sobra para decir lo que haga falta de un pliego, y evita que alguien
 * pegue un libro entero en el campo.
 */
export const LARGO_MAXIMO_NOTA = 500;

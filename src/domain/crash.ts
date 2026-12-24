/**
 * Quita de un error lo que haya podido escribir el usuario. Drizzle añade al mensaje los valores de la
 * consulta (`params: Lectura,book…`), y el mensaje se repite al principio de la traza.
 */
export const withoutUserData = (text: string): string =>
  text.replace(/\nparams:[\s\S]*?(?=\n\s+at |\nCaused by|$)/g, '\nparams: [omitidos]');

/** Limpia el propio error, para que siga siendo el mismo objeto para quien lo reciba después. */
export function cleanError(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const message = withoutUserData(error.message);
  const stack = error.stack && withoutUserData(error.stack);
  try {
    error.message = message;
    if (stack) error.stack = stack;
  } catch {
    // Se comprueba a continuación.
  }
  if (error.message === message && error.stack === stack) return error;
  // No se ha dejado modificar: se envía una copia limpia.
  const copy = new Error(message);
  copy.name = error.name;
  copy.stack = stack;
  return copy;
}

/**
 * El backend devuelve los errores de validación juntos en `message`, separados por ". " (por
 * ejemplo `El nombre es obligatorio. El tamaño del equipo debe ser como máximo 1000`), sin indicar
 * el campo (docs/api/perfil.md). Para mostrarlos junto a cada campo se reconoce el campo por las
 * palabras del mensaje; lo que no se reconoce queda como error general del formulario.
 */
export interface ErroresRepartidos<C extends string> {
  porCampo: Partial<Record<C, string>>;
  generales: string[];
}

/** Separa el `message` en frases sin cortar dentro de comillas ni números decimales */
export function separarMensajes(message: string | null | undefined): string[] {
  if (!message) {
    return [];
  }
  return message
    .split(/\.\s+(?=[A-ZÁÉÍÓÚÑ¿¡'"])/)
    .map((parte) => parte.trim().replace(/\.$/, '').trim())
    .filter((parte) => parte.length > 0);
}

/**
 * `reglas` en orden de prioridad: la primera expresión que coincide decide el campo (poner primero
 * las más específicas, p. ej. "inicio de actividades" antes que "fecha").
 */
export function repartirErroresPorCampo<C extends string>(
  message: string | null | undefined,
  reglas: ReadonlyArray<readonly [C, RegExp]>
): ErroresRepartidos<C> {
  const resultado: ErroresRepartidos<C> = { porCampo: {}, generales: [] };
  for (const frase of separarMensajes(message)) {
    const regla = reglas.find(([, patron]) => patron.test(frase));
    if (!regla) {
      resultado.generales.push(frase);
      continue;
    }
    const campo = regla[0];
    const previo = resultado.porCampo[campo];
    resultado.porCampo[campo] = previo ? `${previo}. ${frase}` : frase;
  }
  return resultado;
}

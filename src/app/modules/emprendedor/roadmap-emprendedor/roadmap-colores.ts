/**
 * Colores de las fases del roadmap, tomados del primer roadmap (v1) y oscurecidos lo justo para que un
 * número blanco en negrita se lea sobre ellos (contraste ≥ 3:1). Se asignan por orden de fase, siempre
 * igual: la fase 3 es naranja en la tarjeta, en el camino y en el avance.
 */
export const COLORES_FASE = ['#6E8F1E', '#0B7A94', '#C9740A', '#C15836', '#4F7A43', '#276BC7'] as const;

export function colorFase(orden: number): string {
  const i = Math.max(0, (orden || 1) - 1) % COLORES_FASE.length;
  return COLORES_FASE[i];
}

/** El color con transparencia (alfa en hexadecimal, p. ej. "1A" ≈ 10 %) para fondos y bordes suaves */
export function tinteFase(orden: number, alfa: string): string {
  return colorFase(orden) + alfa;
}

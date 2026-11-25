/** JWT de prueba (firma falsa): el frontend solo lee el payload */
function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  bytes.forEach((b) => (binario += String.fromCharCode(b)));
  return btoa(binario).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function crearJwt(payload: Record<string, unknown>): string {
  return `${base64Url(JSON.stringify({ alg: 'HS256' }))}.${base64Url(JSON.stringify(payload))}.firma-de-prueba`;
}

/** JWT que vence dentro de `segundos` (negativo: ya vencido), medido con Date.now() */
export function jwtQueVenceEn(segundos: number, extra: Record<string, unknown> = {}): string {
  const ahora = Math.floor(Date.now() / 1000);
  return crearJwt({ sub: 'ana@uees.edu.ec', iat: ahora - 60, exp: ahora + segundos, ...extra });
}

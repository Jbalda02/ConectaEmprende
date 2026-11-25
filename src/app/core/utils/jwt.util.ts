/**
 * Lectura del JWT en el cliente (RF-39). Solo se decodifica el payload para conocer los tiempos de
 * la sesión: la firma la valida el backend y nada de lo que se lee aquí da permisos.
 */

/** Payload del JWT que emite el backend (`JwtTokenUtil`); `exp` e `iat` en segundos desde epoch */
export interface PayloadJwt {
  sub?: string;
  exp?: number;
  iat?: number;
  [clave: string]: unknown;
}

/** Decodifica base64url (sin relleno) a texto UTF-8 */
function decodificarBase64Url(parte: string): string {
  const base64 = parte.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(relleno);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Payload del token o null si no tiene forma de JWT */
export function leerPayloadJwt(token: string | null | undefined): PayloadJwt | null {
  if (!token) {
    return null;
  }
  const partes = token.split('.');
  if (partes.length !== 3 || !partes[1]) {
    return null;
  }
  try {
    const payload = JSON.parse(decodificarBase64Url(partes[1]));
    return payload && typeof payload === 'object' ? (payload as PayloadJwt) : null;
  } catch {
    return null;
  }
}

/** Momento de vencimiento del token en milisegundos desde epoch, o null si no se puede leer */
export function leerExpiracionJwt(token: string | null | undefined): number | null {
  const exp = leerPayloadJwt(token)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
}

/** True si el token falta, no se puede leer o ya venció en `ahora` (ms) */
export function jwtVencido(token: string | null | undefined, ahora: number = Date.now()): boolean {
  const expiracion = leerExpiracionJwt(token);
  return expiracion === null || expiracion <= ahora;
}

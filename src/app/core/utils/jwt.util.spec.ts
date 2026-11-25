import { jwtVencido, leerExpiracionJwt, leerPayloadJwt } from './jwt.util';
import { crearJwt } from '../../../testing/jwt-prueba';

describe('jwt.util', () => {
  it('lee exp en milisegundos', () => {
    expect(leerExpiracionJwt(crearJwt({ exp: 1_800_000_000 }))).toBe(1_800_000_000_000);
  });

  it('decodifica base64url con caracteres - y _ y texto UTF-8', () => {
    // '>>>' y '???' producen '+' y '/' en base64, que en base64url son '-' y '_'
    const token = crearJwt({ exp: 1, sub: 'ñandú>>>???' });
    expect(token.split('.')[1]).toMatch(/[-_]/);
    expect(leerPayloadJwt(token)?.sub).toBe('ñandú>>>???');
  });

  it('devuelve null con tokens mal formados o sin exp', () => {
    expect(leerExpiracionJwt(null)).toBeNull();
    expect(leerExpiracionJwt('no-es-un-jwt')).toBeNull();
    expect(leerExpiracionJwt('a.%%%.c')).toBeNull();
    expect(leerExpiracionJwt(crearJwt({ sub: 'x' }))).toBeNull();
    expect(leerExpiracionJwt(crearJwt({ exp: 'mañana' }))).toBeNull();
  });

  it('jwtVencido: vencido en exp, vigente antes; sin exp cuenta como vencido', () => {
    const token = crearJwt({ exp: 1000 });
    expect(jwtVencido(token, 999_999)).toBeFalse();
    expect(jwtVencido(token, 1_000_000)).toBeTrue();
    expect(jwtVencido(crearJwt({}), 0)).toBeTrue();
    expect(jwtVencido(null)).toBeTrue();
  });
});

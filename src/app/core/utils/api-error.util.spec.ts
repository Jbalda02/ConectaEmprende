import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import {
  leerErrorApi,
  mensajeErrorInesperado,
  MENSAJE_ERROR_SERVIDOR,
  MENSAJE_SERVICIO_NO_DISPONIBLE,
  MENSAJE_SIN_CONEXION
} from './api-error.util';

describe('leerErrorApi', () => {
  it('lee el cuerpo uniforme {status, codigo, message, timestamp}', () => {
    const error = leerErrorApi(
      new HttpErrorResponse({
        status: 401,
        error: {
          status: 401,
          codigo: 'CREDENCIALES_INVALIDAS',
          message: 'Correo o contraseña incorrectos',
          timestamp: '2026-11-24T15:02:11.482'
        }
      })
    );
    expect(error).toEqual({
      status: 401,
      codigo: 'CREDENCIALES_INVALIDAS',
      message: 'Correo o contraseña incorrectos',
      correlationId: null
    });
  });

  it('ignora el message de cuerpos sin codigo (formato antiguo o técnico)', () => {
    const error = leerErrorApi(
      new HttpErrorResponse({ status: 500, error: { message: 'INVALID_CREDENTIALS', details: 'x' } })
    );
    expect(error.codigo).toBeNull();
    expect(error.message).toBeNull();
  });

  it('acepta el cuerpo como texto JSON', () => {
    const error = leerErrorApi(
      new HttpErrorResponse({ status: 400, error: '{"codigo":"TOKEN_USADO","message":"Ya se usó"}' })
    );
    expect(error.codigo).toBe('TOKEN_USADO');
    expect(error.message).toBe('Ya se usó');
  });

  it('lee X-Correlation-Id solo si tiene el formato esperado', () => {
    const conId = leerErrorApi(
      new HttpErrorResponse({ status: 500, headers: new HttpHeaders({ 'X-Correlation-Id': 'abc-123_x.y' }) })
    );
    expect(conId.correlationId).toBe('abc-123_x.y');

    const invalido = leerErrorApi(
      new HttpErrorResponse({ status: 500, headers: new HttpHeaders({ 'X-Correlation-Id': '<script>' }) })
    );
    expect(invalido.correlationId).toBeNull();
  });

  it('devuelve status -1 si no es un error HTTP', () => {
    expect(leerErrorApi(new Error('x')).status).toBe(-1);
  });
});

describe('mensajeErrorInesperado', () => {
  const base = { codigo: null, message: null, correlationId: null };

  it('sin conexión, 503 y 500', () => {
    expect(mensajeErrorInesperado({ ...base, status: 0 })).toBe(MENSAJE_SIN_CONEXION);
    expect(mensajeErrorInesperado({ ...base, status: 503 })).toBe(MENSAJE_SERVICIO_NO_DISPONIBLE);
    expect(mensajeErrorInesperado({ ...base, status: 500 })).toBe(MENSAJE_ERROR_SERVIDOR);
  });

  it('agrega el código de referencia en los 500 si existe', () => {
    expect(mensajeErrorInesperado({ ...base, status: 500, correlationId: 'abc123' })).toBe(
      `${MENSAJE_ERROR_SERVIDOR} Código de referencia: abc123`
    );
  });
});

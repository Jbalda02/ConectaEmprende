import { HttpErrorResponse } from '@angular/common/http';
import { ErrorApi } from '../types/api-error.types';

/** Mismo formato que acepta el backend para la cabecera de correlación */
const CORRELATION_ID_VALIDO = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Normaliza un error de HttpClient. El `message` del cuerpo solo se toma cuando el cuerpo sigue el
 * formato estándar `{status, codigo, message, timestamp}` (docs/api/errores.md): los cuerpos
 * antiguos pueden traer textos técnicos (excepciones, rutas) que no deben mostrarse al usuario.
 */
export function leerErrorApi(error: unknown): ErrorApi {
    if (!(error instanceof HttpErrorResponse)) {
        return { status: -1, codigo: null, message: null, correlationId: null };
    }

    let cuerpo: unknown = error.error;
    if (typeof cuerpo === 'string') {
        try {
            cuerpo = JSON.parse(cuerpo);
        } catch {
            cuerpo = null;
        }
    }

    let codigo: string | null = null;
    let message: string | null = null;
    if (cuerpo && typeof cuerpo === 'object') {
        const datos = cuerpo as Record<string, unknown>;
        if (typeof datos['codigo'] === 'string' && datos['codigo'].trim()) {
            codigo = datos['codigo'].trim();
            if (typeof datos['message'] === 'string' && datos['message'].trim()) {
                message = datos['message'].trim();
            }
        }
    }

    const cabecera = error.headers?.get('X-Correlation-Id')?.trim() ?? '';
    const correlationId = CORRELATION_ID_VALIDO.test(cabecera) ? cabecera : null;

    return { status: error.status, codigo, message, correlationId };
}

/** Mensaje cuando no hubo respuesta del servidor (status 0) */
export const MENSAJE_SIN_CONEXION =
    'No se pudo conectar con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.';

/** Mensaje para 5xx y respuestas inesperadas: nunca se muestra el texto técnico del servidor */
export const MENSAJE_ERROR_SERVIDOR =
    'Ocurrió un problema en el servidor. Inténtalo de nuevo en unos minutos.';

/** 503 `SERVICIO_NO_DISPONIBLE`: un servicio externo no respondió a tiempo */
export const MENSAJE_SERVICIO_NO_DISPONIBLE =
    'El servicio no respondió a tiempo. Inténtalo de nuevo.';

/**
 * Mensaje para los errores que no son del usuario: sin conexión, 503 y 5xx. En los 5xx agrega el
 * código de referencia (`X-Correlation-Id`) si el navegador lo pudo leer, para reportarlo al equipo.
 */
export function mensajeErrorInesperado(error: ErrorApi): string {
    if (error.status === 0) {
        return MENSAJE_SIN_CONEXION;
    }
    if (error.status === 503 || error.codigo === 'SERVICIO_NO_DISPONIBLE') {
        return MENSAJE_SERVICIO_NO_DISPONIBLE;
    }
    return error.correlationId
        ? `${MENSAJE_ERROR_SERVIDOR} Código de referencia: ${error.correlationId}`
        : MENSAJE_ERROR_SERVIDOR;
}

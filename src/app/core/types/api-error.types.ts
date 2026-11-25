/**
 * Cuerpo estándar de error del backend: `{status, codigo, message, timestamp}`.
 * `codigo` es estable y sirve para decidir qué mostrar; `message` es un texto de negocio en español.
 */
export interface ApiErrorResponse {
    status: number;
    codigo: string;
    message: string;
    timestamp: string;
}

/** Lo que el frontend necesita de un error HTTP, ya normalizado */
export interface ErrorApi {
    /** Código HTTP; 0 si no hubo respuesta (sin conexión, CORS, servidor caído) */
    status: number;
    /** `codigo` del cuerpo, o null si el cuerpo no sigue el formato estándar */
    codigo: string | null;
    /** `message` del cuerpo, solo si el cuerpo sigue el formato estándar (trae `codigo`) */
    message: string | null;
    /**
     * Cabecera `X-Correlation-Id`, para que el usuario la reporte ante un error 500. Es null si no
     * vino o si el navegador no la deja leer (petición a otro origen sin `Access-Control-Expose-Headers`).
     */
    correlationId: string | null;
}

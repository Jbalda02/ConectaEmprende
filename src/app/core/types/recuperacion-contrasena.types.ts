// Contrato: docs/api/recuperacion-contrasena.md (RF-36, RNF-08)

/** Cuerpo de POST /v1/auth/recuperar-contrasena */
export interface SolicitudRecuperacionRequest {
    correo: string;
}

/** Cuerpo de POST /v1/auth/restablecer-contrasena */
export interface RestablecerContrasenaRequest {
    token: string;
    nuevaContrasena: string;
}

/** Respuesta 200 de ambos endpoints */
export interface MensajeResponse {
    message: string;
}

/** Valores de `codigo` en los errores 400 de recuperación de contraseña */
export type CodigoErrorRecuperacion =
    | 'TOKEN_INVALIDO'
    | 'TOKEN_VENCIDO'
    | 'TOKEN_USADO'
    | 'CONTRASENA_DEBIL'
    | 'DATOS_INVALIDOS';

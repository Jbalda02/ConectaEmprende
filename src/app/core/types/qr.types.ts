/** Contrato de QR (docs/api/qr.md): RF-06, RF-07, RF-09 */

/** `GET /v1/qr/emprendimiento/{id}` y `POST /v1/qr/emprendimiento/{id}/regenerar` */
export interface QrTokenResponse {
    token: string;
}

/** `GET /v1/qr/{token}` (público) */
export interface QrResolucionResponse {
    idEmprendimiento: number;
    /** Sprint 4 (T4.3): formulario que corresponde al emprendimiento */
    tipoFormulario?: 'EVALUACION_SERVICIO' | 'EVALUACION_PRODUCTO' | string | null;
    /** Sprint 4: nombre para el encabezado de la página del QR */
    nombreComercial?: string | null;
}

/** Contrato de QR (docs/api/qr.md): RF-06, RF-07, RF-09 */

/** `GET /v1/qr/emprendimiento/{id}` y `POST /v1/qr/emprendimiento/{id}/regenerar` */
export interface QrTokenResponse {
    token: string;
}

/** `GET /v1/qr/{token}` (público) */
export interface QrResolucionResponse {
    idEmprendimiento: number;
}

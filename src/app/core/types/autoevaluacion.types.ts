/** Contrato: docs/api/autoevaluacion.md (RF-08, RF-10, RF-11b) */

/** Canal por el que llegó la valoración (docs/api/qr.md, 4.1); null en las anteriores al Sprint 4 */
export type CanalOrigen = 'QR' | 'ENLACE' | null;

export type CodigoEtapa = 'CRITICA' | 'EN_DESARROLLO' | 'CONSOLIDADA';

export interface DimensionResultado {
    idPregunta: number;
    dimension: string;
    puntaje: number;
    maximo: number;
    porcentaje: number;
    esBrecha: boolean;
}

export interface EtapaResultado {
    codigo: CodigoEtapa | string;
    nombre: string;
    descripcion: string;
}

export interface ValoracionOrigenResultado {
    idValoracion: number;
    tipoFormulario: string;
    canalOrigen: CanalOrigen;
    fechaValoracion: string;
    promedio: number | null;
}

export interface RecomendacionResultado {
    idPregunta: number;
    pregunta: string;
    puntaje: number;
    maximo: number;
}

export interface RespuestaAutoevaluacionResultado {
    idPregunta: number;
    pregunta: string;
    opciones: { idOpcion: number; opcion: string }[];
}

/** `GET /v1/autoevaluacion/{idAutoevaluacion}/resultado` */
export interface ResultadoAutoevaluacion {
    idAutoevaluacion: number;
    idEmprendimiento: number;
    emprendimiento: string;
    fechaAutoevaluacion: string;
    umbral: number;
    valoracionOrigen: ValoracionOrigenResultado | null;
    etapa: EtapaResultado | null;
    dimensiones: DimensionResultado[];
    brechas: DimensionResultado[];
    recomendacion: RecomendacionResultado | null;
    respuestas: RespuestaAutoevaluacionResultado[];
}

/** `GET` y `PUT /v1/admin/parametros/umbral-autoevaluacion` */
export interface UmbralAutoevaluacion {
    umbral: number;
    minimo: number;
    maximo: number;
    paso: number;
    fechaActualizacion: string | null;
    idUsuarioActualizacion: number | null;
}

/** Dominio del umbral según el contrato (valores límite del Caso 1); el GET trae los vigentes */
export const UMBRAL_MINIMO = 1.0;
export const UMBRAL_MAXIMO = 5.0;
export const UMBRAL_PASO = 0.1;

/** Metadata de la notificación AUTOEVALUACION_REQUERIDA (docs/api/autoevaluacion.md, sección 1) */
export interface MetadataSolicitudAutoevaluacion {
    idValoracion?: number;
    promedio?: number;
    umbral?: number;
    canalOrigen?: CanalOrigen;
}

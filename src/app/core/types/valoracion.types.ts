export interface OpcionRespuestaRequestDTO {
    idEmprendimiento: number;
    idRespuesta: number | null;
    idRespuestaValoracion: number | null;
    idsPregunta: number;
    idsOpciones: number[] | null;
    valorescala: number | null;
    tipoFormulario: string; // 'AUTOEVALUACION' | 'EVALUACION_SERVICIO' | 'EVALUACION_PRODUCTO'
    /** Token del QR escaneado (docs/api/qr.md). Solo en la valoración por QR; si no, se omite */
    tokenQr?: string;
}

export interface ListadoAutoevaluacionDTO {
    idAutoevaluacion: number;
    idValoracionOrigen: number;
    esAutoevaluacion: boolean;
    fechaRespuesta: string;
    idFormulario: number;
    formulario: string;
    idEmprendimiento: number;
    emprendimiento: string;
    valoracionOrigen?: ValoracionResumenDTO;
}

export interface ValoracionResumenDTO {
    idValoracion: number;
    fechaValoracion: string;
    tipoFormulario: string;
    /** Promedio en estrellas (solo preguntas de escala de 5; docs/api/autoevaluacion.md, sección 4) */
    promedio: number;
    /** Sprint 4: `QR`, `ENLACE` o null (valoraciones anteriores) */
    canalOrigen?: 'QR' | 'ENLACE' | null;
}

export interface PageableResponse {
    length: number;
    size: number;
    page: number;
    lastPage: number;
}

export interface AutoevaluacionesPaginadasResponse {
    content: ListadoAutoevaluacionDTO[];
    pageable: PageableResponse;
}


export interface OpcionRespuestaDTO {
    id: number;
    idRespuesta: number;
    idPregunta: number;
    pregunta: string;
    valorescala: number;
    idEmprendimientos: number;
    opciones: OpcionResponseDTO[];
}

export interface OpcionResponseDTO {
    idOpcion: number;
    opcion: string;
}

export interface AutoevaluacionesPaginadasResponse {
    content: ListadoAutoevaluacionDTO[];
    pageable: PageableResponse;
}

export interface DetalleAutoevaluacionResponse {
    content: OpcionRespuestaDTO[];
    pageable: PageableResponse;
}
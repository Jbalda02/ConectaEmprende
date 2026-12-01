import { ResultadoAutoevaluacion, UmbralAutoevaluacion } from '../app/core/types/autoevaluacion.types';

/** Datos de prueba con la forma de docs/api/autoevaluacion.md (inventados) */
export function resultadoPrueba(extra: Partial<ResultadoAutoevaluacion> = {}): ResultadoAutoevaluacion {
  const dimensiones = [
    { idPregunta: 1, dimension: 'Tiempo de atención', puntaje: 1, maximo: 5, porcentaje: 20.0, esBrecha: true },
    { idPregunta: 2, dimension: 'Calidad del servicio con un nombre de dimensión bastante largo', puntaje: 3, maximo: 5, porcentaje: 60.0, esBrecha: false },
    { idPregunta: 3, dimension: 'Precio', puntaje: 1, maximo: 5, porcentaje: 20.0, esBrecha: true }
  ];
  return {
    idAutoevaluacion: 25,
    idEmprendimiento: 5,
    emprendimiento: 'Café de la Esquina',
    fechaAutoevaluacion: '2026-11-29T10:15:00',
    umbral: 2.0,
    valoracionOrigen: {
      idValoracion: 24, tipoFormulario: 'EVALUACION_SERVICIO', canalOrigen: 'QR',
      fechaValoracion: '2026-11-28T18:02:11', promedio: 1.67
    },
    etapa: {
      codigo: 'CRITICA', nombre: 'Crítica',
      descripcion: 'El promedio de la valoración está por debajo del umbral: hay que atender las brechas de inmediato.'
    },
    dimensiones,
    brechas: [dimensiones[0], dimensiones[2]],
    recomendacion: { idPregunta: 4, pregunta: '¿Qué tan probable es que recomienden este negocio a un familiar o amigo?', puntaje: 3, maximo: 10 },
    respuestas: [
      { idPregunta: 10, pregunta: '¿Qué crees que pudo haber causado esta experiencia negativa?', opciones: [{ idOpcion: 4, opcion: 'Atención al cliente' }] }
    ],
    ...extra
  };
}

export function umbralPrueba(extra: Partial<UmbralAutoevaluacion> = {}): UmbralAutoevaluacion {
  return { umbral: 2.0, minimo: 1.0, maximo: 5.0, paso: 0.1, fechaActualizacion: null, idUsuarioActualizacion: null, ...extra };
}

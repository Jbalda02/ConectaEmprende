import { environment } from '../environments/environment';
import { MisRoadmaps, RoadmapDetalle, TareaRoadmap } from '../app/core/types/roadmap.types';
import {
  ConversacionDetalle,
  ConversacionResumen,
  EnviarMensajeResponse,
  PreguntaSugerida,
  UsoAsistente
} from '../app/core/types/asistente.types';

/** Datos de prueba con la forma de docs/api/roadmap.md y docs/api/asistente.md. Nada sale a la red */
export const API_ROADMAP = `${environment.api_url}/v1/roadmap`;
export const API_ASISTENTE = `${environment.api_url}/v1/asistente`;

export const MENSAJE_CONTINGENCIA_ROADMAP =
  'El asistente de IA tardó demasiado en responder. Te mostramos un roadmap base armado con tus datos; puedes regenerarlo más tarde.';
export const MENSAJE_CONTINGENCIA_ASISTENTE =
  'El servicio de IA no está disponible en este momento. Te damos una respuesta básica con tus datos; intenta de nuevo en unos minutos.';

export function tareaPrueba(extra: Partial<TareaRoadmap> = {}): TareaRoadmap {
  return {
    id: 201, orden: 1, titulo: 'Definir el cliente ideal',
    descripcion: 'Describe en una frase a quién le vendes y qué problema le resuelves.',
    tipoVerificacion: 'MANUAL', hito: null, descripcionHito: null, estado: 'PENDIENTE',
    completadaPor: null, fechaCompletada: null, retroalimentacion: null, ...extra
  };
}

/**
 * Dos fases y cuatro tareas: un hito cumplido, una manual pendiente (la siguiente), una manual hecha con
 * retroalimentación y un hito pendiente. Avance 2 de 4 (50 %).
 */
export function roadmapPrueba(extra: Partial<RoadmapDetalle> = {}): RoadmapDetalle {
  return {
    id: 15, idEmprendimiento: 1, nombreEmprendimiento: 'Cafetería artesanal del puerto con un nombre largo',
    version: 2, vigente: true, fechaGeneracion: '2026-12-01T15:02:11.482Z', origen: 'IA', degradado: false,
    mensajeContingencia: null, proveedor: 'anthropic', modelo: 'modelo-prueba',
    avance: { totalTareas: 4, completadas: 2, porcentaje: 50.0 },
    faseActual: { orden: 1, nombre: 'Idea' },
    siguienteTarea: { id: 201, titulo: 'Definir el cliente ideal' },
    fases: [
      {
        id: 40, orden: 1, nombre: 'Idea', objetivo: 'Aclarar la propuesta de valor del emprendimiento',
        avance: { totalTareas: 2, completadas: 1, porcentaje: 50.0 },
        tareas: [
          tareaPrueba({
            id: 200, orden: 1, titulo: 'Completar el perfil de emprendedor', tipoVerificacion: 'HITO',
            hito: 'PERFIL_COMPLETO', descripcionHito: 'Los seis atributos del perfil de emprendedor están registrados',
            estado: 'COMPLETADA', completadaPor: 'SISTEMA', fechaCompletada: '2026-12-01T15:02:11.600Z'
          }),
          tareaPrueba({ id: 201, orden: 2 })
        ]
      },
      {
        id: 41, orden: 2, nombre: 'Validación', objetivo: 'Comprobar que hay demanda',
        avance: { totalTareas: 2, completadas: 1, porcentaje: 50.0 },
        tareas: [
          tareaPrueba({
            id: 202, orden: 1, titulo: 'Entrevistar a cinco clientes', estado: 'COMPLETADA',
            completadaPor: 'EMPRENDEDOR', fechaCompletada: '2026-12-01T16:10:00Z', retroalimentacion: 'UTIL'
          }),
          tareaPrueba({
            id: 203, orden: 2, titulo: 'Recibir 5 valoraciones', tipoVerificacion: 'HITO', hito: 'VALORACIONES_5',
            descripcionHito: 'El emprendimiento recibió al menos 5 valoraciones'
          })
        ]
      }
    ],
    ...extra
  };
}

/** Roadmap de la versión 1 del sistema: ideas sin seguimiento */
export function roadmapHeredadoPrueba(): RoadmapDetalle {
  return roadmapPrueba({
    id: null, version: 0, origen: 'HEREDADO', proveedor: null, modelo: null, fechaGeneracion: null,
    avance: { totalTareas: 2, completadas: 0, porcentaje: 0 },
    faseActual: { orden: 1, nombre: 'Idea' }, siguienteTarea: { id: null, titulo: 'Definir la propuesta de valor' },
    fases: [{
      id: null, orden: 1, nombre: 'Idea', objetivo: null, avance: { totalTareas: 2, completadas: 0, porcentaje: 0 },
      tareas: [
        tareaPrueba({ id: null, orden: 1, titulo: 'Definir la propuesta de valor', descripcion: null }),
        tareaPrueba({ id: null, orden: 2, titulo: 'Conversar con clientes', descripcion: null })
      ]
    }]
  });
}

export function misRoadmapsPrueba(): MisRoadmaps {
  return {
    avanceGlobal: { totalTareas: 4, completadas: 2, porcentaje: 50.0 },
    emprendimientos: [
      {
        idEmprendimiento: 1, nombreEmprendimiento: 'Cafetería artesanal del puerto con un nombre largo',
        estadoEmprendimiento: 'PUBLICADO',
        roadmap: {
          id: 15, version: 2, fechaGeneracion: '2026-12-01T15:02:11.482Z', origen: 'IA', degradado: true,
          avance: { totalTareas: 4, completadas: 2, porcentaje: 50.0 },
          faseActual: { orden: 1, nombre: 'Idea' },
          siguienteTarea: { id: 201, titulo: 'Activar el código QR de valoración del emprendimiento' }
        }
      },
      { idEmprendimiento: 6, nombreEmprendimiento: 'Huerto Urbano', estadoEmprendimiento: 'BORRADOR', roadmap: null }
    ]
  };
}

export function usoPrueba(extra: Partial<UsoAsistente> = {}): UsoAsistente {
  return { limite: 30, usados: 5, restantes: 25, ventanaHoras: 24, reiniciaEn: '2099-12-02T09:14:00Z', ...extra };
}

export const PREGUNTAS_PRUEBA: PreguntaSugerida[] = [
  { codigo: 'VISUALIZACIONES', texto: '¿Cómo van mis visualizaciones?' },
  { codigo: 'SIGUIENTE_PASO', texto: '¿Cuál es mi siguiente paso?' },
  { codigo: 'AUTOEVALUACION', texto: '¿Qué debería mejorar según mi última autoevaluación?' }
];

export function conversacionesPrueba(): ConversacionResumen[] {
  return [{
    id: 5, titulo: '¿Cómo van mis visualizaciones de esta semana en todos mis emprendimientos?', idEmprendimiento: 3,
    fechaCreacion: '2026-12-01T15:02:11.482Z', fechaActualizacion: '2026-12-01T15:05:40.010Z', totalMensajes: 2
  }];
}

export function conversacionPrueba(): ConversacionDetalle {
  return {
    id: 5, titulo: '¿Cómo van mis visualizaciones?', idEmprendimiento: 3,
    mensajes: [
      { id: 41, rol: 'USUARIO', contenido: '¿Cómo van mis visualizaciones?', fecha: '2026-12-01T15:02:11.482Z', origen: null, degradado: false },
      {
        id: 42, rol: 'ASISTENTE', fecha: '2026-12-01T15:02:14.120Z', origen: 'IA', degradado: false,
        contenido: 'Cafetería artesanal del puerto lleva 161 visualizaciones.\nUnaPalabraMuyLargaSinEspaciosQueNoDebeSalirseDelAnchoDeLaPantallaDelTelefono.'
      }
    ]
  };
}

export function respuestaEnvioPrueba(extra: Partial<EnviarMensajeResponse> = {}, mensaje = '¿Cómo van mis visualizaciones?'): EnviarMensajeResponse {
  return {
    idConversacion: 5,
    mensajeUsuario: { id: 41, rol: 'USUARIO', contenido: mensaje, fecha: '2026-12-01T15:02:11.482Z', origen: null, degradado: false },
    respuesta: { id: 42, rol: 'ASISTENTE', contenido: 'Llevas 161 visualizaciones.', fecha: '2026-12-01T15:02:14.120Z', origen: 'IA', degradado: false },
    mensajeContingencia: null,
    uso: usoPrueba({ usados: 6, restantes: 24 }),
    ...extra
  };
}

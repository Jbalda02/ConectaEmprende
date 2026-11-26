import { environment } from '../environments/environment';
import { Formulario } from '../app/core/types/formulario.types';

/** Datos de prueba con la forma del contrato de QR (docs/api/qr.md). Tokens inventados */
export const API_QR = `${environment.api_url}/v1/qr`;
export const TOKEN_QR = 'tok-prueba-123';
export const TOKEN_QR_NUEVO = 'tok-prueba-456';

/** `message` del 410 `QR_NO_DISPONIBLE` al resolver un token o al guardar con `tokenQr` (docs/api/qr.md) */
export const MENSAJE_410_ESCANEO = 'Este código QR ya no está disponible';
/** `message` del 410 `QR_NO_DISPONIBLE` al pedir el token de un emprendimiento no publicado */
export const MENSAJE_410_NO_PUBLICADO = 'El código QR solo está disponible para emprendimientos publicados';

/** Cuerpo de error uniforme (docs/api/errores.md) */
export function errorApi(status: number, codigo: string, message: string) {
  return { status, codigo, message, timestamp: '2026-11-25T10:00:00' };
}

export function emprendimientoPublicoPrueba(extra: Record<string, unknown> = {}) {
  return {
    id: 1, nombreComercial: 'Cafetería artesanal del puerto', anioCreacion: '2024', activoEmprendimiento: true,
    aceptaDatosPublicos: true, fechaCreacion: '2024-01-01', fechaActualizacion: '2024-01-01',
    estadoEmprendimiento: 'PUBLICADO', usuarioId: 7, nombreUsuario: 'Ana', ciudadId: 33, nombreCiudad: 'Guayaquil',
    tipoEmprendimientoId: 1, nombreTipoEmprendimiento: 'Servicio', categorias: [], descripciones: [],
    presenciasDigitales: [], multimedia: [], ...extra
  };
}

export function formularioServicioPrueba(): Formulario {
  return {
    idFormulario: 3,
    nombre: 'Evaluación del servicio',
    tipoFormulario: 'EVALUACION_SERVICIO',
    preguntas: [
      { idPregunta: 11, pregunta: '¿Cómo calificas la atención recibida?', tipo: 'ESCALA', numeroRespuestas: 5, obligatoria: true, orden: 1, opciones: null },
      { idPregunta: 12, pregunta: '¿Qué tan probable es que nos recomiendes?', tipo: 'ESCALA', numeroRespuestas: 10, obligatoria: true, orden: 2, opciones: null }
    ]
  };
}

/**
 * Espera a que se cumpla la condición (p. ej. que termine de generarse la imagen del QR, que usa una
 * carga diferida de la librería y no siempre la sigue `whenStable`). Falla a los `ms` milisegundos.
 */
export async function esperarHasta(condicion: () => boolean, ms = 3000): Promise<void> {
  const limite = Date.now() + ms;
  while (!condicion()) {
    if (Date.now() > limite) {
      throw new Error('La condición no se cumplió a tiempo');
    }
    await new Promise((resolver) => setTimeout(resolver, 10));
  }
}

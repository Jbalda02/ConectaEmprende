/** Asistente conversacional con IA (RF-18 a RF-22). Contrato: docs/api/asistente.md */

export type RolMensajeAsistente = 'USUARIO' | 'ASISTENTE';

export interface MensajeAsistente {
  id: number;
  rol: RolMensajeAsistente;
  /** Texto plano: se muestra con interpolación, nunca con innerHTML */
  contenido: string;
  fecha: string;
  /** `IA` o `PLANTILLA` en las respuestas; `null` en los mensajes del usuario */
  origen: 'IA' | 'PLANTILLA' | null;
  degradado: boolean;
}

/** `GET /v1/asistente/uso` y `uso` de la respuesta al enviar (RF-21) */
export interface UsoAsistente {
  /** `0` = sin límite (entonces `restantes` es `null`) */
  limite: number;
  usados: number;
  restantes: number | null;
  ventanaHoras: number;
  /** Cuándo se libera el próximo mensaje; `null` si no hay mensajes en la ventana */
  reiniciaEn: string | null;
}

export interface EnviarMensajeRequest {
  mensaje: string;
  idConversacion: number | null;
  idEmprendimiento: number | null;
}

/** Respuesta 201 de `POST /v1/asistente/mensajes` */
export interface EnviarMensajeResponse {
  idConversacion: number;
  mensajeUsuario: MensajeAsistente;
  respuesta: MensajeAsistente;
  mensajeContingencia: string | null;
  uso: UsoAsistente;
}

/** Elemento de `GET /v1/asistente/conversaciones` (RF-20) */
export interface ConversacionResumen {
  id: number;
  titulo: string;
  idEmprendimiento: number | null;
  fechaCreacion: string;
  fechaActualizacion: string;
  totalMensajes: number;
}

/** `GET /v1/asistente/conversaciones/{id}/mensajes` */
export interface ConversacionDetalle {
  id: number;
  titulo: string;
  idEmprendimiento: number | null;
  mensajes: MensajeAsistente[];
}

/** `GET /v1/asistente/preguntas-sugeridas` (RF-22) */
export interface PreguntaSugerida {
  codigo: string;
  texto: string;
}

/** Largo máximo de `mensaje` */
export const MAXIMO_MENSAJE_ASISTENTE = 1000;

export const CODIGO_LIMITE_ASISTENTE = 'LIMITE_ASISTENTE_ALCANZADO';

/**
 * Consentimiento informado para el tratamiento de datos mediante IA (RF-38, RNF-16).
 * Contrato: docs/api/consentimiento-ia.md
 */

export type AlcanceIa = 'ROADMAP' | 'ASISTENTE';

export type EstadoConsentimientoIa = 'SIN_REGISTRO' | 'ACEPTADO' | 'VERSION_ANTERIOR' | 'RECHAZADO' | 'REVOCADO';

/** `GET /v1/consentimiento-ia/documento` */
export interface DocumentoConsentimientoIa {
  version: string;
  titulo: string;
  /** Texto completo con saltos de línea `\n` */
  texto: string;
  alcance: AlcanceIa[];
  datosQueSeEnvian: string[];
  datosQueNuncaSeEnvian: string[];
  fechaPublicacion: string;
}

/** `GET /v1/consentimiento-ia/estado`, y respuesta de aceptar, rechazar y revocar */
export interface EstadoConsentimiento {
  vigente: boolean;
  estado: EstadoConsentimientoIa;
  requiereDecision: boolean;
  versionActual: string;
  versionRegistrada: string | null;
  alcance: AlcanceIa[];
  fechaDecision: string | null;
}

export interface DecisionConsentimientoRequest {
  version: string;
  aceptado: boolean;
}

/** Elemento de `GET /v1/consentimiento-ia/historial` */
export interface RegistroConsentimiento {
  id: number;
  version: string;
  alcance: AlcanceIa[];
  resultado: 'ACEPTADO' | 'RECHAZADO' | 'REVOCADO';
  fechaDecision: string;
}

export const NOMBRES_ALCANCE_IA: Record<AlcanceIa, string> = {
  ROADMAP: 'Generación de tu roadmap',
  ASISTENTE: 'Asistente conversacional'
};

/** Código del backend cuando una función de IA no tiene consentimiento vigente */
export const CODIGO_CONSENTIMIENTO_REQUERIDO = 'CONSENTIMIENTO_REQUERIDO';
export const CODIGO_VERSION_DESACTUALIZADA = 'CONSENTIMIENTO_VERSION_DESACTUALIZADA';

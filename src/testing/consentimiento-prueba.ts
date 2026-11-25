import { DocumentoConsentimientoIa, EstadoConsentimiento } from '../app/core/types/consentimiento-ia.types';

/** Datos de prueba con la forma de docs/api/consentimiento-ia.md */
export const DOCUMENTO_PRUEBA: DocumentoConsentimientoIa = {
  version: '1.0',
  titulo: 'Consentimiento para el tratamiento de datos mediante inteligencia artificial',
  texto: 'Conecta Emprende usa un proveedor externo.\nPuedes revocarlo.',
  alcance: ['ROADMAP', 'ASISTENTE'],
  datosQueSeEnvian: ['Descripción de tu emprendimiento'],
  datosQueNuncaSeEnvian: ['Contraseña', 'Fotografía'],
  fechaPublicacion: '2026-11-24'
};

export const ESTADO_ACEPTADO: EstadoConsentimiento = {
  vigente: true,
  estado: 'ACEPTADO',
  requiereDecision: false,
  versionActual: '1.0',
  versionRegistrada: '1.0',
  alcance: ['ROADMAP', 'ASISTENTE'],
  fechaDecision: '2026-11-24T15:02:11.482Z'
};

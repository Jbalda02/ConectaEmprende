import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import type { QRCodeToDataURLOptions } from 'qrcode';
import { environment } from '../../../environments/environment';
import { QrResolucionResponse, QrTokenResponse } from '../types/qr.types';
import { EnvironmentService } from './environment.service';
import { leerErrorApi, mensajeErrorInesperado, MENSAJE_SIN_CONEXION } from '../utils/api-error.util';
import { crearPdfQr, leerJsPdf, TamanoPaginaQr } from '../utils/qr-pdf.util';

/** Firma de `toDataURL` de la librería qrcode que usa este servicio */
export type QrToDataUrl = (texto: string, opciones: QRCodeToDataURLOptions) => Promise<string>;

/**
 * Toma `toDataURL` del módulo `qrcode` cargado con `import()`. qrcode es CommonJS: con webpack (Karma)
 * llega como export con nombre, pero en el build de producción (esbuild) el chunk solo exporta
 * `default` con el objeto `module.exports`. Se aceptan las dos formas.
 */
export function leerToDataUrl(modulo: unknown): QrToDataUrl {
  const m = modulo as { toDataURL?: unknown; default?: { toDataURL?: unknown } } | null | undefined;
  const funcion = m?.toDataURL ?? m?.default?.toDataURL;
  if (typeof funcion !== 'function') {
    throw new Error('La librería qrcode no expone toDataURL');
  }
  return funcion as QrToDataUrl;
}

/** Código de error del 410 del QR (docs/api/qr.md) */
export const CODIGO_QR_NO_DISPONIBLE = 'QR_NO_DISPONIBLE';

/**
 * 410 `QR_NO_DISPONIBLE` al escanear: el QR está suspendido o el emprendimiento no está publicado.
 * Se usa si el cuerpo no trae `message`; el contrato pide mostrar el `message` del backend.
 */
export const MENSAJE_QR_NO_DISPONIBLE =
  'Este código QR no está disponible en este momento.';

/**
 * 404 al escanear: el token no existe o fue regenerado (el QR impreso quedó viejo). docs/api/qr.md
 */
export const MENSAJE_QR_NO_EXISTE =
  'Este código QR ya no es válido. Es posible que el emprendimiento lo haya reemplazado por uno nuevo: pídele su código actual.';

/**
 * Código QR de valoración de un emprendimiento (RF-06, RF-07, RF-09; docs/api/qr.md).
 * El token y la regeneración son solo para el dueño o un administrador; resolver un token es público.
 */
@Injectable({ providedIn: 'root' })
export class EmprendimientoQrService {
  private readonly apiUrl = environment.api_url + environment.api_qr;

  constructor(
    private httpClient: HttpClient,
    private environmentService: EnvironmentService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  /** `GET /v1/qr/emprendimiento/{id}`: token vigente del QR (dueño o administrador, con sesión) */
  obtenerToken(emprendimientoId: number): Observable<QrTokenResponse> {
    return this.httpClient.get<QrTokenResponse>(`${this.apiUrl}/emprendimiento/${emprendimientoId}`);
  }

  /** `GET /v1/qr/{token}`: emprendimiento al que apunta un QR (público) */
  resolverToken(token: string): Observable<QrResolucionResponse> {
    return this.httpClient.get<QrResolucionResponse>(`${this.apiUrl}/${encodeURIComponent(token)}`);
  }

  /** `POST /v1/qr/emprendimiento/{id}/regenerar`: nuevo token; el anterior deja de funcionar */
  regenerar(emprendimientoId: number): Observable<QrTokenResponse> {
    return this.httpClient.post<QrTokenResponse>(`${this.apiUrl}/emprendimiento/${emprendimientoId}/regenerar`, {});
  }

  /**
   * URL pública que codifica el QR (`/valoracion/qr/{token}`), con el origen real del navegador.
   * En SSR devuelve '' (el host que ve el servidor puede ser interno y no debe quedar impreso).
   */
  obtenerEnlace(token: string): string {
    return this.environmentService.getUrlPublica(`valoracion/qr/${encodeURIComponent(token)}`);
  }

  /** Carga diferida de qrcode; separada para poder simular las dos formas del módulo en las pruebas */
  cargarQrcode(): Promise<unknown> {
    return import('qrcode');
  }

  /** Imagen PNG del QR como data URL. Solo en el navegador: en SSR la promesa se rechaza */
  async generarImagen(token: string, ancho: number): Promise<string> {
    const enlace = isPlatformBrowser(this.platformId) ? this.obtenerEnlace(token) : '';
    if (!enlace) {
      throw new Error('El código QR solo se genera en el navegador');
    }
    // Carga diferida: la librería no entra en el paquete inicial ni se ejecuta en el servidor
    const toDataURL = leerToDataUrl(await this.cargarQrcode());
    return toDataURL(enlace, { width: ancho, margin: 4, errorCorrectionLevel: 'M' });
  }

  /** Carga diferida de jsPDF (solo al descargar el PDF); separada para poder simularla en las pruebas */
  cargarJsPdf(): Promise<unknown> {
    return import('jspdf');
  }

  /**
   * PDF imprimible del QR (RF-09, T4.7): una página A4 o carta con el nombre, "Escanea para valorar",
   * el QR grande y la URL. Se genera en el navegador; en SSR la promesa se rechaza.
   */
  async generarPdf(token: string, nombre: string, tamano: TamanoPaginaQr = 'a4'): Promise<Blob> {
    const imagenPng = await this.generarImagen(token, 1024);
    const JsPdf = leerJsPdf(await this.cargarJsPdf());
    return crearPdfQr(JsPdf, { nombre, imagenPng, enlace: this.obtenerEnlace(token), tamano });
  }
}

/** Mensaje para el dueño o el administrador cuando falla ver, descargar o regenerar el QR */
export function mensajeErrorQrGestion(error: unknown): string {
  const api = leerErrorApi(error);
  switch (api.status) {
    case 0:
      return MENSAJE_SIN_CONEXION;
    case 401:
      return 'Tu sesión expiró. Inicia sesión nuevamente para ver el código QR.';
    case 403:
      return 'No tienes permiso para ver el código QR de este emprendimiento.';
    case 404:
      return 'No se encontró el emprendimiento.';
    case 410:
      // `message` del backend: "solo está disponible para emprendimientos publicados" o "no está activo"
      return api.codigo === CODIGO_QR_NO_DISPONIBLE && api.message
        ? api.message
        : 'El código QR no está disponible: el emprendimiento aún no está publicado o su QR no está activo.';
  }
  if (api.status >= 400 && api.status < 500 && api.message) {
    return api.message;
  }
  return mensajeErrorInesperado(api);
}

/** Mensaje para el visitante que escanea un QR y el token no se puede usar */
export function mensajeErrorQrVisitante(error: unknown): string {
  const api = leerErrorApi(error);
  if (api.status === 410) {
    return api.codigo === CODIGO_QR_NO_DISPONIBLE && api.message ? api.message : MENSAJE_QR_NO_DISPONIBLE;
  }
  if (api.status === 404 || api.status === 400) {
    return MENSAJE_QR_NO_EXISTE;
  }
  return mensajeErrorInesperado(api);
}

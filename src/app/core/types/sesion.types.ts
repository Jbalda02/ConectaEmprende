import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Estado de la sesión del navegador según el `exp` del JWT (RF-39) */
export type TipoEstadoSesion = 'sin-sesion' | 'activa' | 'por-vencer';

export interface EstadoSesion {
  tipo: TipoEstadoSesion;
  /** Vencimiento del token en ms desde epoch; null sin sesión */
  expiraEn: number | null;
  /** Minutos que faltan, redondeados hacia arriba (1 = menos de un minuto); null sin sesión */
  minutosRestantes: number | null;
}

export interface ConfigSesion {
  /** Minutos antes del vencimiento en que se muestra el aviso */
  avisoMinutos: number;
  /** Cada cuánto se revisa el token (ms). También se revisa al volver a la pestaña y entre pestañas */
  intervaloRevisionMs: number;
}

/** Configuración del aviso de sesión; por defecto sale de `environment.sesion_aviso_minutos` */
export const CONFIG_SESION = new InjectionToken<ConfigSesion>('CONFIG_SESION', {
  providedIn: 'root',
  factory: () => ({
    avisoMinutos: environment.sesion_aviso_minutos,
    intervaloRevisionMs: 5000
  })
});

/**
 * Renovación de la sesión para "Seguir conectado" (RF-39, docs/api/sesion.md). La implementación
 * real es RenovadorSesionHttp (`POST /v1/auth/renovar-sesion`), registrada en app.config.ts; por
 * defecto (pruebas, SSR) no hay renovador y el aviso solo informa.
 *
 * `renovar()` emite el JWT nuevo. Si falla, emite el HttpErrorResponse del backend: SesionService
 * distingue 403 SESION_NO_RENOVABLE (duración máxima alcanzada) y 401 (sesión cerrada).
 */
export interface RenovadorSesion {
  renovar(): Observable<string>;
}

export const RENOVADOR_SESION = new InjectionToken<RenovadorSesion | null>('RENOVADOR_SESION', {
  providedIn: 'root',
  factory: () => null
});

/** Resultado de "Seguir conectado" */
export type ResultadoRenovacion = 'renovada' | 'no-renovable' | 'sesion-cerrada' | 'error' | 'no-disponible';

/** Respuesta 200 de `POST /v1/auth/renovar-sesion` */
export interface RenovarSesionResponse {
  jwtToken: string;
  expiraEn: string;
  inicioSesion: string;
  renovableHasta: string;
}

/** Mensaje de 403 SESION_NO_RENOVABLE si el backend no envía `message` */
export const MENSAJE_SESION_NO_RENOVABLE =
  'Tu sesión alcanzó su duración máxima y no se puede extender. Guarda tu trabajo e inicia sesión nuevamente.';

/** Texto del aviso en el login al cerrar la sesión por vencimiento (mismo que SESION_EXPIRADA) */
export const MENSAJE_SESION_EXPIRADA = 'Tu sesión expiró. Inicia sesión nuevamente.';

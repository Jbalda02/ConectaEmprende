import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { provideClientHydration } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { consentimientoIaInterceptor } from './core/interceptors/consentimiento-ia.interceptor';
import { RENOVADOR_SESION } from './core/types/sesion.types';
import { RenovadorSesionHttp } from './core/services/renovador-sesion-http.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideClientHydration(),
    provideAnimationsAsync(),
    provideHttpClient(
      withFetch(),
      // authInterceptor agrega el token; consentimientoIaInterceptor pide el consentimiento ante un
      // 403 CONSENTIMIENTO_REQUERIDO y repite la petición (ya con el token) si el usuario acepta
      withInterceptors([authInterceptor, consentimientoIaInterceptor])
    ),
    // "Seguir conectado" (RF-39): POST /v1/auth/renovar-sesion
    { provide: RENOVADOR_SESION, useExisting: RenovadorSesionHttp }
  ]
};

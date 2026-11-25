import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { authInterceptor } from '../app/core/interceptors/auth.interceptor';

/**
 * Providers comunes para las pruebas de componentes: HttpClient de pruebas (ninguna petición sale
 * a la red), router sin rutas y animaciones desactivadas.
 */
export const PROVEEDORES_PRUEBA: Array<Provider | EnvironmentProviders> = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
  provideNoopAnimations()
];

/**
 * Igual que PROVEEDORES_PRUEBA, pero con el authInterceptor de app.config.ts: sirve para comprobar
 * que las peticiones de un componente usan el HttpClient raíz y llevan el token.
 */
export const PROVEEDORES_PRUEBA_CON_INTERCEPTOR: Array<Provider | EnvironmentProviders> = [
  provideHttpClient(withInterceptors([authInterceptor])),
  provideHttpClientTesting(),
  provideRouter([]),
  provideNoopAnimations()
];

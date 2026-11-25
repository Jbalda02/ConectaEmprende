import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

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

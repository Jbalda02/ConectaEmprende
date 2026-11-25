import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { DOCUMENT, Location, isPlatformBrowser } from '@angular/common';

/**
 * URL pública del frontend (RF-27). Sale del origen real con el que el navegador abrió la app,
 * así funciona igual en desarrollo, en el servidor UEES o detrás de un proxy, sin URLs fijas.
 */
@Injectable({
  providedIn: 'root'
})
export class EnvironmentService {

  constructor(
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: object,
    private location: Location
  ) {}

  /**
   * Origen del frontend sin barra final (p. ej. `https://conectaemprende.uees.edu.ec`).
   * En SSR devuelve una cadena vacía: el host que ve el servidor puede ser interno (proxy,
   * contenedor) y no debe terminar en enlaces ni en códigos QR.
   */
  getBaseUrl(): string {
    if (!isPlatformBrowser(this.platformId)) {
      return '';
    }
    const origen = this.document.location?.origin;
    if (!origen || origen === 'null') {
      return '';
    }
    return origen.replace(/\/+$/, '');
  }

  /**
   * URL absoluta de una ruta de la app (p. ej. `valoracion/12` o `/valoracion/12`), con el
   * `base href` aplicado y sin barras dobles. Devuelve '' en SSR o si no hay origen disponible.
   */
  getUrlPublica(ruta: string): string {
    const origen = this.getBaseUrl();
    if (!origen) {
      return '';
    }
    const rutaInterna = '/' + ruta.replace(/^\/+/, '');
    return origen + this.location.prepareExternalUrl(rutaInterna);
  }
}

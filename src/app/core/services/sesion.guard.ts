import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRouteSnapshot, CanActivate, Router } from '@angular/router';
import { AuthService } from '../../modules/auth/auth.service';
import { SesionService } from './sesion.service';

/** Aviso del login cuando se abre sin sesión una ruta que la necesita */
export const MENSAJE_INICIA_SESION = 'Inicia sesión para continuar.';

/**
 * Exige una sesión vigente, de cualquier rol; el backend decide los permisos (403). Sin token va al
 * login con el aviso de `data.avisoLogin` (o uno genérico); con el token vencido cierra la sesión y
 * va al login con el aviso de sesión expirada (RF-39). En SSR deja pasar: no hay localStorage y el
 * guard vuelve a correr en el navegador al arrancar la app.
 *
 * El login todavía no admite `returnUrl` (siempre lleva a /inicio o /admin), así que no se conserva.
 */
@Injectable({ providedIn: 'root' })
export class SesionGuard implements CanActivate {
  constructor(
    private router: Router,
    private authService: AuthService,
    private sesionService: SesionService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return true;
    }
    const token = this.authService.getToken();
    if (token && !this.authService.isTokenExpired()) {
      return true;
    }
    if (token) {
      this.authService.logout();
      this.sesionService.irAlLoginPorVencimiento();
      return false;
    }
    const aviso = route.data?.['avisoLogin'];
    this.router.navigate(['/login'], {
      state: { aviso: typeof aviso === 'string' && aviso ? aviso : MENSAJE_INICIA_SESION, tipoAviso: 'advertencia' }
    });
    return false;
  }
}

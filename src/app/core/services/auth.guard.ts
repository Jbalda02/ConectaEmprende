import { MatDialog } from '@angular/material/dialog';
import { MensajeConfirmacionComponent } from '../../modules/shared/components/mensaje-confirmacion/mensaje-confirmacion.component';
import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../modules/auth/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  /** Rutas públicas de recuperación de contraseña (RF-36) */
  private static readonly RUTAS_RECUPERACION = ['/recuperar-contrasena', '/restablecer-contrasena'];
  /**
   * Ruta del enlace del correo. Se deja pasar aunque haya una sesión abierta: redirigir a /inicio
   * perdería el enlace. La sesión local se cierra recién al restablecer con éxito, que es cuando el
   * backend invalida todos los JWT anteriores; si el usuario abandona la pantalla, la conserva.
   */
  private static readonly RUTA_RESTABLECER = '/restablecer-contrasena';

  constructor(
    private router: Router,
    private authService: AuthService,
    private dialog: MatDialog
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    

    // Obtener el perfil local del usuario y el token
    const perfil = this.authService.getPerfilLocal();
    const token = this.authService.getToken();
    // Ruta sin query string ni fragmento (/restablecer-contrasena llega con ?token=...)
    const ruta = state.url.split(/[?#]/)[0];
    const esRecuperacion = AuthGuard.RUTAS_RECUPERACION.includes(ruta);

    // Si hay token, verificar si está expirado
    if (token) {
      if (this.authService.isTokenExpired() && esRecuperacion) {
        // En recuperación de contraseña solo se limpia la sesión vencida: redirigir al login
        // haría perder el enlace del correo
        this.authService.logout();
        return true;
      }
      if (this.authService.isTokenExpired()) {
        // Token expirado: mostrar mensaje, cerrar sesión y redirigir a login
        this.authService.logout();
        this.dialog.open(MensajeConfirmacionComponent, {
          data: {
            title: 'Sesión expirada',
            subtitle: 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.',
            type: 'warning'
          }
        });
        this.router.navigate(['/login']);
        return false;
      }
    }

    // El enlace del correo se atiende siempre, con o sin sesión abierta
    if (ruta === AuthGuard.RUTA_RESTABLECER) {
      return true;
    }

    // Si el usuario está logueado (tiene token válido y perfil)
    if (token && perfil) {
      // Si intenta acceder a login, register o a pedir un enlace de recuperación, redirigir a inicio
      if (ruta === '/login' || ruta === '/register' || esRecuperacion) {
        console.warn('Ya estás logueado. Redirigiendo a inicio.');
        this.router.navigate(['/inicio']);
        return false;
      }
      // Si está logueado, permitir acceso a otras rutas públicas
      return true;
    }

    // Si no está logueado
    // Si intenta acceder a rutas protegidas, redirigir a login
    if (
      state.url.includes('/admin') ||
      state.url.includes('/emprendedor')
    ) {
      console.warn('Debes iniciar sesión para acceder a esta página.');
      this.router.navigate(['/login']);
      return false;
    }

    // Permitir acceso a rutas públicas (login, register, inicio, etc.)
    return true;
  }
}

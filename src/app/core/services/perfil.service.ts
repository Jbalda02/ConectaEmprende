import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../modules/auth/auth.service';
import { ActualizarPerfilRequest, FotoPerfil, PerfilUsuario } from '../types/perfil.types';
import { FotoPerfilService } from './foto-perfil.service';

/**
 * Perfil propio (RF-01, RF-02, RF-03). Las rutas `/perfil` toman al usuario del token.
 * Contrato: docs/api/perfil.md
 */
@Injectable({
  providedIn: 'root'
})
export class PerfilService {
  private readonly apiPerfil = `${environment.api_url}${environment.api_usuarios}/perfil`;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private fotoPerfil: FotoPerfilService
  ) {}

  /** Perfil completo; actualiza el perfil local (sin URLs de foto) y la miniatura de la barra */
  obtenerPerfil(): Observable<PerfilUsuario> {
    return this.http.get<PerfilUsuario>(this.apiPerfil).pipe(tap((perfil) => this.alRecibirPerfil(perfil)));
  }

  /**
   * Guarda todo el formulario (PUT completo). Si el correo cambió la respuesta trae `jwtToken`, que
   * reemplaza al token guardado antes de cualquier otra petición: el anterior deja de valer.
   */
  actualizarPerfil(cuerpo: ActualizarPerfilRequest): Observable<PerfilUsuario> {
    return this.http.put<PerfilUsuario>(this.apiPerfil, cuerpo).pipe(
      tap((perfil) => {
        if (perfil?.jwtToken) {
          this.authService.guardarToken(perfil.jwtToken);
        }
        this.alRecibirPerfil(perfil);
      })
    );
  }

  obtenerFoto(): Observable<FotoPerfil> {
    return this.http.get<FotoPerfil>(`${this.apiPerfil}/foto`).pipe(tap((foto) => this.fotoPerfil.establecer(foto)));
  }

  /** Carga o reemplaza la foto. Sin `Content-Type` fijo: el navegador agrega el boundary */
  subirFoto(archivo: File): Observable<FotoPerfil> {
    const datos = new FormData();
    datos.append('foto', archivo);
    return this.http
      .post<FotoPerfil>(`${this.apiPerfil}/foto`, datos)
      .pipe(tap((foto) => this.fotoPerfil.establecer(foto)));
  }

  /** 204 sin cuerpo, también si no había foto */
  eliminarFoto(): Observable<void> {
    return this.http.delete<void>(`${this.apiPerfil}/foto`).pipe(tap(() => this.fotoPerfil.limpiar()));
  }

  private alRecibirPerfil(perfil: PerfilUsuario | null): void {
    if (!perfil) {
      return;
    }
    this.authService.guardarPerfilLocal(perfil as unknown as Record<string, unknown>);
    this.fotoPerfil.establecer(perfil);
  }
}

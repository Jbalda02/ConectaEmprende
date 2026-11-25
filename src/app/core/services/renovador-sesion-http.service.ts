import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RenovadorSesion, RenovarSesionResponse } from '../types/sesion.types';

/**
 * `POST /v1/auth/renovar-sesion` (RF-39, docs/api/sesion.md): sin cuerpo, con el JWT vigente que
 * agrega authInterceptor. Devuelve un token nuevo con otras 5 horas, sin pasar la duración máxima
 * de la sesión desde el login.
 */
@Injectable({
  providedIn: 'root'
})
export class RenovadorSesionHttp implements RenovadorSesion {
  private readonly url = `${environment.api_url}${environment.api_auth}/renovar-sesion`;

  constructor(private http: HttpClient) {}

  renovar(): Observable<string> {
    return this.http.post<RenovarSesionResponse>(this.url, null).pipe(map((respuesta) => respuesta?.jwtToken ?? ''));
  }
}

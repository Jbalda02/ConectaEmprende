import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ResultadoAutoevaluacion, UmbralAutoevaluacion } from '../types/autoevaluacion.types';

/** Resultado de la autoevaluación (RF-08) y umbral de disparo (RF-11b). docs/api/autoevaluacion.md */
@Injectable({ providedIn: 'root' })
export class AutoevaluacionResultadoService {
  private readonly urlAutoevaluacion = environment.api_url + environment.api_autoevaluacion;
  private readonly urlUmbral = `${environment.api_url}${environment.api_admin_parametros}/umbral-autoevaluacion`;

  constructor(private http: HttpClient) {}

  /** Dueño del emprendimiento o ADMINISTRADOR */
  obtenerResultado(idAutoevaluacion: number): Observable<ResultadoAutoevaluacion> {
    return this.http.get<ResultadoAutoevaluacion>(`${this.urlAutoevaluacion}/${idAutoevaluacion}/resultado`);
  }

  /** Solo ADMINISTRADOR */
  obtenerUmbral(): Observable<UmbralAutoevaluacion> {
    return this.http.get<UmbralAutoevaluacion>(this.urlUmbral);
  }

  /** Solo ADMINISTRADOR. Se aplica a las valoraciones nuevas; no recalcula las anteriores */
  actualizarUmbral(umbral: number): Observable<UmbralAutoevaluacion> {
    return this.http.put<UmbralAutoevaluacion>(this.urlUmbral, { umbral });
  }
}

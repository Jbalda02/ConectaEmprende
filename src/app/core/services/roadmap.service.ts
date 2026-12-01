import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EstadoTarea,
  MisRoadmaps,
  RetroalimentacionTarea,
  RoadmapDetalle,
  TareaRoadmap
} from '../types/roadmap.types';

/**
 * Roadmap adaptativo (RF-12 a RF-17). Contrato: docs/api/roadmap.md.
 * Generar y regenerar usan la IA: ante un 403 CONSENTIMIENTO_REQUERIDO el consentimientoIaInterceptor
 * abre el diálogo y repite la petición si el emprendedor acepta.
 */
@Injectable({ providedIn: 'root' })
export class RoadmapService {
  private readonly url = environment.api_url + environment.api_roadmap;

  constructor(private http: HttpClient) {}

  /** Roadmap vigente; no usa la IA. 404 si el emprendimiento aún no tiene roadmap */
  obtener(idEmprendimiento: number): Observable<RoadmapDetalle> {
    return this.http.get<RoadmapDetalle>(`${this.url}/emprendimiento/${idEmprendimiento}`);
  }

  /** Primer roadmap (201). 409 CONFLICTO si ya tiene uno vigente */
  generar(idEmprendimiento: number): Observable<RoadmapDetalle> {
    return this.http.post<RoadmapDetalle>(`${this.url}/emprendimiento/${idEmprendimiento}/generar`, null);
  }

  /** Nueva versión (201); siempre a pedido del emprendedor (RF-14) */
  regenerar(idEmprendimiento: number): Observable<RoadmapDetalle> {
    return this.http.post<RoadmapDetalle>(`${this.url}/emprendimiento/${idEmprendimiento}/regenerar`, null);
  }

  /** Vista consolidada de los roadmaps del emprendedor (RF-16) */
  misRoadmaps(): Observable<MisRoadmaps> {
    return this.http.get<MisRoadmaps>(`${this.url}/mis-roadmaps`);
  }

  /** Solo tareas MANUAL; las HITO responden 409 TAREA_AUTOMATICA */
  cambiarEstadoTarea(idTarea: number, estado: EstadoTarea): Observable<TareaRoadmap> {
    return this.http.patch<TareaRoadmap>(`${this.url}/tareas/${idTarea}/estado`, { estado });
  }

  /** RF-17. `null` quita la marca */
  enviarRetroalimentacion(idTarea: number, valor: RetroalimentacionTarea | null): Observable<TareaRoadmap> {
    return this.http.put<TareaRoadmap>(`${this.url}/tareas/${idTarea}/retroalimentacion`, { valor });
  }
}

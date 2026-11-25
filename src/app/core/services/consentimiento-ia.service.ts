import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DecisionConsentimientoRequest,
  DocumentoConsentimientoIa,
  EstadoConsentimiento,
  RegistroConsentimiento
} from '../types/consentimiento-ia.types';

/**
 * Consentimiento para el tratamiento de datos mediante IA (RF-38). El estado, la decisión, la
 * revocación y el historial son del EMPRENDEDOR; el documento lo puede leer cualquier sesión.
 * Contrato: docs/api/consentimiento-ia.md
 */
@Injectable({
  providedIn: 'root'
})
export class ConsentimientoIaService {
  private readonly api = environment.api_url + environment.api_consentimiento_ia;

  constructor(private http: HttpClient) {}

  obtenerDocumento(): Observable<DocumentoConsentimientoIa> {
    return this.http.get<DocumentoConsentimientoIa>(`${this.api}/documento`);
  }

  obtenerEstado(): Observable<EstadoConsentimiento> {
    return this.http.get<EstadoConsentimiento>(`${this.api}/estado`);
  }

  /** 201 con el estado nuevo. `version` debe ser la del documento mostrado */
  decidir(version: string, aceptado: boolean): Observable<EstadoConsentimiento> {
    const cuerpo: DecisionConsentimientoRequest = { version, aceptado };
    return this.http.post<EstadoConsentimiento>(this.api, cuerpo);
  }

  /** 200 con el estado (REVOCADO, o el actual si no había un consentimiento aceptado) */
  revocar(): Observable<EstadoConsentimiento> {
    return this.http.delete<EstadoConsentimiento>(this.api);
  }

  obtenerHistorial(): Observable<RegistroConsentimiento[]> {
    return this.http.get<RegistroConsentimiento[]>(`${this.api}/historial`);
  }
}

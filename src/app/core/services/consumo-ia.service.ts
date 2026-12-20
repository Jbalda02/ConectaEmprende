import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReporteConsumoIa } from '../types/consumo-ia.types';

/** Consumo de IA y costo estimado, solo ADMINISTRADOR (RF-33). Contrato: docs/api/consumo-ia.md */
@Injectable({ providedIn: 'root' })
export class ConsumoIaService {
  private readonly url = environment.api_url + environment.api_admin_consumo_ia;

  constructor(private http: HttpClient) {}

  /** Fechas yyyy-MM-dd, ambas incluidas; sin fechas, los últimos 30 días */
  reporte(desde?: string | null, hasta?: string | null): Observable<ReporteConsumoIa> {
    let params = new HttpParams();
    if (desde) {
      params = params.set('desde', desde);
    }
    if (hasta) {
      params = params.set('hasta', hasta);
    }
    return this.http.get<ReporteConsumoIa>(this.url, { params });
  }
}

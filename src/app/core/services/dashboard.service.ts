import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError, map } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { 
  EmprendimientoMenosVisto, 
  EmprendimientoTop, 
  CategoriaConVistas, 
  RankingGlobalDTO,
  CategoriaMasVistaResponse
} from '../types/dashboard.types';

/**
 * Métricas del panel de administración. El token lo agrega authInterceptor: este servicio debe
 * usarse con el HttpClient raíz (no importar HttpClientModule en los componentes standalone).
 */
@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  private baseUrl = environment.api_url;

  constructor(private http: HttpClient) {}

  //helper para normalizar arrays
  private normalizarArray<T>(res: any): T[] {
    if (Array.isArray(res)) return res;
    if (res?.data && Array.isArray(res.data)) return res.data;
    if (res?.content && Array.isArray(res.content)) return res.content;
    return [];
  }

  //helper para normalizar objeto
  private normalizarObjeto<T>(res: any, fallback: T): T {
    return res ?? fallback;
  }

  // ============================
  // EMPRENDIMIENTOS MENOS VISTOS
  // ============================
  getEmprendimientosMenosVistos(): Observable<EmprendimientoMenosVisto[]> {
    const url = `${this.baseUrl}/v1/metricas-generales/emprendimientos/menos-vistos`;

    return this.http.get<any>(url).pipe(
      map(res => this.normalizarArray<EmprendimientoMenosVisto>(res)),
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // TOP EMPRENDIMIENTOS (MÁS VISTOS)
  // ============================
  getTopEmprendimientos(): Observable<EmprendimientoTop[]> {
    const url = `${this.baseUrl}/v1/metricas-generales/emprendimientos/mas-vistos`;

    return this.http.get<any>(url).pipe(
      map(res => this.normalizarArray<EmprendimientoTop>(res)),
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // MEJOR VALORADOS (DESC - de mayor a menor)
  // ============================
  getEmprendimientosMejorValorados(): Observable<RankingGlobalDTO[]> {
    const url = `${this.baseUrl}/v1/metricas-generales/valoracion/desc`;

    return this.http.get<any>(url).pipe(
      map(res => this.normalizarArray<RankingGlobalDTO>(res)),
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // PEOR VALORADOS (ASC - de menor a mayor)
  // ============================
  getEmprendimientosPeorValorados(): Observable<RankingGlobalDTO[]> {
    const url = `${this.baseUrl}/v1/metricas-generales/valoracion/asc`;

    return this.http.get<any>(url).pipe(
      map(res => this.normalizarArray<RankingGlobalDTO>(res)),
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // CATEGORÍA MÁS VISTA
  // ============================
  getCategoriasMasVistas(): Observable<CategoriaConVistas[]> {
    const url = `${this.baseUrl}/v1/metricas-generales/categoria/mayor-vista`;

    return this.http
      .get<CategoriaMasVistaResponse>(url)
      .pipe(
        map(res => res.categorias ?? []),
        catchError(err => throwError(() => err))
      );
  }

  // ============================
  // RANKING POR PREGUNTA AUTOEVALUACIÓN
  // ============================
  getRankingPorPregunta(
    idPregunta: number, 
    idTipoEmprendimiento?: number,
    page: number = 0, 
    size: number = 20
  ): Observable<any> {
    let url = `${this.baseUrl}/v1/metricas-generales/pregunta/${idPregunta}?page=${page}&size=${size}`;
    
    // Solo agregar el parámetro si es un número válido (no null, undefined, NaN o string)
    if (idTipoEmprendimiento !== undefined && 
        idTipoEmprendimiento !== null && 
        typeof idTipoEmprendimiento === 'number' &&
        !isNaN(idTipoEmprendimiento)) {
      url += `&idTipoEmprendimiento=${idTipoEmprendimiento}`;
    }


    return this.http.get<any>(url).pipe(
      catchError(err => {
        console.error('Error en getRankingPorPregunta:', err);
        return throwError(() => err);
      })
    );
  }

  // ============================
  // OBTENER FORMULARIO DE AUTOEVALUACIÓN
  // ============================
  obtenerFormularioAutoevaluacion(): Observable<any> {
    const url = `${this.baseUrl}/v1/formularios/tipo/AUTOEVALUACION`;
    
    return this.http.get<any>(url).pipe(
      catchError(err => throwError(() => err))
    );
  }

  obtenerFormularioServicio(): Observable<any> {
    const url = `${this.baseUrl}/v1/formularios/tipo/EVALUACION_SERVICIO`;
    
    return this.http.get<any>(url).pipe(
      catchError(err => throwError(() => err))
    );
  }

  obtenerFormularioProducto(): Observable<any> {
    const url = `${this.baseUrl}/v1/formularios/tipo/EVALUACION_PRODUCTO`;
    
    return this.http.get<any>(url).pipe(
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // TODOS LOS EMPRENDIMIENTOS
  // ============================
  getTodosEmprendimientos(): Observable<any[]> {
    const url = `${this.baseUrl}${environment.api_emprendimientos}`;

    return this.http.get<any>(url).pipe(
      map(res => this.normalizarArray<any>(res)),
      catchError(err => throwError(() => err))
    );
  }

  // ============================
  // INICIALES
  // ============================
  generarIniciales(nombre: string): string {
    if (!nombre) return '??';
    return nombre
      .split(' ')
      .map(w => w.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
}
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CatalogosPerfilEmprendedor,
  ElementoCatalogo,
  ElementoCatalogoRequest,
  TipoCatalogo
} from '../types/perfil.types';

/**
 * Catálogos del perfil de emprendedor: sector, etapa y objetivo (RF-02).
 * Leer: cualquier usuario con sesión. Crear, editar, borrar y listar inactivos: ADMINISTRADOR.
 * Contrato: docs/api/catalogos.md
 */
@Injectable({
  providedIn: 'root'
})
export class CatalogoService {
  private readonly api = environment.api_url + environment.api_catalogos;

  constructor(private http: HttpClient) {}

  /** Los tres catálogos, solo activos y ordenados (formulario de perfil) */
  obtenerCatalogosPerfil(): Observable<CatalogosPerfilEmprendedor> {
    return this.http.get<CatalogosPerfilEmprendedor>(`${this.api}/perfil-emprendedor`);
  }

  listar(tipo: TipoCatalogo, incluirInactivos = false): Observable<ElementoCatalogo[]> {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return this.http.get<ElementoCatalogo[]>(`${this.api}/${tipo}`, { params });
  }

  crear(tipo: TipoCatalogo, cuerpo: ElementoCatalogoRequest): Observable<ElementoCatalogo> {
    return this.http.post<ElementoCatalogo>(`${this.api}/${tipo}`, cuerpo);
  }

  /** PUT completo: `orden` y `activo` ausentes vuelven a 0 y true, por eso se envían siempre */
  actualizar(tipo: TipoCatalogo, id: number, cuerpo: ElementoCatalogoRequest): Observable<ElementoCatalogo> {
    return this.http.put<ElementoCatalogo>(`${this.api}/${tipo}/${id}`, cuerpo);
  }

  /** 204; 409 CONFLICTO si algún perfil lo usa (entonces desactivarlo) */
  eliminar(tipo: TipoCatalogo, id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/${tipo}/${id}`);
  }
}

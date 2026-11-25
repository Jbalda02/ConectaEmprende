import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';

import { AdminCatalogosComponent } from './admin-catalogos.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { ElementoCatalogo } from '../../../core/types/perfil.types';
import { routes } from '../../../app.routes';

const API = `${environment.api_url}/v1/catalogos`;
const ETAPAS: ElementoCatalogo[] = [
  { id: 1, nombre: 'Idea', descripcion: 'Tienes la idea', orden: 1, activo: true },
  { id: 2, nombre: 'Validación', descripcion: null, orden: 2, activo: false }
];

describe('AdminCatalogosComponent (T3.4)', () => {
  let fixture: ComponentFixture<AdminCatalogosComponent>;
  let component: AdminCatalogosComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('perfil', JSON.stringify({ nombre: 'Admin', nombreRol: 'ADMINISTRADOR' }));
    await TestBed.configureTestingModule({
      imports: [AdminCatalogosComponent],
      providers: [...PROVEEDORES_PRUEBA, { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } }]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminCatalogosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function listar(tipo: string, elementos: ElementoCatalogo[]): void {
    const peticion = http.expectOne((r) => r.url === `${API}/${tipo}` && r.method === 'GET');
    expect(peticion.request.params.get('incluirInactivos')).toBe('true');
    peticion.flush(elementos);
    fixture.detectChanges();
  }

  function errorHttp(peticion: TestRequest, status: number, codigo: string, message: string): void {
    peticion.flush({ status, codigo, message, timestamp: 't' }, { status, statusText: 'Error' });
    fixture.detectChanges();
  }

  it('la ruta /admin/catalogos es solo para ADMINISTRADOR', () => {
    listar('sectores', []);
    const ruta = routes.find((r) => r.path === 'admin/catalogos');
    expect(ruta?.component).toBe(AdminCatalogosComponent);
    expect(ruta?.data?.['roles']).toEqual(['ADMINISTRADOR']);
  });

  it('lista activos e inactivos y cambia de catálogo', () => {
    listar('sectores', []);
    expect(html().textContent).toContain('todavía no tiene valores');
    (html().querySelectorAll('.catalogo-pestana')[1] as HTMLButtonElement).click();
    listar('etapas', ETAPAS);
    const filas = html().querySelectorAll('.catalogo-elemento');
    expect(filas.length).toBe(2);
    expect(filas[1].textContent).toContain('Inactivo');
    expect(filas[1].textContent).toContain('Activar');
  });

  it('crea un elemento con el cuerpo del contrato', () => {
    listar('sectores', []);
    (html().querySelector('.catalogo-nuevo') as HTMLButtonElement).click();
    fixture.detectChanges();
    component.form.setValue({ nombre: '  Economía circular  ', descripcion: '', orden: 15, activo: true });
    (html().querySelector('.catalogo-formulario') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const peticion = http.expectOne((r) => r.url === `${API}/sectores` && r.method === 'POST');
    expect(peticion.request.body).toEqual({ nombre: 'Economía circular', descripcion: null, orden: 15, activo: true });
    peticion.flush({ id: 16, nombre: 'Economía circular', descripcion: null, orden: 15, activo: true }, { status: 201, statusText: 'Created' });
    listar('sectores', []);
    expect(html().querySelector('.catalogo-aviso')?.textContent).toContain('Economía circular');
  });

  it('un nombre repetido (409) se muestra junto al campo nombre', () => {
    listar('sectores', []);
    component.nuevo();
    fixture.detectChanges();
    component.form.patchValue({ nombre: 'Tecnología y software' });
    component.guardar();
    errorHttp(
      http.expectOne((r) => r.method === 'POST'),
      409,
      'CONFLICTO',
      'Ya existe un sector con el nombre "Tecnología y software"'
    );
    expect(html().querySelector('#catalogo-nombre-error')?.textContent).toContain('Ya existe un sector');
  });

  it('editar envía un PUT completo (orden y activo incluidos)', () => {
    (html().querySelectorAll('.catalogo-pestana')[1] as HTMLButtonElement).click();
    http.expectOne((r) => r.url === `${API}/sectores`).flush([]);
    listar('etapas', ETAPAS);
    (html().querySelector('.catalogo-editar') as HTMLButtonElement).click();
    fixture.detectChanges();
    component.form.patchValue({ nombre: 'Idea inicial' });
    component.guardar();
    const peticion = http.expectOne((r) => r.url === `${API}/etapas/1` && r.method === 'PUT');
    expect(peticion.request.body).toEqual({ nombre: 'Idea inicial', descripcion: 'Tienes la idea', orden: 1, activo: true });
    peticion.flush({ ...ETAPAS[0], nombre: 'Idea inicial' });
    listar('etapas', ETAPAS);
  });

  it('si no se puede eliminar porque lo usan perfiles (409), ofrece desactivarlo', () => {
    (html().querySelectorAll('.catalogo-pestana')[1] as HTMLButtonElement).click();
    http.expectOne((r) => r.url === `${API}/sectores`).flush([]);
    listar('etapas', ETAPAS);
    (html().querySelector('.catalogo-eliminar') as HTMLButtonElement).click();
    errorHttp(
      http.expectOne((r) => r.url === `${API}/etapas/1` && r.method === 'DELETE'),
      409,
      'CONFLICTO',
      'No se puede eliminar la etapa "Idea" porque la usan 3 perfiles. Desactívala en su lugar'
    );
    expect(html().querySelector('.catalogo-conflicto')?.textContent).toContain('la usan 3 perfiles');

    (html().querySelector('.catalogo-desactivar-conflicto') as HTMLButtonElement).click();
    const put = http.expectOne((r) => r.url === `${API}/etapas/1` && r.method === 'PUT');
    expect(put.request.body).toEqual({ nombre: 'Idea', descripcion: 'Tienes la idea', orden: 1, activo: false });
    put.flush({ ...ETAPAS[0], activo: false });
    listar('etapas', ETAPAS);
    expect(html().querySelector('.catalogo-conflicto')).toBeNull();
  });

  it('eliminar sin conflicto responde 204 y recarga', () => {
    listar('sectores', [{ id: 9, nombre: 'Otro', descripcion: null, orden: 15, activo: true }]);
    (html().querySelector('.catalogo-eliminar') as HTMLButtonElement).click();
    http.expectOne((r) => r.method === 'DELETE').flush(null, { status: 204, statusText: 'No Content' });
    listar('sectores', []);
    expect(html().querySelector('.catalogo-aviso')?.textContent).toContain('Se eliminó');
  });

  it('un 403 muestra el mensaje del backend', () => {
    errorHttp(
      http.expectOne((r) => r.url === `${API}/sectores`),
      403,
      'ACCESO_DENEGADO',
      'No tienes permiso para realizar esta acción'
    );
    expect(html().querySelector('.catalogo-error')?.textContent).toContain('No tienes permiso');
  });
});

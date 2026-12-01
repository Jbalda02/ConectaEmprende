import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { consentimientoIaInterceptor } from './consentimiento-ia.interceptor';
import { SolicitudConsentimientoIaService } from '../services/solicitud-consentimiento-ia.service';
import { EstadoConsentimiento } from '../types/consentimiento-ia.types';
import { environment } from '../../../environments/environment';
import { ESTADO_ACEPTADO } from '../../../testing/consentimiento-prueba';

const URL_IA = `${environment.api_url}/v1/roadmap/save`;
const CUERPO_403 = {
  status: 403,
  codigo: 'CONSENTIMIENTO_REQUERIDO',
  message: 'Para usar las funciones de inteligencia artificial, el emprendedor debe aceptar el consentimiento (versión 1.0).',
  timestamp: 't'
};

describe('consentimientoIaInterceptor (RF-38)', () => {
  let http: HttpTestingController;
  let cliente: HttpClient;
  let respuestaDialogo: EstadoConsentimiento | null;
  let abrir: jasmine.Spy;

  function configurar(rol: string): void {
    localStorage.setItem('perfil', JSON.stringify({ nombreRol: rol }));
    respuestaDialogo = ESTADO_ACEPTADO;
    abrir = jasmine.createSpy('open').and.callFake(() => ({ afterClosed: () => of(respuestaDialogo) }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([consentimientoIaInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: { open: abrir } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    cliente = TestBed.inject(HttpClient);
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function fallarConConsentimiento(): void {
    http.expectOne(URL_IA).flush(CUERPO_403, { status: 403, statusText: 'Forbidden' });
  }

  it('ante 403 CONSENTIMIENTO_REQUERIDO pide el consentimiento y, si acepta, repite la petición', () => {
    configurar('EMPRENDEDOR');
    let resultado: unknown;
    cliente.post(URL_IA, { idEmprendimiento: 1 }).subscribe((r) => (resultado = r));
    fallarConConsentimiento();

    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.calls.mostRecent().args[1].data.motivo).toContain('aceptar el consentimiento');
    const reintento = http.expectOne(URL_IA);
    expect(reintento.request.body).toEqual({ idEmprendimiento: 1 });
    reintento.flush({ ok: true });
    expect(resultado).toEqual({ ok: true });
  });

  it('si rechaza, la pantalla recibe el error original con el message del backend', () => {
    configurar('EMPRENDEDOR');
    respuestaDialogo = { ...ESTADO_ACEPTADO, vigente: false, estado: 'RECHAZADO' };
    let error: HttpErrorResponse | undefined;
    cliente.post(URL_IA, {}).subscribe({ error: (e) => (error = e) });
    fallarConConsentimiento();
    http.expectNone(URL_IA);
    expect(error?.status).toBe(403);
    expect(error?.error.codigo).toBe('CONSENTIMIENTO_REQUERIDO');
  });

  it('si el reintento vuelve a dar 403 no abre otro diálogo', () => {
    configurar('EMPRENDEDOR');
    let error: HttpErrorResponse | undefined;
    cliente.post(URL_IA, {}).subscribe({ error: (e) => (error = e) });
    fallarConConsentimiento();
    fallarConConsentimiento();
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(error?.status).toBe(403);
  });

  it('un administrador no puede dar el consentimiento del emprendedor: recibe el error', () => {
    configurar('ADMINISTRADOR');
    let error: HttpErrorResponse | undefined;
    cliente.post(URL_IA, {}).subscribe({ error: (e) => (error = e) });
    fallarConConsentimiento();
    expect(abrir).not.toHaveBeenCalled();
    expect(error?.error.message).toContain('el emprendedor debe aceptar');
  });

  it('otros 403 no abren el diálogo', () => {
    configurar('EMPRENDEDOR');
    cliente.get(URL_IA).subscribe({ error: () => undefined });
    http.expectOne(URL_IA).flush(
      { status: 403, codigo: 'ACCESO_DENEGADO', message: 'No tienes permiso', timestamp: 't' },
      { status: 403, statusText: 'Forbidden' }
    );
    expect(abrir).not.toHaveBeenCalled();
  });

  it('asegurarConsentimiento: con el consentimiento vigente no muestra el diálogo', () => {
    configurar('EMPRENDEDOR');
    let resultado: boolean | undefined;
    TestBed.inject(SolicitudConsentimientoIaService).asegurarConsentimiento().subscribe((r) => (resultado = r));
    http.expectOne(`${environment.api_url}/v1/consentimiento-ia/estado`).flush(ESTADO_ACEPTADO);
    expect(resultado).toBeTrue();
    expect(abrir).not.toHaveBeenCalled();
  });

  it('asegurarConsentimiento: sin decidir muestra el diálogo y devuelve la decisión', () => {
    configurar('EMPRENDEDOR');
    respuestaDialogo = { ...ESTADO_ACEPTADO, vigente: false, estado: 'RECHAZADO' };
    let resultado: boolean | undefined;
    TestBed.inject(SolicitudConsentimientoIaService).asegurarConsentimiento().subscribe((r) => (resultado = r));
    http
      .expectOne(`${environment.api_url}/v1/consentimiento-ia/estado`)
      .flush({ ...ESTADO_ACEPTADO, vigente: false, estado: 'SIN_REGISTRO', requiereDecision: true });
    expect(abrir).toHaveBeenCalled();
    expect(resultado).toBeFalse();
  });
  // Sprint 5: las rutas de IA del roadmap (docs/api/roadmap.md) y del asistente (docs/api/asistente.md)
  for (const ruta of [
    '/v1/roadmap/emprendimiento/3/generar',
    '/v1/roadmap/emprendimiento/3/regenerar',
    '/v1/asistente/mensajes'
  ]) {
    it(`pide el consentimiento y repite POST ${ruta}`, () => {
      configurar('EMPRENDEDOR');
      const url = `${environment.api_url}${ruta}`;
      const cuerpo = ruta.endsWith('mensajes') ? { mensaje: 'Hola', idConversacion: null, idEmprendimiento: null } : null;
      let resultado: unknown;
      cliente.post(url, cuerpo).subscribe((r) => (resultado = r));
      http.expectOne(url).flush(CUERPO_403, { status: 403, statusText: 'Forbidden' });
      expect(abrir).toHaveBeenCalledTimes(1);
      const reintento = http.expectOne(url);
      expect(reintento.request.body).toEqual(cuerpo);
      reintento.flush({ ok: true }, { status: 201, statusText: 'Created' });
      expect(resultado).toEqual({ ok: true });
    });
  }

  it('el 429 LIMITE_ASISTENTE_ALCANZADO no abre el diálogo', () => {
    configurar('EMPRENDEDOR');
    const url = `${environment.api_url}/v1/asistente/mensajes`;
    let error: HttpErrorResponse | undefined;
    cliente.post(url, {}).subscribe({ error: (e) => (error = e) });
    http.expectOne(url).flush(
      { status: 429, codigo: 'LIMITE_ASISTENTE_ALCANZADO', message: 'Alcanzaste el límite', timestamp: 't' },
      { status: 429, statusText: 'Too Many Requests' }
    );
    expect(abrir).not.toHaveBeenCalled();
    expect(error?.status).toBe(429);
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';

import { ConsentimientoIaSeccionComponent } from './consentimiento-ia-seccion.component';
import { SolicitudConsentimientoIaService } from '../../../core/services/solicitud-consentimiento-ia.service';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { EstadoConsentimiento } from '../../../core/types/consentimiento-ia.types';
import { ESTADO_ACEPTADO } from '../../../../testing/consentimiento-prueba';

const API = `${environment.api_url}/v1/consentimiento-ia`;

describe('ConsentimientoIaSeccionComponent (RF-38)', () => {
  let fixture: ComponentFixture<ConsentimientoIaSeccionComponent>;
  let http: HttpTestingController;
  let solicitar: jasmine.Spy;
  let confirmar: boolean;

  beforeEach(async () => {
    solicitar = jasmine.createSpy('solicitar').and.returnValue(of(ESTADO_ACEPTADO));
    confirmar = true;
    await TestBed.configureTestingModule({
      imports: [ConsentimientoIaSeccionComponent],
      providers: [
        ...PROVEEDORES_PRUEBA,
        { provide: SolicitudConsentimientoIaService, useValue: { solicitar } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(confirmar) }) } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ConsentimientoIaSeccionComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function responderEstado(estado: EstadoConsentimiento): void {
    http.expectOne(`${API}/estado`).flush(estado);
    fixture.detectChanges();
  }

  it('sin decidir ofrece revisar el documento y decidir', () => {
    responderEstado({ ...ESTADO_ACEPTADO, vigente: false, estado: 'SIN_REGISTRO', requiereDecision: true, versionRegistrada: null, alcance: [], fechaDecision: null });
    expect(html().textContent).toContain('Sin decidir');
    (html().querySelector('.consentimiento-activar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(solicitar).toHaveBeenCalled();
    expect(html().textContent).toContain('Funciones de IA activadas');
  });

  it('con el consentimiento aceptado permite revocarlo tras confirmar', () => {
    responderEstado(ESTADO_ACEPTADO);
    expect(html().querySelector('.consentimiento-activar')).toBeNull();
    (html().querySelector('.consentimiento-revocar') as HTMLButtonElement).click();
    const peticion = http.expectOne(API);
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush({ ...ESTADO_ACEPTADO, vigente: false, estado: 'REVOCADO' });
    fixture.detectChanges();
    expect(html().textContent).toContain('Revocaste tu consentimiento');
    expect(html().textContent).toContain('Activar funciones de IA');
  });

  it('si no se confirma, no revoca', () => {
    responderEstado(ESTADO_ACEPTADO);
    confirmar = false;
    (html().querySelector('.consentimiento-revocar') as HTMLButtonElement).click();
    http.expectNone(API);
    fixture.detectChanges();
    expect(html().textContent).toContain('Funciones de IA activadas');
  });

  it('muestra el historial de decisiones', () => {
    responderEstado(ESTADO_ACEPTADO);
    (html().querySelector('.consentimiento-historial') as HTMLButtonElement).click();
    http.expectOne(`${API}/historial`).flush([
      { id: 12, version: '1.0', alcance: ['ROADMAP'], resultado: 'REVOCADO', fechaDecision: '2026-11-25T10:00:00Z' },
      { id: 9, version: '1.0', alcance: ['ROADMAP'], resultado: 'ACEPTADO', fechaDecision: '2026-11-24T15:02:11.482Z' }
    ]);
    fixture.detectChanges();
    const filas = html().querySelectorAll('#consentimiento-historial-lista li');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('Revocado');
  });

  it('un error al consultar muestra el mensaje y permite reintentar', () => {
    http.expectOne(`${API}/estado`).flush(
      { status: 403, codigo: 'ACCESO_DENEGADO', message: 'No tienes permiso para realizar esta acción', timestamp: 't' },
      { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();
    expect(html().textContent).toContain('No tienes permiso');
    expect(html().textContent).toContain('Reintentar');
  });
});

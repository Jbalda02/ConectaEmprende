import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { ConsentimientoIaDialogComponent } from './consentimiento-ia-dialog.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { DOCUMENTO_PRUEBA, ESTADO_ACEPTADO } from '../../../../testing/consentimiento-prueba';

const API = `${environment.api_url}/v1/consentimiento-ia`;

describe('ConsentimientoIaDialogComponent (RF-38)', () => {
  let fixture: ComponentFixture<ConsentimientoIaDialogComponent>;
  let http: HttpTestingController;
  let cerrar: jasmine.Spy;

  beforeEach(async () => {
    cerrar = jasmine.createSpy('close');
    await TestBed.configureTestingModule({
      imports: [ConsentimientoIaDialogComponent],
      providers: [
        ...PROVEEDORES_PRUEBA,
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { motivo: 'Para generar tu roadmap necesitamos tu consentimiento.' } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ConsentimientoIaDialogComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function cargarDocumento(): void {
    http.expectOne(`${API}/documento`).flush(DOCUMENTO_PRUEBA);
    fixture.detectChanges();
  }

  it('muestra el texto completo, la versión, el alcance y los datos que se envían y que no', () => {
    cargarDocumento();
    const texto = html().textContent ?? '';
    expect(texto).toContain(DOCUMENTO_PRUEBA.titulo);
    expect(texto).toContain('Versión 1.0');
    expect(texto).toContain('Puedes revocarlo.');
    expect(texto).toContain('Generación de tu roadmap');
    expect(texto).toContain('Asistente conversacional');
    expect(texto).toContain('Descripción de tu emprendimiento');
    expect(texto).toContain('Fotografía');
    expect(texto).toContain('Para generar tu roadmap');
    expect(html().querySelector('.consentimiento-texto')?.className).toContain('whitespace-pre-line');
  });

  it('"Acepto" registra la versión mostrada y cierra con el estado nuevo', () => {
    cargarDocumento();
    (html().querySelector('.consentimiento-aceptar') as HTMLButtonElement).click();
    const peticion = http.expectOne(API);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ version: '1.0', aceptado: true });
    peticion.flush(ESTADO_ACEPTADO, { status: 201, statusText: 'Created' });
    expect(cerrar).toHaveBeenCalledWith(ESTADO_ACEPTADO);
  });

  it('"No acepto" registra el rechazo', () => {
    cargarDocumento();
    (html().querySelector('.consentimiento-rechazar') as HTMLButtonElement).click();
    const peticion = http.expectOne(API);
    expect(peticion.request.body).toEqual({ version: '1.0', aceptado: false });
    const rechazado = { ...ESTADO_ACEPTADO, vigente: false, estado: 'RECHAZADO' as const };
    peticion.flush(rechazado, { status: 201, statusText: 'Created' });
    expect(cerrar).toHaveBeenCalledWith(rechazado);
  });

  it('con 409 de versión desactualizada vuelve a cargar el documento y avisa', () => {
    cargarDocumento();
    (html().querySelector('.consentimiento-aceptar') as HTMLButtonElement).click();
    http.expectOne(API).flush(
      { status: 409, codigo: 'CONSENTIMIENTO_VERSION_DESACTUALIZADA', message: 'La versión 1.0 ya no está vigente. Revisa la versión 1.1.', timestamp: 't' },
      { status: 409, statusText: 'Conflict' }
    );
    http.expectOne(`${API}/documento`).flush({ ...DOCUMENTO_PRUEBA, version: '1.1' });
    fixture.detectChanges();
    expect(cerrar).not.toHaveBeenCalled();
    expect(html().textContent).toContain('Revisa la versión 1.1');
    expect(html().textContent).toContain('Versión 1.1');
  });

  it('si el documento no carga ofrece reintentar o cerrar, sin opciones de decisión', () => {
    http.expectOne(`${API}/documento`).flush(
      { status: 500, codigo: 'ERROR_INTERNO', message: 'x', timestamp: 't' },
      { status: 500, statusText: 'Error' }
    );
    fixture.detectChanges();
    expect(html().querySelector('.consentimiento-aceptar')).toBeNull();
    expect(html().textContent).toContain('Reintentar');
  });

  it('los botones de decisión miden al menos 44 px (RNF-01)', () => {
    cargarDocumento();
    for (const selector of ['.consentimiento-aceptar', '.consentimiento-rechazar']) {
      expect(html().querySelector(selector)?.className).toContain('min-h-[44px]');
    }
  });
});

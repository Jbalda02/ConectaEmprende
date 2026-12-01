import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { AdminUmbralComponent } from './admin-umbral.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { umbralPrueba } from '../../../../testing/autoevaluacion-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { environment } from '../../../../environments/environment';

const URL_UMBRAL = `${environment.api_url}/v1/admin/parametros/umbral-autoevaluacion`;

describe('AdminUmbralComponent (RF-11b, T4.8)', () => {
  let fixture: ComponentFixture<AdminUmbralComponent>;
  let componente: AdminUmbralComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 1, nombreRol: 'ADMINISTRADOR' }));
    await TestBed.configureTestingModule({
      imports: [AdminUmbralComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminUmbralComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function cargar(extra = {}): void {
    const req = http.expectOne(URL_UMBRAL);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    req.flush(umbralPrueba(extra));
    fixture.detectChanges();
  }

  it('muestra el umbral vigente y lo deja en el formulario', () => {
    cargar();
    expect(html().querySelector('.umbral-vigente')?.textContent).toBe('2,0');
    expect(componente.umbral.value).toBe(2);
    expect(html().textContent).toContain('Es el valor inicial');
  });

  it('valida el dominio [1.0, 5.0] con un decimal (valores límite del Caso 1)', () => {
    cargar();
    const casos: Array<[number | null, boolean]> = [
      [0.9, false], [1.0, true], [1.1, true], [3.0, true], [4.9, true], [5.0, true], [5.1, false], [2.55, false], [null, false]
    ];
    for (const [valor, valido] of casos) {
      componente.umbral.setValue(valor);
      expect(componente.umbral.valid).withContext(String(valor)).toBe(valido);
    }
    componente.umbral.setValue(2.55);
    componente.umbral.markAsTouched();
    expect(componente.mensajeUmbral).toBe('El umbral admite un solo decimal');
    componente.umbral.setValue(5.1);
    expect(componente.mensajeUmbral).toBe('El umbral debe estar entre 1,0 y 5,0');
  });

  it('no envía un valor inválido', () => {
    cargar();
    componente.umbral.setValue(0.9);
    componente.guardar();
    http.expectNone(URL_UMBRAL);
    fixture.detectChanges();
    expect(html().querySelector('.umbral-mensaje')?.textContent).toContain('entre 1,0 y 5,0');
  });

  it('guarda con PUT {umbral} y muestra el valor nuevo', () => {
    cargar();
    componente.umbral.setValue(2.5);
    componente.guardar();
    const req = http.expectOne(URL_UMBRAL);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ umbral: 2.5 });
    req.flush(umbralPrueba({ umbral: 2.5, fechaActualizacion: '2026-11-29T15:20:00Z', idUsuarioActualizacion: 1 }));
    fixture.detectChanges();
    expect(html().querySelector('.umbral-vigente')?.textContent).toBe('2,5');
    expect(html().querySelector('.umbral-aviso')?.textContent).toContain('Umbral actualizado a 2,5');
  });

  it('400 DATOS_INVALIDOS: muestra el error del campo umbral', () => {
    cargar();
    componente.umbral.setValue(3);
    componente.guardar();
    http.expectOne(URL_UMBRAL).flush(
      { ...errorApi(400, 'DATOS_INVALIDOS', 'El umbral debe estar entre 1.0 y 5.0'), errores: [{ campo: 'umbral', mensaje: 'El umbral debe estar entre 1.0 y 5.0' }] },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();
    expect(html().querySelector('.umbral-mensaje')?.textContent).toContain('El umbral debe estar entre 1.0 y 5.0');
  });

  it('403: muestra el message del backend', () => {
    cargar();
    componente.umbral.setValue(3);
    componente.guardar();
    http.expectOne(URL_UMBRAL).flush(
      errorApi(403, 'ACCESO_DENEGADO', 'No tienes permiso para realizar esta acción'), { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();
    expect(html().querySelector('.umbral-error')?.textContent).toContain('No tienes permiso para realizar esta acción');
  });

  it('si no carga, ofrece reintentar', () => {
    http.expectOne(URL_UMBRAL).flush(errorApi(500, 'ERROR_INTERNO', 'x'), { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(html().querySelector('.umbral-error-carga')).not.toBeNull();
    (html().querySelector('.umbral-error-carga button') as HTMLButtonElement).click();
    cargar();
    expect(html().querySelector('.umbral-form')).not.toBeNull();
  });
});

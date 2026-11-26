import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ValoracionComponent } from './valoracion.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import {
  API_QR, MENSAJE_410_ESCANEO, TOKEN_QR, emprendimientoPublicoPrueba, errorApi, formularioServicioPrueba
} from '../../../../testing/qr-prueba';
import { environment } from '../../../../environments/environment';
import { MENSAJE_QR_NO_EXISTE } from '../../../core/services/emprendimiento-qr.service';

const URL_PUBLICO = `${environment.api_url}/v1/emprendimientos/1/publico`;
const URL_FORMULARIO = `${environment.api_url}/v1/formularios/tipo/EVALUACION_SERVICIO`;
const URL_GUARDAR = `${environment.api_url}/v1/formularios/save-opcion-respuesta`;

describe('ValoracionComponent (RF-07)', () => {
  let fixture: ComponentFixture<ValoracionComponent>;
  let componente: ValoracionComponent;
  let http: HttpTestingController;

  async function montar(params: Record<string, string>): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ValoracionComponent],
      providers: [
        ...PROVEEDORES_PRUEBA,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(params) } } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    // Tras enviar, el componente vuelve al detalle a los 2 s: el router de pruebas no tiene rutas
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(ValoracionComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function cargarFormulario(): void {
    http.expectOne(URL_PUBLICO).flush(emprendimientoPublicoPrueba());
    http.expectOne(URL_FORMULARIO).flush(formularioServicioPrueba());
    fixture.detectChanges();
  }

  it('con un token válido resuelve el emprendimiento y envía tokenQr en cada respuesta', async () => {
    await montar({ token: TOKEN_QR });
    http.expectOne(`${API_QR}/${TOKEN_QR}`).flush({ idEmprendimiento: 1 });
    cargarFormulario();
    expect(html().textContent).toContain('Cafetería artesanal del puerto');

    componente.seleccionarRespuesta(11, 5);
    componente.seleccionarRespuesta(12, 9);
    componente.enviarValoracion();
    const req = http.expectOne(URL_GUARDAR);
    expect(req.request.body.length).toBe(2);
    for (const respuesta of req.request.body) {
      expect(respuesta.idEmprendimiento).toBe(1);
      expect(respuesta.tokenQr).toBe(TOKEN_QR);
    }
    req.flush([]);
    expect(componente.enviado).toBeTrue();
  });

  it('404 (token regenerado o inexistente): avisa que el QR ya no es válido y no carga el formulario', async () => {
    await montar({ token: 'no-existe' });
    http.expectOne(`${API_QR}/no-existe`)
      .flush(errorApi(404, 'RECURSO_NO_ENCONTRADO', 'Código QR no encontrado'), { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(html().textContent).toContain('Código QR no disponible');
    expect(html().textContent).toContain(MENSAJE_QR_NO_EXISTE);
    expect(html().querySelector('form')).toBeNull();
    http.expectNone(URL_PUBLICO);
  });

  it('410 QR_NO_DISPONIBLE: muestra el message del backend y no el formulario', async () => {
    await montar({ token: 'suspendido' });
    http.expectOne(`${API_QR}/suspendido`)
      .flush(errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_ESCANEO), { status: 410, statusText: 'Gone' });
    fixture.detectChanges();
    expect(html().textContent).toContain('Código QR no disponible');
    expect(html().textContent).toContain(MENSAJE_410_ESCANEO);
    expect(html().querySelector('form')).toBeNull();
  });

  it('si el QR deja de valer entre el escaneo y el envío, lo explica', async () => {
    await montar({ token: TOKEN_QR });
    http.expectOne(`${API_QR}/${TOKEN_QR}`).flush({ idEmprendimiento: 1 });
    cargarFormulario();
    componente.seleccionarRespuesta(11, 4);
    componente.seleccionarRespuesta(12, 8);
    componente.enviarValoracion();
    http.expectOne(URL_GUARDAR).flush(errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_ESCANEO), { status: 410, statusText: 'Gone' });
    expect(componente.error).toBe(MENSAJE_410_ESCANEO);
    expect(componente.enviado).toBeFalse();
  });

  it('la ruta antigua /valoracion/:id sigue funcionando y no envía tokenQr', async () => {
    await montar({ id: '1' });
    cargarFormulario();
    componente.seleccionarRespuesta(11, 3);
    componente.seleccionarRespuesta(12, 7);
    componente.enviarValoracion();
    const req = http.expectOne(URL_GUARDAR);
    expect(req.request.body.every((r: Record<string, unknown>) => !('tokenQr' in r))).toBeTrue();
    req.flush([]);
  });
});

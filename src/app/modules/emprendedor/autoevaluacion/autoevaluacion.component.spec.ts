import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { AutoevaluacionComponent } from './autoevaluacion.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { environment } from '../../../../environments/environment';
import { Formulario } from '../../../core/types/formulario.types';

const URL_FORMULARIO = `${environment.api_url}/v1/formularios/tipo/AUTOEVALUACION`;
const URL_GUARDAR = `${environment.api_url}/v1/formularios/save-opcion-respuesta`;

const FORMULARIO: Formulario = {
  idFormulario: 1,
  nombre: 'Autoevaluación',
  tipoFormulario: 'AUTOEVALUACION',
  preguntas: [{
    idPregunta: 31, pregunta: '¿Qué tan claro es tu servicio?', tipo: 'ESCALA', numeroRespuestas: 1,
    obligatoria: true, orden: 1, opciones: [{ idOpcion: 7, opcion: 'Muy claro' }]
  }]
};

describe('AutoevaluacionComponent: envío con sesión (docs/api/qr.md 4.2)', () => {
  let fixture: ComponentFixture<AutoevaluacionComponent>;
  let componente: AutoevaluacionComponent;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  beforeEach(async () => {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({
      imports: [AutoevaluacionComponent],
      providers: [
        ...PROVEEDORES_PRUEBA_CON_INTERCEPTOR,
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ idEmprendimiento: '5', idRespuestaValoracion: '24' }) } }
        }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(AutoevaluacionComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(URL_FORMULARIO).flush(FORMULARIO);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function enviar() {
    componente.respuestaForm.patchValue({ respuesta: 7 });
    componente.siguiente();
    return http.expectOne(URL_GUARDAR);
  }

  it('envía la autoevaluación con el token de la sesión y vuelve a la gestión', () => {
    const req = enviar();
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    expect(req.request.body[0]).toEqual(jasmine.objectContaining({
      idEmprendimiento: 5, idRespuestaValoracion: 24, tipoFormulario: 'AUTOEVALUACION', idsPregunta: 31
    }));
    expect('tokenQr' in req.request.body[0]).toBeFalse();
    req.flush([]);
    expect(navigate).toHaveBeenCalledWith(['/emprendedor/gestion']);
  });

  it('si el backend devuelve la autoevaluación guardada, abre su resultado (RF-08)', () => {
    enviar().flush([{ id: 1, idRespuesta: 25, idPregunta: 31, pregunta: 'p', valorescala: 7, idEmprendimientos: 5, opciones: [] }]);
    expect(navigate).toHaveBeenCalledWith(['/autoevaluacion/resultado', 25]);
  });

  it('401: cierra la sesión y va al login con un aviso', () => {
    enviar().flush(errorApi(401, 'NO_AUTENTICADO', 'Usuario no autenticado'), { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      state: { aviso: 'Inicia sesión para enviar la autoevaluación.', tipoAviso: 'advertencia' }
    });
  });

  it('401 SESION_EXPIRADA: usa el message del backend en el aviso', () => {
    enviar().flush(errorApi(401, 'SESION_EXPIRADA', 'Tu sesión expiró. Inicia sesión nuevamente.'), { status: 401, statusText: 'Unauthorized' });
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      state: { aviso: 'Tu sesión expiró. Inicia sesión nuevamente.', tipoAviso: 'advertencia' }
    });
  });

  it('403: muestra el message del backend y no navega', () => {
    enviar().flush(
      errorApi(403, 'ACCESO_DENEGADO', 'No tienes permiso para acceder a este emprendimiento'),
      { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();
    const error = (fixture.nativeElement as HTMLElement).querySelector('.autoevaluacion-error');
    expect(error?.textContent?.trim()).toBe('No tienes permiso para acceder a este emprendimiento');
    expect(navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).not.toBeNull();
  });
});

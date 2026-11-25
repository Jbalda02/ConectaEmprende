import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';

import { RestablecerContrasenaComponent } from './restablecer-contrasena.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';

describe('RestablecerContrasenaComponent', () => {
  const TOKEN = 'Qm9vN2tYV2x0R1l3c0d2S1pQd0Fmb1d2b3hVa2xqZ0E';
  const url = `${environment.api_url}${environment.api_auth}/restablecer-contrasena`;

  let component: RestablecerContrasenaComponent;
  let fixture: ComponentFixture<RestablecerContrasenaComponent>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  async function crear(parametros: Record<string, string>): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [RestablecerContrasenaComponent],
      providers: [
        ...PROVEEDORES_PRUEBA,
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(parametros) } } }
      ]
    }).compileComponents();

    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RestablecerContrasenaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function enviar(contrasena = 'NuevaClave2026'): void {
    component.form.setValue({ nuevaContrasena: contrasena, confirmacion: contrasena });
    component.onSubmit();
  }

  function responderError(codigo: string, message: string): void {
    http
      .expectOne(url)
      .flush({ status: 400, codigo, message, timestamp: 't' }, { status: 400, statusText: 'Bad Request' });
  }

  afterEach(() => http.verify());

  it('sin token muestra el aviso de enlace incompleto', async () => {
    await crear({});
    expect(component.estadoEnlace).toBe('SIN_TOKEN');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('El enlace está incompleto');
  });

  it('quita el token de la URL y lo envía tal cual', async () => {
    await crear({ token: TOKEN });
    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: {}, replaceUrl: true }));

    enviar();
    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ token: TOKEN, nuevaContrasena: 'NuevaClave2026' });
    peticion.flush({ message: 'Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.' });
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(
      ['/login'],
      jasmine.objectContaining({
        replaceUrl: true,
        state: { aviso: 'Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.' }
      })
    );
  });

  it('no envía una contraseña de más de 72 bytes', async () => {
    await crear({ token: TOKEN });
    enviar('a1' + 'ñ'.repeat(36)); // 38 caracteres, 74 bytes
    http.expectNone(url);
    expect(component.nuevaContrasena.hasError('contrasenaLarga')).toBeTrue();
    expect(component.mensajeErrorContrasena).toContain('cuentan como 2');
  });

  for (const codigo of ['TOKEN_INVALIDO', 'TOKEN_VENCIDO', 'TOKEN_USADO'] as const) {
    it(`${codigo} reemplaza el formulario por el aviso con el message del backend`, async () => {
      await crear({ token: TOKEN });
      enviar();
      responderError(codigo, `mensaje ${codigo}`);
      fixture.detectChanges();

      expect(component.estadoEnlace).toBe(codigo);
      expect(component.mensajeEnlace).toBe(`mensaje ${codigo}`);
      const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(texto).toContain(codigo === 'TOKEN_USADO' ? 'Solicitar otro enlace' : 'Solicitar un enlace nuevo');
      expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
    });
  }

  it('CONTRASENA_DEBIL deja el formulario para reintentar con el mensaje junto al campo', async () => {
    await crear({ token: TOKEN });
    enviar();
    responderError('CONTRASENA_DEBIL', 'La contraseña es demasiado larga.');

    expect(component.estadoEnlace).toBeNull();
    expect(component.mensajeErrorContrasena).toBe('La contraseña es demasiado larga.');
    expect(component.enviando).toBeFalse();
  });

  it('DATOS_INVALIDOS muestra el message como error general', async () => {
    await crear({ token: TOKEN });
    enviar();
    responderError('DATOS_INVALIDOS', 'El token es obligatorio');
    expect(component.errorGeneral).toBe('El token es obligatorio');
  });
});

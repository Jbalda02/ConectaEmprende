import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';

import { CLAVE_TOKEN_RESTABLECER, RestablecerContrasenaComponent } from './restablecer-contrasena.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';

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

  function guardado(): { token: string; guardadoEn: number } | null {
    const crudo = sessionStorage.getItem(CLAVE_TOKEN_RESTABLECER);
    return crudo ? JSON.parse(crudo) : null;
  }

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    localStorage.clear();
  });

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

  describe('recarga de la página (el token ya no está en la URL)', () => {
    it('guarda el token del enlace solo en sessionStorage', async () => {
      await crear({ token: TOKEN });
      expect(guardado()?.token).toBe(TOKEN);
      expect(localStorage.getItem(CLAVE_TOKEN_RESTABLECER)).toBeNull();
    });

    it('al recargar usa el token guardado y lo borra al restablecer', async () => {
      sessionStorage.setItem(CLAVE_TOKEN_RESTABLECER, JSON.stringify({ token: TOKEN, guardadoEn: Date.now() }));
      await crear({});
      expect(component.estadoEnlace).toBeNull();
      expect(navigate).not.toHaveBeenCalled();

      enviar();
      const peticion = http.expectOne(url);
      expect(peticion.request.body.token).toBe(TOKEN);
      peticion.flush({ message: 'ok' });
      expect(guardado()).toBeNull();
    });

    it('descarta un token guardado hace más de 30 minutos', async () => {
      sessionStorage.setItem(
        CLAVE_TOKEN_RESTABLECER,
        JSON.stringify({ token: TOKEN, guardadoEn: Date.now() - 31 * 60 * 1000 })
      );
      await crear({});
      expect(component.estadoEnlace).toBe('SIN_TOKEN');
      expect(guardado()).toBeNull();
    });

    it('descarta un valor corrupto', async () => {
      sessionStorage.setItem(CLAVE_TOKEN_RESTABLECER, '{no es json');
      await crear({});
      expect(component.estadoEnlace).toBe('SIN_TOKEN');
      expect(sessionStorage.getItem(CLAVE_TOKEN_RESTABLECER)).toBeNull();
    });

    it('un enlace nuevo en la URL reemplaza al guardado', async () => {
      sessionStorage.setItem(CLAVE_TOKEN_RESTABLECER, JSON.stringify({ token: 'viejo', guardadoEn: Date.now() }));
      await crear({ token: TOKEN });
      expect(guardado()?.token).toBe(TOKEN);
    });

    it('lo borra si el enlace ya no sirve, pero lo conserva con CONTRASENA_DEBIL', async () => {
      await crear({ token: TOKEN });
      enviar();
      responderError('CONTRASENA_DEBIL', 'Débil');
      expect(guardado()?.token).toBe(TOKEN);

      enviar();
      responderError('TOKEN_VENCIDO', 'Venció');
      expect(guardado()).toBeNull();
    });

    it('lo borra al salir de la pantalla', async () => {
      await crear({ token: TOKEN });
      fixture.destroy();
      expect(guardado()).toBeNull();
    });
  });

  describe('con una sesión abierta en el navegador', () => {
    it('avisa que la sesión se cerrará y la cierra al restablecer con éxito', async () => {
      localStorage.setItem('token', jwtQueVenceEn(3600));
      localStorage.setItem('perfil', '{"nombreRol":"EMPRENDEDOR"}');
      await crear({ token: TOKEN });
      expect(component.sesionAbierta).toBeTrue();
      expect((fixture.nativeElement as HTMLElement).querySelector('.aviso-sesion-abierta')).not.toBeNull();

      enviar();
      http.expectOne(url).flush({ message: 'ok' });
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('perfil')).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/login'], jasmine.objectContaining({ replaceUrl: true }));
    });

    it('si falla el restablecimiento conserva la sesión', async () => {
      const token = jwtQueVenceEn(3600);
      localStorage.setItem('token', token);
      await crear({ token: TOKEN });
      enviar();
      responderError('TOKEN_USADO', 'Usado');
      expect(localStorage.getItem('token')).toBe(token);
    });

    it('sin sesión no muestra el aviso', async () => {
      await crear({ token: TOKEN });
      expect(component.sesionAbierta).toBeFalse();
      expect((fixture.nativeElement as HTMLElement).querySelector('.aviso-sesion-abierta')).toBeNull();
    });
  });
});

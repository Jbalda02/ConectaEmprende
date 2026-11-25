import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Navigation, Router } from '@angular/router';

import { LoginComponent } from './login.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { MENSAJE_ERROR_SERVIDOR } from '../../../core/utils/api-error.util';
import { MENSAJE_SESION_EXPIRADA } from '../../../core/types/sesion.types';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let http: HttpTestingController;
  const urlLogin = `${environment.api_url}${environment.api_auth}/login`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function intentarLogin(): void {
    component.loginForm.setValue({ email: 'ana@uees.edu.ec', password: 'Clave2026' });
    component.onLogin();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el message de 401 CREDENCIALES_INVALIDAS', () => {
    intentarLogin();
    http.expectOne(urlLogin).flush(
      { status: 401, codigo: 'CREDENCIALES_INVALIDAS', message: 'Correo o contraseña incorrectos', timestamp: 't' },
      { status: 401, statusText: 'Unauthorized' }
    );
    expect(component.errorLogin).toBe('Correo o contraseña incorrectos');
    expect(component.loading).toBeFalse();

    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Correo o contraseña incorrectos');
  });

  it('no muestra textos técnicos de un 500', () => {
    intentarLogin();
    http.expectOne(urlLogin).flush(
      { status: 500, codigo: 'ERROR_INTERNO', message: 'NullPointerException en AuthService', timestamp: 't' },
      { status: 500, statusText: 'Server Error' }
    );
    expect(component.errorLogin).toBe(MENSAJE_ERROR_SERVIDOR);
  });

  it('no envía el formulario si está incompleto', () => {
    component.onLogin();
    http.expectNone(urlLogin);
    expect(component.loginForm.touched).toBeTrue();
  });

  describe('aviso al llegar desde otra pantalla', () => {
    function crearConEstado(state: Record<string, unknown>): ComponentFixture<LoginComponent> {
      spyOn(TestBed.inject(Router), 'getCurrentNavigation').and.returnValue({ extras: { state } } as unknown as Navigation);
      const otro = TestBed.createComponent(LoginComponent);
      otro.detectChanges();
      return otro;
    }

    it('muestra en ámbar el aviso de sesión expirada (RF-39)', () => {
      const otro = crearConEstado({ aviso: MENSAJE_SESION_EXPIRADA, tipoAviso: 'advertencia' });
      expect(otro.componentInstance.tipoAviso).toBe('advertencia');
      const aviso = (otro.nativeElement as HTMLElement).querySelector('.aviso-login') as HTMLElement;
      expect(aviso.className).toContain('bg-amber-50');
      expect(aviso.textContent).toContain(MENSAJE_SESION_EXPIRADA);
    });

    it('sin tipo, el aviso es de éxito (contraseña restablecida)', () => {
      const otro = crearConEstado({ aviso: 'Tu contraseña se actualizó correctamente.' });
      expect(otro.componentInstance.tipoAviso).toBe('exito');
      const aviso = (otro.nativeElement as HTMLElement).querySelector('.aviso-login') as HTMLElement;
      expect(aviso.className).toContain('bg-green-50');
    });
  });
});

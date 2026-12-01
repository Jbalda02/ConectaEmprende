import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, ActivatedRouteSnapshot, Navigation, Router, convertToParamMap } from '@angular/router';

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

  describe('returnUrl (solo rutas internas)', () => {
    const urlPerfil = `${environment.api_url}${environment.api_usuarios}/perfil`;

    function crearConReturnUrl(returnUrl: string): LoginComponent {
      const route = TestBed.inject(ActivatedRoute);
      route.snapshot = { queryParamMap: convertToParamMap({ returnUrl }) } as unknown as ActivatedRouteSnapshot;
      const otro = TestBed.createComponent(LoginComponent);
      otro.detectChanges();
      return otro.componentInstance;
    }

    function iniciarSesion(componente: LoginComponent, rol: string): void {
      componente.loginForm.setValue({ email: 'ana@uees.edu.ec', password: 'Clave2026' });
      componente.onLogin();
      http.expectOne(urlLogin).flush({ jwtToken: 'jwt-de-prueba' });
      http.expectOne(urlPerfil).flush({ id: 7, nombreRol: rol });
    }

    afterEach(() => localStorage.clear());

    it('tras iniciar sesión vuelve a la ruta interna pedida', () => {
      const router = TestBed.inject(Router);
      const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
      const otro = crearConReturnUrl('/autoevaluacion/5/24');
      iniciarSesion(otro, 'EMPRENDEDOR');
      expect(navegar).toHaveBeenCalledWith('/autoevaluacion/5/24');
    });

    it('si la ruta interna no existe (navegación rechazada), va al destino por rol', async () => {
      const router = TestBed.inject(Router);
      spyOn(router, 'navigateByUrl').and.rejectWith(new Error('NG04002: Cannot match any routes'));
      const navegar = spyOn(router, 'navigate').and.resolveTo(true);
      const otro = crearConReturnUrl('/no-existe');
      iniciarSesion(otro, 'EMPRENDEDOR');
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
      expect(navegar).toHaveBeenCalledWith(['/inicio']);
      expect(otro.loading).toBeFalse();
    });

    it('si la navegación al returnUrl termina en false sin redirección, va al destino por rol', async () => {
      const router = TestBed.inject(Router);
      spyOn(router, 'navigateByUrl').and.resolveTo(false);
      const navegar = spyOn(router, 'navigate').and.resolveTo(true);
      const otro = crearConReturnUrl('/admin/umbral-autoevaluacion');
      iniciarSesion(otro, 'ADMINISTRADOR');
      await new Promise((r) => setTimeout(r));
      expect(navegar).toHaveBeenCalledWith(['/admin']);
    });

    it('ignora una URL externa y usa el destino por rol', () => {
      const router = TestBed.inject(Router);
      const navegarUrl = spyOn(router, 'navigateByUrl').and.resolveTo(true);
      const navegar = spyOn(router, 'navigate').and.resolveTo(true);
      const otro = crearConReturnUrl('https://malo.example/robar');
      expect(otro.returnUrl).toBeNull();
      iniciarSesion(otro, 'ADMINISTRADOR');
      expect(navegarUrl).not.toHaveBeenCalled();
      expect(navegar).toHaveBeenCalledWith(['/admin']);
    });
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

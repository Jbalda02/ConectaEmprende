import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { LoginComponent } from './login.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';
import { MENSAJE_ERROR_SERVIDOR } from '../../../core/utils/api-error.util';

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
});

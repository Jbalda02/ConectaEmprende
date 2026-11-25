import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { SeccionPersonalComponent } from './seccion-personal.component';
import { AuthService } from '../../../auth/auth.service';
import { PROVEEDORES_PRUEBA } from '../../../../../testing/proveedores-prueba';
import { perfilDePrueba } from '../../../../../testing/perfil-prueba';
import { environment } from '../../../../../environments/environment';

const API = environment.api_url;

describe('SeccionPersonalComponent (Mi Perfil)', () => {
  let fixture: ComponentFixture<SeccionPersonalComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('perfil', JSON.stringify({ nombre: 'Ana', apellido: 'Pérez', nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({ imports: [SeccionPersonalComponent], providers: PROVEEDORES_PRUEBA }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SeccionPersonalComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function responderPerfilYConsentimiento(): void {
    http.expectOne(`${API}/v1/usuarios/perfil`).flush(perfilDePrueba());
    fixture.detectChanges();
    http.expectOne(`${API}/v1/consentimiento-ia/estado`).flush({
      vigente: true, estado: 'ACEPTADO', requiereDecision: false, versionActual: '1.0',
      versionRegistrada: '1.0', alcance: ['ROADMAP'], fechaDecision: '2026-11-24T15:02:11.482Z'
    });
    fixture.detectChanges();
  }

  it('usa el AuthService raíz (sin providers propios)', () => {
    expect(fixture.debugElement.injector.get(AuthService)).toBe(TestBed.inject(AuthService));
    responderPerfilYConsentimiento();
  });

  it('muestra la foto, los atributos del emprendedor y el consentimiento de IA', () => {
    responderPerfilYConsentimiento();
    expect(html().querySelector('.perfil-foto')).not.toBeNull();
    const texto = html().textContent ?? '';
    expect(texto).toContain('Tecnología y software');
    expect(texto).toContain('Validación');
    expect(texto).toContain('3 personas');
    expect(texto).toContain('Guayaquil, Guayas');
    expect(texto).toContain('10/05/2001');
    expect(html().querySelector('app-consentimiento-ia-seccion')).not.toBeNull();
    expect(html().textContent).toContain('Revocar consentimiento');
  });

  it('"Editar perfil" abre el formulario en la misma vista', () => {
    responderPerfilYConsentimiento();
    (html().querySelector('.perfil-editar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(html().querySelector('app-editar-perfil')).not.toBeNull();
    // Formulario dentro de la página, no en un modal que tape el aviso de sesión
    expect(html().querySelector('.fixed')).toBeNull();
    http.match(() => true).forEach((r) => r.flush([]));
  });

  it('si falla la carga ofrece reintentar con un mensaje de negocio', () => {
    http.expectOne(`${API}/v1/usuarios/perfil`).flush(
      { status: 500, codigo: 'ERROR_INTERNO', message: 'SQLException', timestamp: 't' },
      { status: 500, statusText: 'Error' }
    );
    fixture.detectChanges();
    expect(html().textContent).not.toContain('SQLException');
    expect(html().textContent).toContain('Reintentar');
    http.match(() => true).forEach((r) => r.flush({}));
  });
});

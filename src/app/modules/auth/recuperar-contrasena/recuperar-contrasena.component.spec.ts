import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { RecuperarContrasenaComponent } from './recuperar-contrasena.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';

describe('RecuperarContrasenaComponent', () => {
  const url = `${environment.api_url}${environment.api_auth}/recuperar-contrasena`;
  let component: RecuperarContrasenaComponent;
  let fixture: ComponentFixture<RecuperarContrasenaComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecuperarContrasenaComponent],
      providers: PROVEEDORES_PRUEBA
    }).compileComponents();

    fixture = TestBed.createComponent(RecuperarContrasenaComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    component.ngOnDestroy();
  });

  it('envía el correo sin espacios y muestra el mensaje del backend', () => {
    component.form.setValue({ correo: ' ana@uees.edu.ec ' });
    component.onSubmit();

    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ correo: 'ana@uees.edu.ec' });
    peticion.flush({ message: 'Si el correo está registrado, recibirás un enlace.' });

    expect(component.mensajeConfirmacion).toBe('Si el correo está registrado, recibirás un enlace.');
    expect(component.segundosParaReintentar).toBe(60);
  });

  it('muestra el message de DATOS_INVALIDOS', () => {
    component.form.setValue({ correo: 'ana@uees.edu.ec' });
    component.onSubmit();
    http.expectOne(url).flush(
      { status: 400, codigo: 'DATOS_INVALIDOS', message: 'El correo no tiene un formato válido', timestamp: 't' },
      { status: 400, statusText: 'Bad Request' }
    );
    expect(component.errorGeneral).toBe('El correo no tiene un formato válido');
    expect(component.mensajeConfirmacion).toBeNull();
  });

  it('no envía un correo inválido', () => {
    component.form.setValue({ correo: 'no-es-correo' });
    component.onSubmit();
    http.expectNone(url);
  });
});

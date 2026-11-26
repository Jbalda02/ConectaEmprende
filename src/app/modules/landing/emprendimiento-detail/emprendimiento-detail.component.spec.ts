import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { EmprendimientoDetailComponent } from './emprendimiento-detail.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { IMAGEN_PRUEBA } from '../../../../testing/perfil-prueba';
import { environment } from '../../../../environments/environment';
import { API_QR, TOKEN_QR } from '../../../../testing/qr-prueba';

const URL_PUBLICO = `${environment.api_url}/v1/emprendimientos/1/publico`;

function emprendimiento(extra: Record<string, unknown> = {}) {
  return {
    id: 1, nombreComercial: 'Café Ana', anioCreacion: '2024', activoEmprendimiento: true, aceptaDatosPublicos: true,
    fechaCreacion: '2024-01-01', fechaActualizacion: '2024-01-01', estadoEmprendimiento: 'PUBLICADO', usuarioId: 7,
    nombreUsuario: 'Ana Pérez', ciudadId: 33, nombreCiudad: 'Guayaquil', tipoEmprendimientoId: 1,
    nombreTipoEmprendimiento: 'Emprendimiento', categorias: [], descripciones: [], presenciasDigitales: [], multimedia: [],
    ...extra
  };
}

describe('EmprendimientoDetailComponent', () => {
  let component: EmprendimientoDetailComponent;
  let fixture: ComponentFixture<EmprendimientoDetailComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmprendimientoDetailComponent],
      providers: [
        ...PROVEEDORES_PRUEBA,
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '1' } } }
        }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EmprendimientoDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('should create', () => {
    expect(component).toBeTruthy();
    http.expectOne(URL_PUBLICO).flush(emprendimiento());
  });

  it('muestra la foto de la persona emprendedora si el contrato la expone (RF-01)', () => {
    http.expectOne(URL_PUBLICO).flush(
      emprendimiento({ fotoEmprendedorUrl: `${IMAGEN_PRUEBA}#foto`, fotoEmprendedorMiniaturaUrl: `${IMAGEN_PRUEBA}#mini` })
    );
    fixture.detectChanges();
    const img = html().querySelector('.emprendedor-foto') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(`${IMAGEN_PRUEBA}#mini`);
  });

  it('sin foto (o sin publicar) no muestra el bloque ni el nombre de la persona', () => {
    http.expectOne(URL_PUBLICO).flush(emprendimiento({ fotoEmprendedorUrl: null, fotoEmprendedorMiniaturaUrl: null }));
    fixture.detectChanges();
    expect(html().querySelector('.emprendedor-publico')).toBeNull();
    expect(html().textContent).not.toContain('Ana Pérez');
  });

  it('si la URL firmada vence, vuelve a pedir el emprendimiento una vez y después la oculta', () => {
    http.expectOne(URL_PUBLICO).flush(emprendimiento({ fotoEmprendedorMiniaturaUrl: `${IMAGEN_PRUEBA}#vieja` }));
    fixture.detectChanges();
    component.onFotoEmprendedorError();
    http.expectOne(URL_PUBLICO).flush(emprendimiento({ fotoEmprendedorMiniaturaUrl: `${IMAGEN_PRUEBA}#nueva` }));
    fixture.detectChanges();
    expect(html().querySelector('.emprendedor-foto')?.getAttribute('src')).toBe(`${IMAGEN_PRUEBA}#nueva`);

    component.onFotoEmprendedorError();
    http.expectNone(URL_PUBLICO);
    fixture.detectChanges();
    expect(html().querySelector('.emprendedor-publico')).toBeNull();
  });

  it('un emprendimiento PUBLICADO ofrece a todos "Califica este emprendimiento" hacia /valoracion/:id', () => {
    http.expectOne(URL_PUBLICO).flush(emprendimiento());
    fixture.detectChanges();
    const enlace = html().querySelector('.detalle-valorar-enlace') as HTMLAnchorElement;
    expect(enlace.textContent?.trim()).toBe('Califica este emprendimiento');
    expect(enlace.getAttribute('href')).toBe('/valoracion/1');
    // El visitante no ve el QR
    expect(html().querySelector('.detalle-qr')).toBeNull();
  });

  it('si no está PUBLICADO no ofrece la valoración', () => {
    http.expectOne(URL_PUBLICO).flush(emprendimiento({ estadoEmprendimiento: 'EN_REVISION' }));
    fixture.detectChanges();
    expect(html().querySelector('.detalle-valorar')).toBeNull();
  });

  describe('código QR de valoración: solo el dueño o un administrador (RF-06, RF-09)', () => {
    /** Vuelve a crear el componente con la sesión indicada (el beforeEach lo creó sin sesión) */
    function montarCon(perfil: Record<string, unknown> | null): void {
      http.expectOne(URL_PUBLICO).flush(emprendimiento());
      if (perfil) {
        localStorage.setItem('token', 'jwt-de-prueba');
        localStorage.setItem('perfil', JSON.stringify(perfil));
      }
      fixture = TestBed.createComponent(EmprendimientoDetailComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      http.expectOne(URL_PUBLICO).flush(emprendimiento());
      fixture.detectChanges();
    }

    it('el visitante sin sesión no ve el QR ni lo pide al backend', () => {
      montarCon(null);
      expect(html().querySelector('.detalle-qr')).toBeNull();
      http.expectNone((r) => r.url.startsWith(API_QR));
    });

    it('otro emprendedor (no es el dueño) no ve el QR', () => {
      montarCon({ id: 8, nombreRol: 'EMPRENDEDOR' });
      expect(html().querySelector('.detalle-qr')).toBeNull();
      http.expectNone((r) => r.url.startsWith(API_QR));
    });

    it('el dueño ve la sección del QR, que se pide con su sesión', () => {
      montarCon({ id: 7, nombreRol: 'EMPRENDEDOR' });
      expect(html().querySelector('.detalle-qr')).not.toBeNull();
      const req = http.expectOne(`${API_QR}/emprendimiento/1`);
      expect(req.request.method).toBe('GET');
      req.flush({ token: TOKEN_QR });
    });

    it('el administrador ve la sección del QR', () => {
      montarCon({ id: 1, nombreRol: 'ADMINISTRADOR' });
      expect(html().querySelector('.detalle-qr')).not.toBeNull();
      http.expectOne(`${API_QR}/emprendimiento/1`).flush({ token: TOKEN_QR });
    });

    it('con perfil local pero sin token no muestra el QR', () => {
      http.expectOne(URL_PUBLICO).flush(emprendimiento());
      localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: 'EMPRENDEDOR' }));
      fixture = TestBed.createComponent(EmprendimientoDetailComponent);
      fixture.detectChanges();
      http.expectOne(URL_PUBLICO).flush(emprendimiento());
      fixture.detectChanges();
      expect(html().querySelector('.detalle-qr')).toBeNull();
    });
  });
});

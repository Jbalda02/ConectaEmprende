import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { EmprendimientoDetailComponent } from './emprendimiento-detail.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { IMAGEN_PRUEBA } from '../../../../testing/perfil-prueba';
import { environment } from '../../../../environments/environment';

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

  afterEach(() => http.verify());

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
});

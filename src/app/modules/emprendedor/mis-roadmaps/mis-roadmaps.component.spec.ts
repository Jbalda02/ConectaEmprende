import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MisRoadmapsComponent } from './mis-roadmaps.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { API_ROADMAP, misRoadmapsPrueba } from '../../../../testing/roadmap-prueba';

const URL = `${API_ROADMAP}/mis-roadmaps`;

describe('MisRoadmapsComponent (RF-16)', () => {
  let fixture: ComponentFixture<MisRoadmapsComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({
      imports: [MisRoadmapsComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MisRoadmapsComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.match((r) => r.url.endsWith('/foto')).forEach((r) =>
      r.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null }));
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra el avance global y cada emprendimiento con su avance, siguiente paso y enlace', () => {
    const req = http.expectOne(URL);
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    req.flush(misRoadmapsPrueba());
    fixture.detectChanges();

    expect(html().querySelector('.mis-roadmaps-global [role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50');
    const items = html().querySelectorAll('.mis-roadmaps-item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Roadmap base (sin IA)');
    expect(items[0].textContent).toContain('Siguiente paso: Activar el código QR');
    expect(items[0].querySelector('.mis-roadmaps-ver')?.getAttribute('href')).toBe('/emprendedor/roadmap/1');
    expect(items[1].querySelector('.mis-roadmaps-generar')?.getAttribute('href')).toBe('/emprendedor/roadmap/6');
  });

  it('sin emprendimientos lo explica', () => {
    http.expectOne(URL).flush({ avanceGlobal: { totalTareas: 0, completadas: 0, porcentaje: 0 }, emprendimientos: [] });
    fixture.detectChanges();
    expect(html().querySelector('.mis-roadmaps-vacio')).not.toBeNull();
    expect(html().querySelector('.mis-roadmaps-global')).toBeNull();
  });

  it('un error muestra un mensaje de negocio y permite reintentar', () => {
    http.expectOne(URL).flush(errorApi(500, 'ERROR_INTERNO', 'stack'), { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(html().querySelector('.mis-roadmaps-error')?.textContent).toContain('Ocurrió un problema en el servidor');
    (html().querySelector('.mis-roadmaps-error button') as HTMLButtonElement).click();
    http.expectOne(URL).flush(misRoadmapsPrueba());
    fixture.detectChanges();
    expect(html().querySelectorAll('.mis-roadmaps-item').length).toBe(2);
  });
});

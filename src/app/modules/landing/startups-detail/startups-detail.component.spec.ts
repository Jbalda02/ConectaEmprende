import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { StartupsDetailComponent } from './startups-detail.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';

describe('StartupsDetailComponent', () => {
  let component: StartupsDetailComponent;
  let fixture: ComponentFixture<StartupsDetailComponent>;
  let http: HttpTestingController;

  async function crear(id: string | null): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [StartupsDetailComponent],
      providers: [
        ...PROVEEDORES_PRUEBA_CON_INTERCEPTOR,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } } }
      ]
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StartupsDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    localStorage.clear();
    // Con sesión, la barra de navegación pide la miniatura de la foto (RF-01)
    http.match((r) => r.url.endsWith('/v1/usuarios/perfil/foto')).forEach((r) =>
      r.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null })
    );
    http.verify();
  });

  it('should create', async () => {
    await crear(null);
    expect(component).toBeTruthy();
    expect(component.error).toBeTrue();
  });

  it('usa el HttpClient raíz: la petición pasa por el backend de pruebas con el token del interceptor', async () => {
    localStorage.setItem('token', 'token-emprendedor');
    await crear('7');
    const peticion = http.expectOne(environment.api_url + environment.api_emprendimientos);
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-emprendedor');
    peticion.flush([]);
  });
});

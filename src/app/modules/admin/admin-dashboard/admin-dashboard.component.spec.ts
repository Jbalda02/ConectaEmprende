import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { AdminDashboardComponent } from './admin-dashboard.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';

describe('AdminDashboardComponent', () => {
  let component: AdminDashboardComponent;
  let fixture: ComponentFixture<AdminDashboardComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', 'token-admin');
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    http.match(() => true);
  });

  it('usa el HttpClient raíz: las peticiones pasan por el backend de pruebas y el authInterceptor', () => {
    const peticiones = http.match((req) => req.url.startsWith(environment.api_url));
    // forkJoin de métricas (7) + formularios de servicio y producto (2) + consumo de IA (1)
    expect(peticiones.length).toBe(10);
    for (const peticion of peticiones) {
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-admin');
    }
    expect(peticiones.map((p) => p.request.url)).toContain(
      `${environment.api_url}/v1/metricas-generales/emprendimientos/mas-vistos`
    );
    http.verify();
  });
});

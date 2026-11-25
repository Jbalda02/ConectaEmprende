import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { BlogCreateComponent } from './blog-create.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { environment } from '../../../../environments/environment';

describe('BlogCreateComponent', () => {
  let component: BlogCreateComponent;
  let fixture: ComponentFixture<BlogCreateComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', 'token-admin');
    await TestBed.configureTestingModule({
      imports: [BlogCreateComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BlogCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    http.expectOne(`${environment.api_url}${environment.api_blog}/tags`).flush([]);
  });

  it('carga las etiquetas con el HttpClient raíz y el token del interceptor', () => {
    const peticion = http.expectOne(`${environment.api_url}${environment.api_blog}/tags`);
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-admin');
    peticion.flush([{ idTag: 1, nombre: 'Innovación' }]);
    expect(component.tags.length).toBe(1);
  });
});

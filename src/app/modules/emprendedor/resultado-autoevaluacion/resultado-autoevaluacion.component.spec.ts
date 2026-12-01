import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ResultadoAutoevaluacionComponent } from './resultado-autoevaluacion.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { resultadoPrueba } from '../../../../testing/autoevaluacion-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { environment } from '../../../../environments/environment';

const URL_RESULTADO = `${environment.api_url}/v1/autoevaluacion/25/resultado`;

describe('ResultadoAutoevaluacionComponent (RF-08, T4.6)', () => {
  let fixture: ComponentFixture<ResultadoAutoevaluacionComponent>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  async function montar(id = '25', rol = 'EMPRENDEDOR'): Promise<void> {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: rol }));
    await TestBed.configureTestingModule({
      imports: [ResultadoAutoevaluacionComponent],
      providers: [
        ...PROVEEDORES_PRUEBA_CON_INTERCEPTOR,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ idAutoevaluacion: id }) } } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(ResultadoAutoevaluacionComponent);
    fixture.detectChanges();
  }

  afterEach(() => {
    // La barra de navegación pide la foto del perfil cuando hay sesión
    http.match((r) => r.url.endsWith('/foto')).forEach((r) =>
      r.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null }));
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('pide el resultado con la sesión y muestra etapa, promedio, umbral y canal', async () => {
    await montar();
    const req = http.expectOne(URL_RESULTADO);
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    req.flush(resultadoPrueba());
    fixture.detectChanges();
    expect(html().querySelector('.resultado-etapa')?.textContent).toContain('Crítica');
    expect(html().querySelector('.resultado-promedio')?.textContent).toContain('1,67');
    expect(html().querySelector('.resultado-umbral')?.textContent).toContain('2,0');
    expect(html().querySelector('.resultado-canal')?.textContent).toContain('Código QR');
    expect(html().querySelector('.resultado-recomendacion')?.textContent).toContain('3');
  });

  it('dibuja una barra accesible por dimensión, con el valor en texto y las brechas marcadas', async () => {
    await montar();
    http.expectOne(URL_RESULTADO).flush(resultadoPrueba());
    fixture.detectChanges();
    const barras = Array.from(html().querySelectorAll<HTMLElement>('.resultado-dimension [role="progressbar"]'));
    expect(barras.length).toBe(3);
    expect(barras[0].getAttribute('aria-valuenow')).toBe('1');
    expect(barras[0].getAttribute('aria-valuemax')).toBe('5');
    expect(barras[0].getAttribute('aria-label')).toBe('Tiempo de atención: 1 de 5, brecha');
    expect((barras[1].firstElementChild as HTMLElement).style.width).toBe('60%');
    expect(html().querySelectorAll('.resultado-brecha').length).toBe(2);
    const brechas = Array.from(html().querySelectorAll('.resultado-brechas li')).map((li) => li.textContent?.trim());
    expect(brechas).toEqual(['Tiempo de atención: 1 de 5', 'Precio: 1 de 5']);
  });

  it('sin valoración de origen lo explica y muestra solo las respuestas', async () => {
    await montar();
    http.expectOne(URL_RESULTADO).flush(resultadoPrueba({
      valoracionOrigen: null, etapa: null, dimensiones: [], brechas: [], recomendacion: null
    }));
    fixture.detectChanges();
    expect(html().querySelector('.resultado-sin-origen')).not.toBeNull();
    expect(html().querySelector('[role="progressbar"]')).toBeNull();
    expect(html().textContent).toContain('Atención al cliente');
  });

  it('403: muestra el message del backend', async () => {
    await montar();
    http.expectOne(URL_RESULTADO).flush(
      errorApi(403, 'ACCESO_DENEGADO', 'No tienes permiso para ver esta autoevaluación'), { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();
    expect(html().querySelector('.resultado-error')?.textContent).toContain('No tienes permiso para ver esta autoevaluación');
  });

  it('404: avisa que no existe', async () => {
    await montar();
    http.expectOne(URL_RESULTADO).flush(
      errorApi(404, 'RECURSO_NO_ENCONTRADO', 'Autoevaluación no encontrada'), { status: 404, statusText: 'Not Found' }
    );
    fixture.detectChanges();
    expect(html().querySelector('.resultado-error')?.textContent).toContain('Autoevaluación no encontrada');
  });

  it('401: cierra la sesión y va al login', async () => {
    await montar();
    http.expectOne(URL_RESULTADO).flush(errorApi(401, 'NO_AUTENTICADO', 'x'), { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], jasmine.objectContaining({
      state: { aviso: 'Inicia sesión para ver el resultado de la autoevaluación.', tipoAviso: 'advertencia' }
    }));
  });

  it('con un id inválido no llama al backend', async () => {
    await montar('abc');
    http.expectNone((r) => r.url.includes('/v1/autoevaluacion'));
    fixture.detectChanges();
    expect(html().querySelector('.resultado-error')?.textContent).toContain('no es válido');
  });

  it('el administrador vuelve a la lista de autoevaluaciones', async () => {
    await montar('25', 'ADMINISTRADOR');
    http.expectOne(URL_RESULTADO).flush(resultadoPrueba());
    fixture.detectChanges();
    expect(html().querySelector('main a')?.getAttribute('href')).toBe('/admin/autoevaluacion');
  });
});

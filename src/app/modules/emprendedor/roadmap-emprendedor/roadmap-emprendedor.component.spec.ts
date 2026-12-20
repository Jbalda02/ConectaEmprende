import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { RoadmapEmprendedorComponent, calcularAvance } from './roadmap-emprendedor.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import {
  API_ROADMAP,
  MENSAJE_CONTINGENCIA_ROADMAP,
  roadmapHeredadoPrueba,
  roadmapPrueba,
  tareaPrueba
} from '../../../../testing/roadmap-prueba';

const URL_ROADMAP = `${API_ROADMAP}/emprendimiento/1`;

describe('RoadmapEmprendedorComponent (RF-12 a RF-17)', () => {
  let fixture: ComponentFixture<RoadmapEmprendedorComponent>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  async function montar(id = '1'): Promise<void> {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({
      imports: [RoadmapEmprendedorComponent],
      providers: [
        ...PROVEEDORES_PRUEBA_CON_INTERCEPTOR,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(RoadmapEmprendedorComponent);
    fixture.detectChanges();
  }

  async function montarCon(cuerpo = roadmapPrueba()): Promise<void> {
    await montar();
    http.expectOne(URL_ROADMAP).flush(cuerpo);
    fixture.detectChanges();
  }

  afterEach(() => {
    // Las pruebas de funciones puras no montan el componente: sin TestBed no hay controlador HTTP
    if (!http) {
      localStorage.clear();
      return;
    }
    http.match((r) => r.url.endsWith('/foto')).forEach((r) =>
      r.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null }));
    http.verify();
    // Sin esto, una prueba pura que corra después vería el controlador de la prueba anterior
    http = undefined as unknown as HttpTestingController;
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function boton(selector: string): HTMLButtonElement {
    const b = html().querySelector<HTMLButtonElement>(selector);
    expect(b).withContext(selector).not.toBeNull();
    return b as HTMLButtonElement;
  }

  function tareas(): HTMLElement[] {
    return Array.from(html().querySelectorAll<HTMLElement>('.roadmap-tarea'));
  }

  it('pide el roadmap con la sesión y muestra fases, tareas, origen y avance global y por fase', async () => {
    await montar();
    const req = http.expectOne(URL_ROADMAP);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    req.flush(roadmapPrueba());
    fixture.detectChanges();

    expect(html().querySelector('h1')?.textContent).toContain('Cafetería artesanal del puerto');
    expect(html().querySelector('.roadmap-origen')?.textContent).toContain('Generado con IA');
    expect(html().querySelectorAll('.roadmap-fase').length).toBe(2);
    expect(tareas().length).toBe(4);
    const barras = Array.from(html().querySelectorAll<HTMLElement>('[role="progressbar"]'));
    expect(barras.length).toBe(3);
    expect(barras[0].getAttribute('aria-valuenow')).toBe('50');
    expect(html().querySelector('.roadmap-porcentaje')?.textContent).toContain('2 de 4 tareas');
    expect(html().querySelector('.roadmap-avance')?.textContent).toContain('Siguiente paso: Definir el cliente ideal');
    expect(html().querySelector('.roadmap-degradado')).toBeNull();
  });

  it('respuesta degradada (RF-15): indica "Roadmap base (sin IA)" y muestra el mensaje de contingencia', async () => {
    await montarCon(roadmapPrueba({ origen: 'PLANTILLA', degradado: true, mensajeContingencia: MENSAJE_CONTINGENCIA_ROADMAP }));
    expect(html().querySelector('.roadmap-origen')?.textContent).toContain('Roadmap base (sin IA)');
    expect(html().querySelector('.roadmap-degradado')?.textContent).toContain(MENSAJE_CONTINGENCIA_ROADMAP);
  });

  it('sin proveedor configurado (PLANTILLA no degradado) también lo indica, sin aviso de falla', async () => {
    await montarCon(roadmapPrueba({ origen: 'PLANTILLA', degradado: false }));
    expect(html().querySelector('.roadmap-origen')?.textContent).toContain('Roadmap base (sin IA)');
    expect(html().querySelector('.roadmap-degradado')).toBeNull();
  });

  it('sin roadmap (404) ofrece generarlo; muestra la carga mientras genera y luego el roadmap', async () => {
    await montar();
    http.expectOne(URL_ROADMAP).flush(errorApi(404, 'RECURSO_NO_ENCONTRADO', 'El emprendimiento aún no tiene roadmap'),
      { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-vacio')).not.toBeNull();

    boton('.roadmap-generar').click();
    fixture.detectChanges();
    const req = http.expectOne(`${URL_ROADMAP}/generar`);
    expect(req.request.method).toBe('POST');
    expect(html().querySelector('.roadmap-generando')?.textContent).toContain('Estamos preparando tu roadmap');
    expect(html().querySelector('.roadmap-vacio')).toBeNull();

    req.flush(roadmapPrueba({ version: 1 }), { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-generando')).toBeNull();
    expect(html().querySelectorAll('.roadmap-fase').length).toBe(2);
    expect(html().querySelector('.roadmap-aviso')?.textContent).toContain('Tu roadmap está listo');
  });

  it('si al generar ya existía uno (409) vuelve a pedir el vigente', async () => {
    await montar();
    http.expectOne(URL_ROADMAP).flush(errorApi(404, 'RECURSO_NO_ENCONTRADO', 'x'), { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    boton('.roadmap-generar').click();
    http.expectOne(`${URL_ROADMAP}/generar`).flush(errorApi(409, 'CONFLICTO', 'Ya tiene roadmap'), { status: 409, statusText: 'Conflict' });
    http.expectOne(URL_ROADMAP).flush(roadmapPrueba());
    fixture.detectChanges();
    expect(html().querySelectorAll('.roadmap-fase').length).toBe(2);
  });

  it('sin consentimiento (403 CONSENTIMIENTO_REQUERIDO que llega a la pantalla) muestra el mensaje del backend', async () => {
    await montar();
    http.expectOne(URL_ROADMAP).flush(errorApi(404, 'RECURSO_NO_ENCONTRADO', 'x'), { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    boton('.roadmap-generar').click();
    http.expectOne(`${URL_ROADMAP}/generar`).flush(
      errorApi(403, 'CONSENTIMIENTO_REQUERIDO', 'Para usar las funciones de inteligencia artificial, el emprendedor debe aceptar el consentimiento.'),
      { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-error-generacion')?.textContent).toContain('debe aceptar el consentimiento');
    expect(html().querySelector('.roadmap-generar')).not.toBeNull();
  });

  it('regenerar (RF-14) pide confirmación; al cancelar no envía nada', async () => {
    await montarCon();
    boton('.roadmap-regenerar').click();
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-confirmacion')?.textContent).toContain('las tareas manuales que marcaste');
    http.expectNone(`${URL_ROADMAP}/regenerar`);
    boton('.roadmap-cancelar').click();
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-confirmacion')).toBeNull();
    http.expectNone(`${URL_ROADMAP}/regenerar`);
  });

  it('al confirmar regenera y muestra la versión nueva', async () => {
    await montarCon();
    boton('.roadmap-regenerar').click();
    fixture.detectChanges();
    boton('.roadmap-confirmar').click();
    fixture.detectChanges();
    const req = http.expectOne(`${URL_ROADMAP}/regenerar`);
    expect(req.request.method).toBe('POST');
    expect(html().querySelector('.roadmap-generando')).not.toBeNull();
    req.flush(roadmapPrueba({ version: 3 }), { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-aviso')?.textContent).toContain('versión 3');
  });

  it('una falla inesperada al regenerar deja visible el roadmap anterior con un mensaje de negocio', async () => {
    await montarCon();
    fixture.componentInstance.confirmarRegeneracion();
    http.expectOne(`${URL_ROADMAP}/regenerar`).flush(errorApi(500, 'ERROR_INTERNO', 'java.lang.NullPointerException'),
      { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    const error = html().querySelector('.roadmap-error-generacion')?.textContent ?? '';
    expect(error).toContain('Ocurrió un problema en el servidor');
    expect(error).not.toContain('java');
    expect(html().querySelectorAll('.roadmap-fase').length).toBe(2);
  });

  it('las tareas manuales se marcan con PATCH y el avance se recalcula; los hitos no tienen casilla', async () => {
    await montarCon();
    const casillas = html().querySelectorAll<HTMLButtonElement>('.roadmap-marcar');
    // Solo las dos manuales (201 y 202); los hitos (200 y 203) los cierra el sistema
    expect(casillas.length).toBe(2);
    expect(tareas()[0].querySelector('.roadmap-marcar')).toBeNull();
    expect(tareas()[0].querySelector('.roadmap-hito')?.textContent).toContain('Automática');

    const casilla = tareas()[1].querySelector<HTMLButtonElement>('.roadmap-marcar')!;
    expect(casilla.getAttribute('aria-checked')).toBe('false');
    casilla.click();
    const req = http.expectOne(`${API_ROADMAP}/tareas/201/estado`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estado: 'COMPLETADA' });
    req.flush(tareaPrueba({ id: 201, orden: 2, estado: 'COMPLETADA', completadaPor: 'EMPRENDEDOR', fechaCompletada: '2026-12-01T17:00:00Z' }));
    fixture.detectChanges();

    expect(tareas()[1].querySelector('.roadmap-marcar')?.getAttribute('aria-checked')).toBe('true');
    expect(html().querySelector('.roadmap-porcentaje')?.textContent).toContain('3 de 4 tareas');
    expect(html().querySelector('.roadmap-porcentaje')?.textContent).toContain('75 %');
    // La siguiente tarea pasa a la fase 2 (el hito pendiente)
    expect(fixture.componentInstance.roadmap?.faseActual?.nombre).toBe('Validación');
    expect(fixture.componentInstance.roadmap?.siguienteTarea?.id).toBe(203);
  });

  it('desmarcar una tarea manual envía PENDIENTE', async () => {
    await montarCon();
    tareas()[2].querySelector<HTMLButtonElement>('.roadmap-marcar')!.click();
    const req = http.expectOne(`${API_ROADMAP}/tareas/202/estado`);
    expect(req.request.body).toEqual({ estado: 'PENDIENTE' });
    req.flush(tareaPrueba({ id: 202, orden: 1, estado: 'PENDIENTE' }));
  });

  it('409 TAREA_AUTOMATICA se muestra junto a la tarea', async () => {
    await montarCon();
    tareas()[1].querySelector<HTMLButtonElement>('.roadmap-marcar')!.click();
    http.expectOne(`${API_ROADMAP}/tareas/201/estado`).flush(
      errorApi(409, 'TAREA_AUTOMATICA', 'Esta tarea se completa automáticamente cuando se cumple el hito'),
      { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(tareas()[1].querySelector('.roadmap-error-tarea')?.textContent).toContain('se completa automáticamente');
  });

  it('retroalimentación (RF-17): "Útil" y "No aplica" con aria-pressed; pulsar la activa la quita', async () => {
    await montarCon();
    const util = tareas()[2].querySelector<HTMLButtonElement>('.roadmap-util')!;
    expect(util.getAttribute('aria-pressed')).toBe('true');
    util.click();
    let req = http.expectOne(`${API_ROADMAP}/tareas/202/retroalimentacion`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ valor: null });
    req.flush(tareaPrueba({ id: 202, orden: 1, estado: 'COMPLETADA', retroalimentacion: null }));
    fixture.detectChanges();

    // También en las tareas de hito
    tareas()[0].querySelector<HTMLButtonElement>('.roadmap-no-aplica')!.click();
    req = http.expectOne(`${API_ROADMAP}/tareas/200/retroalimentacion`);
    expect(req.request.body).toEqual({ valor: 'NO_APLICA' });
    req.flush({ ...roadmapPrueba().fases[0].tareas[0], retroalimentacion: 'NO_APLICA' });
    fixture.detectChanges();
    expect(tareas()[0].querySelector('.roadmap-no-aplica')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('roadmap heredado: sin casillas ni retroalimentación, con "Actualizar roadmap" que regenera', async () => {
    await montarCon(roadmapHeredadoPrueba());
    expect(html().querySelector('.roadmap-heredado')).not.toBeNull();
    expect(html().querySelector('.roadmap-marcar')).toBeNull();
    expect(html().querySelector('.roadmap-retro')).toBeNull();
    expect(html().querySelector('.roadmap-regenerar')).toBeNull();
    boton('.roadmap-actualizar').click();
    http.expectOne(`${URL_ROADMAP}/regenerar`).flush(roadmapPrueba({ version: 1 }), { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-heredado')).toBeNull();
  });

  it('403 de un emprendimiento ajeno muestra el mensaje del backend', async () => {
    await montar();
    http.expectOne(URL_ROADMAP).flush(errorApi(403, 'ACCESO_DENEGADO', 'No tienes permiso para acceder al roadmap de este emprendimiento'),
      { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(html().querySelector('.roadmap-error')?.textContent).toContain('No tienes permiso para acceder al roadmap');
  });

  it('401 cierra la sesión y lleva al login', async () => {
    await montar();
    http.expectOne(URL_ROADMAP).flush(errorApi(401, 'SESION_EXPIRADA', 'Tu sesión expiró. Inicia sesión nuevamente.'),
      { status: 401, statusText: 'Unauthorized' });
    expect(navigate).toHaveBeenCalledWith(['/login'], jasmine.objectContaining({ state: jasmine.objectContaining({ aviso: 'Tu sesión expiró. Inicia sesión nuevamente.' }) }));
  });

  it('un id inválido no pide nada', async () => {
    await montar('abc');
    http.expectNone((r) => !r.url.endsWith('/foto'));
    expect(html().querySelector('.roadmap-error')?.textContent).toContain('no es válido');
  });

  it('fases desplegables: al cargar solo la fase actual está abierta; la cabecera la abre y la cierra', async () => {
    await montarCon();
    const cabeceras = Array.from(html().querySelectorAll<HTMLButtonElement>('.roadmap-fase-cabecera'));
    expect(cabeceras.length).toBe(2);
    expect(cabeceras[0].getAttribute('aria-expanded')).toBe('true');
    expect(cabeceras[1].getAttribute('aria-expanded')).toBe('false');
    const cuerpo2 = html().querySelector<HTMLElement>('#' + cabeceras[1].getAttribute('aria-controls'))!;
    expect(cuerpo2.getAttribute('aria-hidden')).toBe('true');
    // Las tareas de la fase cerrada siguen en la página, ocultas
    expect(cuerpo2.querySelectorAll('.roadmap-tarea').length).toBe(2);
    expect(getComputedStyle(cuerpo2.querySelector('.fase-contenido')!).visibility).toBe('hidden');

    cabeceras[1].click();
    fixture.detectChanges();
    expect(cabeceras[1].getAttribute('aria-expanded')).toBe('true');
    expect(cuerpo2.getAttribute('aria-hidden')).toBeNull();
    cabeceras[0].click();
    fixture.detectChanges();
    expect(cabeceras[0].getAttribute('aria-expanded')).toBe('false');
  });

  it('"Expandir todas" y "Contraer todas" abren y cierran todas las fases', async () => {
    await montarCon();
    const alternar = boton('.roadmap-expandir');
    expect(alternar.textContent).toContain('Expandir todas');
    alternar.click();
    fixture.detectChanges();
    const abiertas = () => Array.from(html().querySelectorAll('.roadmap-fase-cabecera'))
      .filter((c) => c.getAttribute('aria-expanded') === 'true').length;
    expect(abiertas()).toBe(2);
    expect(alternar.textContent).toContain('Contraer todas');
    alternar.click();
    fixture.detectChanges();
    expect(abiertas()).toBe(0);
  });

  it('el camino en serpiente muestra las fases con su avance y, al pulsar una, la abre', async () => {
    await montarCon();
    const caminos = html().querySelectorAll('app-roadmap-camino');
    // Uno vertical (pantallas grandes) y uno horizontal (celular)
    expect(caminos.length).toBe(2);
    const fase2 = Array.from(html().querySelectorAll<HTMLButtonElement>('app-roadmap-camino button.camino-boton'))
      .find((b) => b.getAttribute('aria-label')?.includes('fase 2'))!;
    expect(fase2.getAttribute('aria-label')).toContain('Validación, 50 % completado');
    fase2.click();
    fixture.detectChanges();
    expect(html().querySelectorAll('.roadmap-fase-cabecera')[1].getAttribute('aria-expanded')).toBe('true');
    // El camino no agrega barras de progreso: siguen siendo la global y una por fase
    expect(html().querySelectorAll('[role="progressbar"]').length).toBe(3);
  });

  it('calcularAvance redondea a un decimal como el backend', () => {
    const t = (estado: 'PENDIENTE' | 'COMPLETADA') => tareaPrueba({ estado });
    expect(calcularAvance([t('COMPLETADA'), t('PENDIENTE'), t('PENDIENTE')]).porcentaje).toBe(33.3);
    expect(calcularAvance([]).porcentaje).toBe(0);
  });
});

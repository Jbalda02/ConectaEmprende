import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { AsistenteComponent } from './asistente.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { authInterceptor } from '../../../core/interceptors/auth.interceptor';
import { consentimientoIaInterceptor } from '../../../core/interceptors/consentimiento-ia.interceptor';
import { errorApi } from '../../../../testing/qr-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { ESTADO_ACEPTADO } from '../../../../testing/consentimiento-prueba';
import {
  API_ASISTENTE,
  MENSAJE_CONTINGENCIA_ASISTENTE,
  PREGUNTAS_PRUEBA,
  conversacionPrueba,
  conversacionesPrueba,
  respuestaEnvioPrueba,
  usoPrueba
} from '../../../../testing/roadmap-prueba';
import { environment } from '../../../../environments/environment';
import { ConversacionResumen, UsoAsistente } from '../../../core/types/asistente.types';
import { EstadoConsentimiento } from '../../../core/types/consentimiento-ia.types';

const URL_ESTADO = `${environment.api_url}/v1/consentimiento-ia/estado`;
const URL_MENSAJES = `${API_ASISTENTE}/mensajes`;
const URL_CONVERSACIONES = `${API_ASISTENTE}/conversaciones`;
const URL_USO = `${API_ASISTENTE}/uso`;

describe('AsistenteComponent (RF-18 a RF-22)', () => {
  let fixture: ComponentFixture<AsistenteComponent>;
  let http: HttpTestingController;
  let abrirDialogo: jasmine.Spy;

  interface Opciones {
    conversaciones?: ConversacionResumen[];
    estado?: EstadoConsentimiento;
    uso?: UsoAsistente;
  }

  async function montar(opciones: Opciones = {}): Promise<void> {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 7, nombreRol: 'EMPRENDEDOR' }));
    abrirDialogo = jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(ESTADO_ACEPTADO) });
    await TestBed.configureTestingModule({
      imports: [AsistenteComponent],
      providers: [
        // Los mismos interceptores de app.config.ts: token y consentimiento de IA (RF-38)
        provideHttpClient(withInterceptors([authInterceptor, consentimientoIaInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: { open: abrirDialogo } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AsistenteComponent);
    fixture.detectChanges();

    http.expectOne(URL_ESTADO).flush(opciones.estado ?? ESTADO_ACEPTADO);
    http.expectOne(`${API_ASISTENTE}/preguntas-sugeridas`).flush(PREGUNTAS_PRUEBA);
    http.expectOne(URL_USO).flush(opciones.uso ?? usoPrueba());
    http.expectOne(URL_CONVERSACIONES).flush(opciones.conversaciones ?? []);
    fixture.detectChanges();
  }

  afterEach(() => {
    http.match((r) => r.url.endsWith('/foto')).forEach((r) =>
      r.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null }));
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function entrada(): HTMLTextAreaElement {
    return html().querySelector('.asistente-entrada') as HTMLTextAreaElement;
  }

  async function escribir(texto: string): Promise<void> {
    const area = entrada();
    area.value = texto;
    area.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function presionarEnter(shift = false): KeyboardEvent {
    const evento = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: shift, cancelable: true, bubbles: true });
    entrada().dispatchEvent(evento);
    fixture.detectChanges();
    return evento;
  }

  function responderHistorial(): void {
    http.expectOne(URL_CONVERSACIONES).flush(conversacionesPrueba());
  }

  it('sin conversaciones muestra las preguntas sugeridas y el uso restante', async () => {
    await montar();
    const sugeridas = Array.from(html().querySelectorAll('.asistente-sugerida')).map((b) => b.textContent?.trim());
    expect(sugeridas).toEqual(PREGUNTAS_PRUEBA.map((p) => p.texto));
    expect(html().querySelector('.asistente-uso')?.textContent).toContain('Te quedan 25 mensajes de 30');
  });

  it('pulsar una pregunta sugerida la envía; muestra "escribiendo…" y luego la respuesta', async () => {
    await montar();
    (html().querySelector('.asistente-sugerida') as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = http.expectOne(URL_MENSAJES);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ mensaje: '¿Cómo van mis visualizaciones?', idConversacion: null, idEmprendimiento: null });
    expect(html().querySelector('.asistente-escribiendo')?.textContent).toContain('escribiendo');
    expect(html().querySelector('.asistente-mensaje-usuario')?.textContent).toContain('¿Cómo van mis visualizaciones?');

    req.flush(respuestaEnvioPrueba(), { status: 201, statusText: 'Created' });
    responderHistorial();
    fixture.detectChanges();
    expect(html().querySelector('.asistente-escribiendo')).toBeNull();
    expect(html().querySelector('.asistente-mensaje-respuesta')?.textContent).toContain('Llevas 161 visualizaciones.');
    expect(html().querySelector('.asistente-uso')?.textContent).toContain('Te quedan 24');
    expect(html().querySelector('.asistente-sugeridas')).toBeNull();
  });

  it('Enter envía y el siguiente mensaje sigue la misma conversación; Shift+Enter no envía', async () => {
    await montar();
    await escribir('Hola');
    const conShift = presionarEnter(true);
    expect(conShift.defaultPrevented).toBeFalse();
    http.expectNone(URL_MENSAJES);

    const evento = presionarEnter();
    expect(evento.defaultPrevented).toBeTrue();
    http.expectOne(URL_MENSAJES).flush(respuestaEnvioPrueba({}, 'Hola'), { status: 201, statusText: 'Created' });
    responderHistorial();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(entrada().value).toBe('');

    await escribir('  ¿Y mis valoraciones?  ');
    presionarEnter();
    const segundo = http.expectOne(URL_MENSAJES);
    expect(segundo.request.body).toEqual({ mensaje: '¿Y mis valoraciones?', idConversacion: 5, idEmprendimiento: null });
    segundo.flush(respuestaEnvioPrueba({}, '¿Y mis valoraciones?'), { status: 201, statusText: 'Created' });
    responderHistorial();
  });

  it('no envía mensajes vacíos', async () => {
    await montar();
    await escribir('   ');
    presionarEnter();
    http.expectNone(URL_MENSAJES);
    expect((html().querySelector('.asistente-enviar') as HTMLButtonElement).disabled).toBeTrue();
  });

  it('retoma la conversación más reciente (RF-20) y la continúa con su emprendimiento', async () => {
    await montar({ conversaciones: conversacionesPrueba() });
    http.expectOne(`${URL_CONVERSACIONES}/5/mensajes`).flush(conversacionPrueba());
    fixture.detectChanges();
    expect(html().querySelectorAll('.asistente-mensaje').length).toBe(2);
    expect(html().querySelector('.asistente-conversacion')?.getAttribute('aria-current')).toBe('true');

    await escribir('¿Y la semana pasada?');
    presionarEnter();
    expect(http.expectOne(URL_MENSAJES).request.body).toEqual({ mensaje: '¿Y la semana pasada?', idConversacion: 5, idEmprendimiento: 3 });
  });

  it('"Nueva conversación" vacía el chat y el siguiente envío crea otra', async () => {
    await montar({ conversaciones: conversacionesPrueba() });
    http.expectOne(`${URL_CONVERSACIONES}/5/mensajes`).flush(conversacionPrueba());
    fixture.detectChanges();
    (html().querySelector('.asistente-nueva') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(html().querySelectorAll('.asistente-mensaje').length).toBe(0);
    expect(html().querySelector('.asistente-sugeridas')).not.toBeNull();
    await escribir('Otra pregunta');
    presionarEnter();
    expect(http.expectOne(URL_MENSAJES).request.body.idConversacion).toBeNull();
  });

  it('el contenido del modelo se muestra como texto plano, sin interpretar HTML', async () => {
    await montar();
    await escribir('Hola');
    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(respuestaEnvioPrueba({
      respuesta: {
        id: 42, rol: 'ASISTENTE', contenido: '<img src=x onerror="alert(1)"><b>negrita</b>', fecha: '2026-12-01T15:02:14Z',
        origen: 'IA', degradado: false
      }
    }), { status: 201, statusText: 'Created' });
    responderHistorial();
    fixture.detectChanges();
    const burbuja = html().querySelector('.asistente-mensaje-respuesta') as HTMLElement;
    expect(burbuja.querySelector('img, b')).toBeNull();
    expect(burbuja.textContent).toContain('<b>negrita</b>');
  });

  it('respuesta degradada (RF-15): marca el mensaje y muestra el aviso de contingencia', async () => {
    await montar();
    await escribir('Hola');
    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(respuestaEnvioPrueba({
      respuesta: { id: 42, rol: 'ASISTENTE', contenido: 'Respuesta básica', fecha: '2026-12-01T15:02:14Z', origen: 'PLANTILLA', degradado: true },
      mensajeContingencia: MENSAJE_CONTINGENCIA_ASISTENTE
    }), { status: 201, statusText: 'Created' });
    responderHistorial();
    fixture.detectChanges();
    expect(html().querySelector('.asistente-degradado')?.textContent).toContain('Respuesta básica (sin IA)');
    expect(html().querySelector('.asistente-contingencia')?.textContent).toContain(MENSAJE_CONTINGENCIA_ASISTENTE);
  });

  it('límite alcanzado (429, RF-21): muestra el mensaje, consulta el uso y bloquea el envío', async () => {
    await montar();
    await escribir('Hola');
    presionarEnter();
    const mensaje = 'Alcanzaste el límite de 30 mensajes al asistente en 24 horas.';
    http.expectOne(URL_MENSAJES).flush(errorApi(429, 'LIMITE_ASISTENTE_ALCANZADO', mensaje), { status: 429, statusText: 'Too Many Requests' });
    http.expectOne(URL_USO).flush(usoPrueba({ usados: 30, restantes: 0 }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(html().querySelector('.asistente-error')?.textContent).toContain(mensaje);
    expect(html().querySelector('.asistente-limite')?.textContent).toContain('Podrás volver a escribir');
    expect(entrada().disabled).toBeTrue();
    expect((html().querySelector('.asistente-enviar') as HTMLButtonElement).disabled).toBeTrue();
    // El texto no se pierde
    expect(entrada().value).toBe('Hola');
    expect(html().querySelectorAll('.asistente-mensaje').length).toBe(0);
  });

  it('con el límite ya alcanzado al abrir, no deja escribir', async () => {
    await montar({ uso: usoPrueba({ usados: 30, restantes: 0 }) });
    expect(html().querySelector('.asistente-limite')).not.toBeNull();
    expect(entrada().disabled).toBeTrue();
  });

  it('sin consentimiento (RF-38): en vez del cuadro de texto ofrece revisarlo; al aceptar habilita el chat', async () => {
    await montar({ estado: { ...ESTADO_ACEPTADO, vigente: false, estado: 'SIN_REGISTRO', requiereDecision: true } });
    expect(html().querySelector('.asistente-consentimiento')).not.toBeNull();
    expect(html().querySelector('.asistente-form')).toBeNull();
    (html().querySelector('.asistente-revisar-consentimiento') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(abrirDialogo).toHaveBeenCalled();
    expect(html().querySelector('.asistente-consentimiento')).toBeNull();
    expect(html().querySelector('.asistente-form')).not.toBeNull();
  });

  it('403 CONSENTIMIENTO_REQUERIDO al enviar: el interceptor pide el consentimiento y repite el envío', async () => {
    await montar();
    await escribir('Hola');
    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(
      errorApi(403, 'CONSENTIMIENTO_REQUERIDO', 'Debes aceptar el consentimiento'), { status: 403, statusText: 'Forbidden' });
    expect(abrirDialogo).toHaveBeenCalledTimes(1);
    http.expectOne(URL_MENSAJES).flush(respuestaEnvioPrueba({}, 'Hola'), { status: 201, statusText: 'Created' });
    responderHistorial();
    fixture.detectChanges();
    expect(html().querySelector('.asistente-mensaje-respuesta')).not.toBeNull();
  });

  it('si no acepta el consentimiento, muestra el mensaje y el acceso para revisarlo', async () => {
    await montar();
    abrirDialogo.and.returnValue({ afterClosed: () => of({ ...ESTADO_ACEPTADO, vigente: false, estado: 'RECHAZADO' }) });
    await escribir('Hola');
    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(
      errorApi(403, 'CONSENTIMIENTO_REQUERIDO', 'Debes aceptar el consentimiento'), { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(html().querySelector('.asistente-error')?.textContent).toContain('Debes aceptar el consentimiento');
    expect(html().querySelector('.asistente-consentimiento')).not.toBeNull();
  });

  it('un 400 muestra el mensaje del backend y un 500 un mensaje genérico', async () => {
    await montar();
    await escribir('Hola');
    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(errorApi(400, 'DATOS_INVALIDOS', 'El mensaje no puede superar 1000 caracteres'),
      { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(html().querySelector('.asistente-error')?.textContent).toContain('no puede superar 1000');

    presionarEnter();
    http.expectOne(URL_MENSAJES).flush(errorApi(500, 'ERROR_INTERNO', 'NullPointerException'), { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(html().querySelector('.asistente-error')?.textContent).toContain('Ocurrió un problema en el servidor');
  });
});

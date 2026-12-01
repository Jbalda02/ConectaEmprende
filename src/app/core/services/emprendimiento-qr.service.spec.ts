import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  EmprendimientoQrService,
  leerToDataUrl,
  MENSAJE_QR_NO_DISPONIBLE,
  MENSAJE_QR_NO_EXISTE,
  mensajeErrorQrGestion,
  mensajeErrorQrVisitante
} from './emprendimiento-qr.service';
import { API_QR, MENSAJE_410_ESCANEO, MENSAJE_410_NO_PUBLICADO, TOKEN_QR, errorApi } from '../../../testing/qr-prueba';
import { MENSAJE_SIN_CONEXION } from '../utils/api-error.util';

function errorHttp(status: number, cuerpo: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: cuerpo });
}

describe('EmprendimientoQrService', () => {
  let servicio: EmprendimientoQrService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(EmprendimientoQrService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide el token del QR del emprendimiento (GET /v1/qr/emprendimiento/{id})', () => {
    let token = '';
    servicio.obtenerToken(5).subscribe((r) => (token = r.token));
    const req = http.expectOne(`${API_QR}/emprendimiento/5`);
    expect(req.request.method).toBe('GET');
    req.flush({ token: TOKEN_QR });
    expect(token).toBe(TOKEN_QR);
  });

  it('resuelve un token codificándolo en la URL (GET /v1/qr/{token})', () => {
    let id = 0;
    servicio.resolverToken('a/b c').subscribe((r) => (id = r.idEmprendimiento));
    const req = http.expectOne(`${API_QR}/a%2Fb%20c`);
    expect(req.request.method).toBe('GET');
    req.flush({ idEmprendimiento: 5 });
    expect(id).toBe(5);
  });

  it('regenera el QR (POST /v1/qr/emprendimiento/{id}/regenerar)', () => {
    servicio.regenerar(5).subscribe();
    const req = http.expectOne(`${API_QR}/emprendimiento/5/regenerar`);
    expect(req.request.method).toBe('POST');
    req.flush({ token: 'nuevo' });
  });

  it('el enlace del QR usa el origen real del navegador y la ruta /valoracion/qr/{token}', () => {
    expect(servicio.obtenerEnlace('x y')).toBe(`${location.origin}/valoracion/qr/x%20y`);
  });

  it('genera la imagen PNG del QR en el navegador, sin salir a la red', async () => {
    const png = await servicio.generarImagen(TOKEN_QR, 200);
    expect(png.startsWith('data:image/png;base64,')).toBeTrue();
  });

  describe('carga de qrcode (CommonJS) con export con nombre o solo default', () => {
    const falsa = (texto: string) => Promise.resolve(`data:image/png;base64,${texto}`);

    it('acepta el export con nombre (webpack, Karma)', () => {
      expect(leerToDataUrl({ toDataURL: falsa })).toBe(falsa);
    });

    it('acepta solo `default` (chunk de esbuild en producción)', () => {
      expect(leerToDataUrl({ default: { toDataURL: falsa } })).toBe(falsa);
    });

    it('si no hay toDataURL lanza un error claro', () => {
      expect(() => leerToDataUrl({ default: {} })).toThrowError('La librería qrcode no expone toDataURL');
      expect(() => leerToDataUrl(undefined)).toThrowError('La librería qrcode no expone toDataURL');
    });

    it('genera el PNG real cuando el módulo llega solo como default', async () => {
      const real = (await import('qrcode')) as unknown as { toDataURL: unknown };
      spyOn(servicio, 'cargarQrcode').and.resolveTo({ default: { toDataURL: real.toDataURL } });
      const png = await servicio.generarImagen(TOKEN_QR, 200);
      expect(png.startsWith('data:image/png;base64,')).toBeTrue();
    });

    it('si el módulo no trae toDataURL, generarImagen se rechaza', async () => {
      spyOn(servicio, 'cargarQrcode').and.resolveTo({ default: {} });
      await expectAsync(servicio.generarImagen(TOKEN_QR, 200)).toBeRejectedWithError(/toDataURL/);
    });
  });

  it('genera el PDF imprimible con jsPDF cargado de forma diferida (también si llega como default)', async () => {
    const real = await servicio.cargarJsPdf();
    spyOn(servicio, 'cargarJsPdf').and.resolveTo({ default: real });
    const pdf = await servicio.generarPdf(TOKEN_QR, 'Cafeteria del Puerto');
    expect(pdf.type).toBe('application/pdf');
    const contenido = new TextDecoder('latin1').decode(await pdf.arrayBuffer());
    expect(contenido).toContain('Escanea para valorar');
    expect(contenido).toContain(`/valoracion/qr/${TOKEN_QR}`);
    // La imagen del QR (1024 px) va comprimida: el PDF no pesa megas
    expect(pdf.size).toBeLessThan(200_000);
  });

  it('traduce los errores del dueño y del visitante a mensajes de negocio', () => {
    expect(mensajeErrorQrGestion(errorHttp(0))).toBe(MENSAJE_SIN_CONEXION);
    expect(mensajeErrorQrGestion(errorHttp(403, errorApi(403, 'ACCESO_DENEGADO', 'x')))).toContain('No tienes permiso');
    expect(mensajeErrorQrGestion(errorHttp(410))).toContain('no está disponible');
    expect(mensajeErrorQrGestion(errorHttp(410, errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_NO_PUBLICADO))))
      .toBe(MENSAJE_410_NO_PUBLICADO);
    expect(mensajeErrorQrGestion(errorHttp(500, 'java.lang.NullPointerException'))).not.toContain('java');
    expect(mensajeErrorQrVisitante(errorHttp(410))).toBe(MENSAJE_QR_NO_DISPONIBLE);
    expect(mensajeErrorQrVisitante(errorHttp(410, errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_ESCANEO))))
      .toBe(MENSAJE_410_ESCANEO);
    // Token regenerado o inexistente: 404 RECURSO_NO_ENCONTRADO "Código QR no encontrado"
    expect(mensajeErrorQrVisitante(errorHttp(404, errorApi(404, 'RECURSO_NO_ENCONTRADO', 'Código QR no encontrado'))))
      .toBe(MENSAJE_QR_NO_EXISTE);
    expect(MENSAJE_QR_NO_EXISTE).toContain('ya no es válido');
  });
});

describe('EmprendimientoQrService en SSR', () => {
  it('no genera el QR ni arma el enlace en el servidor', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PLATFORM_ID, useValue: 'server' }]
    });
    const servicio = TestBed.inject(EmprendimientoQrService);
    expect(servicio.obtenerEnlace(TOKEN_QR)).toBe('');
    await expectAsync(servicio.generarImagen(TOKEN_QR, 200)).toBeRejected();
  });
});

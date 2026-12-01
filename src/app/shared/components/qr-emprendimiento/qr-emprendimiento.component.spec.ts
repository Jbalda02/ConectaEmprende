import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { QrEmprendimientoComponent } from './qr-emprendimiento.component';
import { EmprendimientoQrService } from '../../../core/services/emprendimiento-qr.service';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { API_QR, MENSAJE_410_NO_PUBLICADO, TOKEN_QR, TOKEN_QR_NUEVO, errorApi, esperarHasta } from '../../../../testing/qr-prueba';

describe('QrEmprendimientoComponent', () => {
  let fixture: ComponentFixture<QrEmprendimientoComponent>;
  let componente: QrEmprendimientoComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', 'jwt-de-prueba');
    await TestBed.configureTestingModule({
      imports: [QrEmprendimientoComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(QrEmprendimientoComponent);
    componente = fixture.componentInstance;
    fixture.componentRef.setInput('emprendimientoId', 5);
    fixture.componentRef.setInput('nombre', 'Café Ñandú');
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function estable(): Promise<void> {
    await fixture.whenStable();
    await esperarHasta(() => !componente.cargando && !componente.regenerando);
    fixture.detectChanges();
  }

  async function cargarQr(): Promise<void> {
    const req = http.expectOne(`${API_QR}/emprendimiento/5`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-de-prueba');
    req.flush({ token: TOKEN_QR });
    await estable();
  }

  it('pide el token con la sesión y muestra la imagen y el enlace del QR', async () => {
    await cargarQr();
    const img = html().querySelector('.qr-imagen') as HTMLImageElement;
    expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(html().querySelector('.qr-enlace')?.getAttribute('href')).toContain(`/valoracion/qr/${TOKEN_QR}`);
  });

  it('descarga el QR en PNG con el nombre del emprendimiento', async () => {
    await cargarQr();
    let descargado: HTMLAnchorElement | null = null;
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      descargado = this;
    });
    await componente.descargar();
    expect(descargado).not.toBeNull();
    expect(descargado!.download).toBe('QR_Cafe_Nandu.png');
    expect(descargado!.href).toMatch(/^data:image\/png;base64,/);
  });

  it('descarga el PDF imprimible (A4 o carta) generado en el navegador', async () => {
    await cargarQr();
    const descargas: HTMLAnchorElement[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      descargas.push(this);
    });
    const generar = spyOn(TestBed.inject(EmprendimientoQrService), 'generarPdf').and.callThrough();
    componente.cambiarTamanoPdf('letter');
    await componente.descargarPdf();
    expect(generar).toHaveBeenCalledWith(TOKEN_QR, 'Café Ñandú', 'letter');
    expect(descargas.length).toBe(1);
    expect(descargas[0].download).toBe('QR_Cafe_Nandu.pdf');
    expect(descargas[0].href).toMatch(/^blob:/);
    expect(componente.error).toBe('');
  });

  it('si el PDF falla muestra un error claro', async () => {
    await cargarQr();
    spyOn(TestBed.inject(EmprendimientoQrService), 'generarPdf').and.rejectWith(new Error('x'));
    await componente.descargarPdf();
    fixture.detectChanges();
    expect(html().querySelector('.qr-error')?.textContent).toContain('No se pudo generar el PDF');
  });

  it('regenerar pide confirmación y avisa que el QR impreso dejará de funcionar', async () => {
    await cargarQr();
    (html().querySelector('.qr-regenerar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(html().querySelector('.qr-confirmacion')?.textContent).toContain('dejará de funcionar');
    http.expectNone(`${API_QR}/emprendimiento/5/regenerar`);

    (html().querySelector('.qr-cancelar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(html().querySelector('.qr-confirmacion')).toBeNull();
    http.expectNone(`${API_QR}/emprendimiento/5/regenerar`);
  });

  it('al confirmar, regenera y muestra el QR nuevo', async () => {
    await cargarQr();
    (html().querySelector('.qr-regenerar') as HTMLButtonElement).click();
    fixture.detectChanges();
    (html().querySelector('.qr-confirmar') as HTMLButtonElement).click();
    const req = http.expectOne(`${API_QR}/emprendimiento/5/regenerar`);
    expect(req.request.method).toBe('POST');
    req.flush({ token: TOKEN_QR_NUEVO });
    await estable();
    expect(html().querySelector('.qr-enlace')?.getAttribute('href')).toContain(`/valoracion/qr/${TOKEN_QR_NUEVO}`);
    expect(html().querySelector('.qr-aviso')?.textContent).toContain('El anterior ya no funciona');
  });

  it('si la regeneración falla muestra el error y conserva el QR actual', async () => {
    await cargarQr();
    componente.pedirRegeneracion();
    componente.confirmarRegeneracion();
    http.expectOne(`${API_QR}/emprendimiento/5/regenerar`)
      .flush(errorApi(403, 'ACCESO_DENEGADO', 'No tienes permiso'), { status: 403, statusText: 'Forbidden' });
    await estable();
    expect(html().querySelector('.qr-error')?.textContent).toContain('No tienes permiso');
    expect(html().querySelector('.qr-enlace')?.getAttribute('href')).toContain(TOKEN_QR);
  });

  it('410 QR_NO_DISPONIBLE: muestra el message, no ofrece la descarga y permite reintentar', async () => {
    http.expectOne(`${API_QR}/emprendimiento/5`)
      .flush(errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_NO_PUBLICADO), { status: 410, statusText: 'Gone' });
    await estable();
    expect(html().querySelector('.qr-error')?.textContent?.trim()).toBe(MENSAJE_410_NO_PUBLICADO);
    expect(html().querySelector('.qr-imagen')).toBeNull();
    expect(html().querySelector('.qr-descargar')).toBeNull();
    (html().querySelector('.qr-reintentar') as HTMLButtonElement).click();
    http.expectOne(`${API_QR}/emprendimiento/5`).flush({ token: TOKEN_QR });
    await estable();
    expect(html().querySelector('.qr-imagen')).not.toBeNull();
  });
});

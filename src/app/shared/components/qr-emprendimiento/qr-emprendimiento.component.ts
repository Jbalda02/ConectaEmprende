import { Component, Inject, Input, OnChanges, OnDestroy, PLATFORM_ID, SimpleChanges } from '@angular/core';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Subscription } from 'rxjs';
import { EmprendimientoQrService, mensajeErrorQrGestion } from '../../../core/services/emprendimiento-qr.service';
import { TamanoPaginaQr } from '../../../core/utils/qr-pdf.util';

/** Ancho en px del PNG que se descarga para imprimir (RF-09) */
const ANCHO_IMPRESION = 1024;
/** Ancho en px de la imagen que se muestra en pantalla */
const ANCHO_PANTALLA = 320;

/**
 * Código QR de valoración de un emprendimiento para su dueño o un administrador (RF-06, RF-09):
 * lo muestra, lo descarga en PNG imprimible y permite regenerarlo con confirmación.
 * El token solo se pide en el navegador: en SSR no hay sesión ni URL pública.
 */
@Component({
  selector: 'app-qr-emprendimiento',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qr-emprendimiento.component.html'
})
export class QrEmprendimientoComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) emprendimientoId!: number;
  /** Nombre del emprendimiento, para el nombre del archivo descargado */
  @Input() nombre = '';

  cargando = false;
  imagen = '';
  enlace = '';
  error = '';
  aviso = '';
  confirmandoRegeneracion = false;
  regenerando = false;
  descargando = false;
  descargandoPdf = false;
  /** Tamaño de página del PDF imprimible */
  tamanoPdf: TamanoPaginaQr = 'a4';

  private token = '';
  private peticion?: Subscription;

  constructor(
    private qrService: EmprendimientoQrService,
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['emprendimientoId'] && isPlatformBrowser(this.platformId)) {
      this.cargar();
    }
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  cargar(): void {
    this.peticion?.unsubscribe();
    this.cargando = true;
    this.error = '';
    this.aviso = '';
    this.imagen = '';
    this.token = '';
    this.peticion = this.qrService.obtenerToken(this.emprendimientoId).subscribe({
      next: ({ token }) => this.mostrar(token),
      error: (err) => {
        this.error = mensajeErrorQrGestion(err);
        this.cargando = false;
      }
    });
  }

  async descargar(): Promise<void> {
    if (!this.token || this.descargando) {
      return;
    }
    this.descargando = true;
    this.error = '';
    try {
      const png = await this.qrService.generarImagen(this.token, ANCHO_IMPRESION);
      this.guardarArchivo(png, `QR_${this.nombreArchivo()}.png`);
    } catch {
      this.error = 'No se pudo generar el archivo del código QR. Inténtalo de nuevo.';
    } finally {
      this.descargando = false;
    }
  }

  /** PDF imprimible (RF-09): nombre, "Escanea para valorar", el QR grande y la URL */
  async descargarPdf(): Promise<void> {
    if (!this.token || this.descargandoPdf) {
      return;
    }
    this.descargandoPdf = true;
    this.error = '';
    let url = '';
    try {
      const pdf = await this.qrService.generarPdf(this.token, this.nombre, this.tamanoPdf);
      url = URL.createObjectURL(pdf);
      this.guardarArchivo(url, `QR_${this.nombreArchivo()}.pdf`);
    } catch {
      this.error = 'No se pudo generar el PDF del código QR. Inténtalo de nuevo.';
    } finally {
      if (url) {
        // Se libera después del clic: algunos navegadores leen el blob de forma asíncrona
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      this.descargandoPdf = false;
    }
  }

  cambiarTamanoPdf(valor: string): void {
    this.tamanoPdf = valor === 'letter' ? 'letter' : 'a4';
  }

  pedirRegeneracion(): void {
    this.aviso = '';
    this.error = '';
    this.confirmandoRegeneracion = true;
  }

  cancelarRegeneracion(): void {
    this.confirmandoRegeneracion = false;
  }

  confirmarRegeneracion(): void {
    if (this.regenerando) {
      return;
    }
    this.regenerando = true;
    this.error = '';
    this.peticion?.unsubscribe();
    this.peticion = this.qrService.regenerar(this.emprendimientoId).subscribe({
      next: ({ token }) => {
        this.regenerando = false;
        this.confirmandoRegeneracion = false;
        this.aviso = 'Se generó un nuevo código QR. El anterior ya no funciona: descarga e imprime este.';
        this.mostrar(token);
      },
      error: (err) => {
        this.regenerando = false;
        this.confirmandoRegeneracion = false;
        this.error = mensajeErrorQrGestion(err);
      }
    });
  }

  private async mostrar(token: string): Promise<void> {
    this.token = token;
    this.enlace = this.qrService.obtenerEnlace(token);
    this.cargando = true;
    try {
      const imagen = await this.qrService.generarImagen(token, ANCHO_PANTALLA);
      // Si mientras tanto se regeneró, no se pisa la imagen del token nuevo
      if (this.token === token) {
        this.imagen = imagen;
      }
    } catch {
      this.imagen = '';
      this.error = 'No se pudo generar la imagen del código QR. Recarga la página e inténtalo de nuevo.';
    } finally {
      if (this.token === token) {
        this.cargando = false;
      }
    }
  }

  private guardarArchivo(href: string, nombreArchivo: string): void {
    const enlace = this.document.createElement('a');
    enlace.href = href;
    enlace.download = nombreArchivo;
    this.document.body.appendChild(enlace);
    enlace.click();
    this.document.body.removeChild(enlace);
  }

  private nombreArchivo(): string {
    const limpio = (this.nombre || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .substring(0, 50);
    return limpio || `emprendimiento_${this.emprendimientoId}`;
  }
}

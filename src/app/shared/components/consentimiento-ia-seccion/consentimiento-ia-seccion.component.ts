import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs/operators';
import { ConsentimientoIaService } from '../../../core/services/consentimiento-ia.service';
import { SolicitudConsentimientoIaService } from '../../../core/services/solicitud-consentimiento-ia.service';
import {
  EstadoConsentimiento,
  EstadoConsentimientoIa,
  NOMBRES_ALCANCE_IA,
  RegistroConsentimiento
} from '../../../core/types/consentimiento-ia.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { MensajeConfirmacionComponent } from '../../../modules/shared/components/mensaje-confirmacion/mensaje-confirmacion.component';

interface DescripcionEstado {
  titulo: string;
  detalle: string;
  clase: string;
}

const DESCRIPCIONES: Record<EstadoConsentimientoIa, DescripcionEstado> = {
  SIN_REGISTRO: {
    titulo: 'Sin decidir',
    detalle: 'Aún no decides si las funciones de inteligencia artificial pueden usar tus datos.',
    clase: 'border-gray-300 bg-gray-50 text-gray-800'
  },
  ACEPTADO: {
    titulo: 'Funciones de IA activadas',
    detalle: 'Aceptaste el consentimiento vigente. Puedes revocarlo cuando quieras.',
    clase: 'border-green-200 bg-green-50 text-green-800'
  },
  VERSION_ANTERIOR: {
    titulo: 'Hay una versión nueva del consentimiento',
    detalle: 'Aceptaste una versión anterior. Revisa la nueva para seguir usando las funciones de IA.',
    clase: 'border-amber-300 bg-amber-50 text-amber-900'
  },
  RECHAZADO: {
    titulo: 'Funciones de IA desactivadas',
    detalle: 'No aceptaste el consentimiento. Puedes activarlas cuando quieras.',
    clase: 'border-gray-300 bg-gray-50 text-gray-800'
  },
  REVOCADO: {
    titulo: 'Funciones de IA desactivadas',
    detalle: 'Revocaste tu consentimiento. Los roadmaps ya generados se conservan.',
    clase: 'border-gray-300 bg-gray-50 text-gray-800'
  }
};

const NOMBRES_RESULTADO: Record<RegistroConsentimiento['resultado'], string> = {
  ACEPTADO: 'Aceptado',
  RECHAZADO: 'Rechazado',
  REVOCADO: 'Revocado'
};

/**
 * Consentimiento de IA en el perfil del emprendedor (RF-38): estado, activar, revocar e historial.
 */
@Component({
  selector: 'app-consentimiento-ia-seccion',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './consentimiento-ia-seccion.component.html'
})
export class ConsentimientoIaSeccionComponent implements OnInit {
  estado: EstadoConsentimiento | null = null;
  cargando = false;
  procesando = false;
  error: string | null = null;
  historial: RegistroConsentimiento[] | null = null;
  mostrarHistorial = false;
  cargandoHistorial = false;
  errorHistorial: string | null = null;

  constructor(
    private consentimientoService: ConsentimientoIaService,
    private solicitud: SolicitudConsentimientoIaService,
    private dialog: MatDialog,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get descripcion(): DescripcionEstado | null {
    return this.estado ? DESCRIPCIONES[this.estado.estado] ?? null : null;
  }

  get alcanceTexto(): string {
    return (this.estado?.alcance ?? []).map((a) => NOMBRES_ALCANCE_IA[a] ?? a).join(', ');
  }

  get puedeRevocar(): boolean {
    return this.estado?.estado === 'ACEPTADO' || this.estado?.estado === 'VERSION_ANTERIOR';
  }

  get textoActivar(): string {
    switch (this.estado?.estado) {
      case 'VERSION_ANTERIOR':
        return 'Revisar la versión nueva';
      case 'SIN_REGISTRO':
        return 'Revisar y decidir';
      default:
        return 'Activar funciones de IA';
    }
  }

  resultado(registro: RegistroConsentimiento): string {
    return NOMBRES_RESULTADO[registro.resultado] ?? registro.resultado;
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.cargarEstado();
    }
  }

  cargarEstado(): void {
    this.cargando = true;
    this.error = null;
    this.consentimientoService
      .obtenerEstado()
      .pipe(finalize(() => (this.cargando = false)))
      .subscribe({
        next: (estado) => (this.estado = estado),
        error: (err) => (this.error = this.mensajeError(err, 'No se pudo consultar tu consentimiento.'))
      });
  }

  activar(): void {
    if (this.procesando) {
      return;
    }
    this.solicitud.solicitar().subscribe((estado) => {
      if (estado) {
        this.estado = estado;
        this.historial = null;
        if (this.mostrarHistorial) {
          this.cargarHistorial();
        }
      }
    });
  }

  revocar(): void {
    if (this.procesando) {
      return;
    }
    this.dialog
      .open(MensajeConfirmacionComponent, {
        width: '420px',
        maxWidth: '95vw',
        data: {
          type: 'confirm',
          title: 'Revocar consentimiento',
          subtitle:
            'Las funciones de inteligencia artificial dejarán de usar tus datos. Los roadmaps ya generados se conservan. ¿Quieres continuar?'
        }
      })
      .afterClosed()
      .subscribe((confirmado) => {
        if (!confirmado) {
          return;
        }
        this.procesando = true;
        this.error = null;
        this.consentimientoService
          .revocar()
          .pipe(finalize(() => (this.procesando = false)))
          .subscribe({
            next: (estado) => {
              this.estado = estado;
              this.historial = null;
              if (this.mostrarHistorial) {
                this.cargarHistorial();
              }
            },
            error: (err) => (this.error = this.mensajeError(err, 'No se pudo revocar el consentimiento.'))
          });
      });
  }

  alternarHistorial(): void {
    this.mostrarHistorial = !this.mostrarHistorial;
    if (this.mostrarHistorial && this.historial === null) {
      this.cargarHistorial();
    }
  }

  private cargarHistorial(): void {
    this.cargandoHistorial = true;
    this.errorHistorial = null;
    this.consentimientoService
      .obtenerHistorial()
      .pipe(finalize(() => (this.cargandoHistorial = false)))
      .subscribe({
        next: (historial) => (this.historial = historial ?? []),
        error: (err) => (this.errorHistorial = this.mensajeError(err, 'No se pudo cargar el historial.'))
      });
  }

  private mensajeError(err: unknown, porDefecto: string): string {
    const error = leerErrorApi(err);
    if (error.status === 0 || error.status >= 500) {
      return mensajeErrorInesperado(error);
    }
    return error.message ?? porDefecto;
  }
}

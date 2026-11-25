import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap } from 'rxjs/operators';
import { AuthService } from '../../modules/auth/auth.service';
import {
  ConsentimientoIaDialogComponent,
  ConsentimientoIaDialogData
} from '../../shared/components/consentimiento-ia-dialog/consentimiento-ia-dialog.component';
import { EstadoConsentimiento } from '../types/consentimiento-ia.types';
import { ConsentimientoIaService } from './consentimiento-ia.service';

/**
 * Pide el consentimiento de IA con el diálogo (RF-38). Lo usan las pantallas antes de abrir una
 * función de IA y el consentimientoIaInterceptor ante un 403 CONSENTIMIENTO_REQUERIDO.
 */
@Injectable({
  providedIn: 'root'
})
export class SolicitudConsentimientoIaService {
  /** Si dos peticiones fallan a la vez se muestra un solo diálogo */
  private enCurso: Observable<EstadoConsentimiento | null> | null = null;

  constructor(
    private dialog: MatDialog,
    private authService: AuthService,
    private consentimientoService: ConsentimientoIaService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  /** Solo el emprendedor da el consentimiento sobre sus datos, y solo en el navegador */
  puedeSolicitar(): boolean {
    return isPlatformBrowser(this.platformId) && this.authService.getPerfilLocal()?.nombreRol === 'EMPRENDEDOR';
  }

  /** Abre el diálogo; emite el estado registrado o null si se cerró sin decidir */
  solicitar(motivo?: string | null): Observable<EstadoConsentimiento | null> {
    if (!this.puedeSolicitar()) {
      return of(null);
    }
    if (!this.enCurso) {
      const data: ConsentimientoIaDialogData = { motivo: motivo ?? null };
      this.enCurso = this.dialog
        .open<ConsentimientoIaDialogComponent, ConsentimientoIaDialogData, EstadoConsentimiento | null>(
          ConsentimientoIaDialogComponent,
          {
            data,
            width: '640px',
            maxWidth: '95vw',
            disableClose: true,
            autoFocus: 'dialog',
            ariaLabelledBy: 'consentimiento-ia-titulo'
          }
        )
        .afterClosed()
        .pipe(
          map((estado) => estado ?? null),
          finalize(() => (this.enCurso = null)),
          shareReplay(1)
        );
    }
    return this.enCurso;
  }

  /**
   * Flujo previo a una función de IA: consulta el estado y, si no está vigente, muestra el diálogo.
   * Emite true solo si al final hay un consentimiento vigente.
   */
  asegurarConsentimiento(): Observable<boolean> {
    if (!this.puedeSolicitar()) {
      return of(false);
    }
    return this.consentimientoService.obtenerEstado().pipe(
      switchMap((estado) => (estado.vigente ? of(estado) : this.solicitar())),
      map((estado) => !!estado?.vigente),
      catchError(() => of(false))
    );
  }
}

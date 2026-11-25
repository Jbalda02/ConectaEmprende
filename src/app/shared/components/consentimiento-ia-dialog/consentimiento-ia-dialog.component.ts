import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs/operators';
import { ConsentimientoIaService } from '../../../core/services/consentimiento-ia.service';
import {
  AlcanceIa,
  CODIGO_VERSION_DESACTUALIZADA,
  DocumentoConsentimientoIa,
  EstadoConsentimiento,
  NOMBRES_ALCANCE_IA
} from '../../../core/types/consentimiento-ia.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

export interface ConsentimientoIaDialogData {
  /** Por qué se pide (p. ej. el `message` del 403 CONSENTIMIENTO_REQUERIDO) */
  motivo?: string | null;
}

/**
 * Consentimiento informado para IA (RF-38): muestra el documento vigente completo (texto, versión,
 * alcance y datos que se envían y que no) y registra "Acepto" o "No acepto" con esa versión.
 * Se cierra con el estado nuevo, o con null si no se pudo cargar o registrar la decisión.
 */
@Component({
  selector: 'app-consentimiento-ia-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule],
  templateUrl: './consentimiento-ia-dialog.component.html'
})
export class ConsentimientoIaDialogComponent implements OnInit {
  documento: DocumentoConsentimientoIa | null = null;
  cargando = false;
  enviando = false;
  error: string | null = null;
  /** El texto cambió mientras el usuario lo leía (409) */
  avisoVersion: string | null = null;

  constructor(
    private dialogRef: MatDialogRef<ConsentimientoIaDialogComponent, EstadoConsentimiento | null>,
    private consentimientoService: ConsentimientoIaService,
    @Inject(MAT_DIALOG_DATA) public data: ConsentimientoIaDialogData | null
  ) {}

  ngOnInit(): void {
    this.cargarDocumento();
  }

  nombreAlcance(alcance: AlcanceIa): string {
    return NOMBRES_ALCANCE_IA[alcance] ?? alcance;
  }

  cargarDocumento(): void {
    this.cargando = true;
    this.error = null;
    this.consentimientoService
      .obtenerDocumento()
      .pipe(finalize(() => (this.cargando = false)))
      .subscribe({
        next: (documento) => (this.documento = documento),
        error: (err) => {
          const error = leerErrorApi(err);
          this.error =
            error.status === 0 || error.status >= 500
              ? mensajeErrorInesperado(error)
              : error.message ?? 'No se pudo cargar el documento de consentimiento.';
        }
      });
  }

  decidir(aceptado: boolean): void {
    if (!this.documento || this.enviando) {
      return;
    }
    this.enviando = true;
    this.error = null;
    this.consentimientoService
      .decidir(this.documento.version, aceptado)
      .pipe(finalize(() => (this.enviando = false)))
      .subscribe({
        next: (estado) => this.dialogRef.close(estado),
        error: (err) => {
          const error = leerErrorApi(err);
          if (error.codigo === CODIGO_VERSION_DESACTUALIZADA) {
            this.avisoVersion =
              error.message ?? 'El documento se actualizó. Revisa la versión nueva antes de decidir.';
            this.documento = null;
            this.cargarDocumento();
            return;
          }
          this.error =
            error.status === 0 || error.status >= 500
              ? mensajeErrorInesperado(error)
              : error.message ?? 'No se pudo registrar tu decisión. Inténtalo de nuevo.';
        }
      });
  }

  cerrar(): void {
    this.dialogRef.close(null);
  }
}

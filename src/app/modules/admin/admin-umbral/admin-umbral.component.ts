import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { NavbarAdminComponent } from '../../../layout/navbar-admin/navbar-admin.component';
import { AutoevaluacionResultadoService } from '../../../core/services/autoevaluacion-resultado.service';
import {
  UMBRAL_MAXIMO,
  UMBRAL_MINIMO,
  UMBRAL_PASO,
  UmbralAutoevaluacion
} from '../../../core/types/autoevaluacion.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

/** El umbral admite un solo decimal (2.5 sí, 2.55 no). docs/api/autoevaluacion.md, sección 3 */
export const unDecimal: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = control.value;
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  return /^\d+(\.\d)?$/.test(String(valor).trim()) ? null : { unDecimal: true };
};

/**
 * Umbral que dispara la solicitud de autoevaluación (RF-11b, T4.8): se pide cuando el promedio en
 * estrellas de una valoración es MENOR que el umbral. Solo ADMINISTRADOR (RoleGuard; el backend lo
 * vuelve a validar). Contrato: docs/api/autoevaluacion.md, sección 3.
 */
@Component({
  selector: 'app-admin-umbral',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, NavbarAdminComponent],
  templateUrl: './admin-umbral.component.html'
})
export class AdminUmbralComponent implements OnInit {
  minimo = UMBRAL_MINIMO;
  maximo = UMBRAL_MAXIMO;
  paso = UMBRAL_PASO;

  actual: UmbralAutoevaluacion | null = null;
  cargando = false;
  guardando = false;
  errorCarga = '';
  errorGuardar = '';
  /** Error del backend para el campo `umbral` (`errores[].campo = "umbral"`) */
  errorServidorUmbral = '';
  aviso = '';

  readonly form = this.fb.group({
    umbral: [null as number | null, [Validators.required, Validators.min(UMBRAL_MINIMO), Validators.max(UMBRAL_MAXIMO), unDecimal]]
  });

  constructor(
    private fb: FormBuilder,
    private servicio: AutoevaluacionResultadoService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    // Con sesión solo en el navegador: en SSR no hay token
    if (isPlatformBrowser(this.platformId)) {
      this.cargar();
    }
  }

  get umbral() {
    return this.form.controls.umbral;
  }

  get mensajeUmbral(): string {
    const c = this.umbral;
    if (this.errorServidorUmbral) {
      return this.errorServidorUmbral;
    }
    if (!c.touched && !c.dirty) {
      return '';
    }
    if (c.hasError('required')) {
      return 'El umbral es obligatorio';
    }
    if (c.hasError('min') || c.hasError('max')) {
      return `El umbral debe estar entre ${this.formatear(this.minimo)} y ${this.formatear(this.maximo)}`;
    }
    if (c.hasError('unDecimal')) {
      return 'El umbral admite un solo decimal';
    }
    return '';
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.servicio.obtenerUmbral().pipe(finalize(() => (this.cargando = false))).subscribe({
      next: (umbral) => this.aplicar(umbral),
      error: (err) => (this.errorCarga = this.mensajeError(err))
    });
  }

  guardar(): void {
    this.aviso = '';
    this.errorGuardar = '';
    this.errorServidorUmbral = '';
    this.form.markAllAsTouched();
    if (this.form.invalid || this.guardando) {
      return;
    }
    const valor = Math.round(Number(this.umbral.value) * 10) / 10;
    this.guardando = true;
    this.servicio.actualizarUmbral(valor).pipe(finalize(() => (this.guardando = false))).subscribe({
      next: (umbral) => {
        this.aplicar(umbral);
        this.aviso = `Umbral actualizado a ${this.formatear(umbral.umbral)}. Se aplica a las valoraciones que lleguen desde ahora.`;
      },
      error: (err) => {
        const api = leerErrorApi(err);
        const errores = (err as { error?: { errores?: { campo: string | null; mensaje: string }[] } })?.error?.errores;
        const delCampo = Array.isArray(errores) ? errores.find((e) => e?.campo === 'umbral')?.mensaje : undefined;
        if (api.status === 400 && (delCampo || api.message)) {
          this.errorServidorUmbral = delCampo ?? api.message ?? '';
          return;
        }
        this.errorGuardar = this.mensajeError(err);
      }
    });
  }

  formatear(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) {
      return '-';
    }
    return valor.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  limpiarErrorServidor(): void {
    this.errorServidorUmbral = '';
  }

  private aplicar(umbral: UmbralAutoevaluacion): void {
    this.actual = umbral;
    // El GET trae el dominio vigente; si faltara, se usa el del contrato
    this.minimo = Number.isFinite(umbral.minimo) ? umbral.minimo : UMBRAL_MINIMO;
    this.maximo = Number.isFinite(umbral.maximo) ? umbral.maximo : UMBRAL_MAXIMO;
    this.paso = Number.isFinite(umbral.paso) && umbral.paso > 0 ? umbral.paso : UMBRAL_PASO;
    this.umbral.setValidators([Validators.required, Validators.min(this.minimo), Validators.max(this.maximo), unDecimal]);
    this.form.reset({ umbral: umbral.umbral });
  }

  private mensajeError(err: unknown): string {
    const api = leerErrorApi(err);
    if (api.status === 401) {
      return 'Tu sesión expiró. Inicia sesión nuevamente.';
    }
    if (api.status === 403) {
      return api.message ?? 'No tienes permiso para realizar esta acción.';
    }
    if (api.status >= 400 && api.status < 500 && api.message) {
      return api.message;
    }
    return mensajeErrorInesperado(api);
  }
}

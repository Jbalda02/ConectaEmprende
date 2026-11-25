import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { finalize } from 'rxjs/operators';
import { NavbarAdminComponent } from '../../../layout/navbar-admin/navbar-admin.component';
import { CatalogoService } from '../../../core/services/catalogo.service';
import {
  CATALOGO_DESCRIPCION_MAXIMA,
  CATALOGO_NOMBRE_MAXIMO,
  CATALOGO_ORDEN_MAXIMO,
  ElementoCatalogo,
  ElementoCatalogoRequest,
  TipoCatalogo
} from '../../../core/types/perfil.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { repartirErroresPorCampo } from '../../../core/utils/errores-campo.util';
import { MensajeConfirmacionComponent } from '../../shared/components/mensaje-confirmacion/mensaje-confirmacion.component';

type CampoCatalogo = 'nombre' | 'descripcion' | 'orden';

const REGLAS_CAMPOS_CATALOGO: ReadonlyArray<readonly [CampoCatalogo, RegExp]> = [
  ['descripcion', /descripci[óo]n/i],
  ['orden', /orden/i],
  ['nombre', /nombre/i]
];

interface DefinicionCatalogo {
  tipo: TipoCatalogo;
  nombre: string;
  singular: string;
  ayuda: string;
}

export const CATALOGOS: DefinicionCatalogo[] = [
  { tipo: 'sectores', nombre: 'Sectores', singular: 'sector', ayuda: 'Sector o industria del emprendimiento.' },
  { tipo: 'etapas', nombre: 'Etapas', singular: 'etapa', ayuda: 'Etapa en la que está el emprendimiento.' },
  { tipo: 'objetivos', nombre: 'Objetivos', singular: 'objetivo', ayuda: 'Objetivo principal del emprendedor a corto plazo.' }
];

/**
 * Administración de los catálogos del perfil de emprendedor (RF-02, T3.4): crear, editar,
 * activar o desactivar y eliminar. Solo ADMINISTRADOR (RoleGuard; el backend lo vuelve a validar).
 * Contrato: docs/api/catalogos.md
 */
@Component({
  selector: 'app-admin-catalogos',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, NavbarAdminComponent],
  templateUrl: './admin-catalogos.component.html'
})
export class AdminCatalogosComponent implements OnInit {
  readonly catalogos = CATALOGOS;
  readonly nombreMaximo = CATALOGO_NOMBRE_MAXIMO;
  readonly descripcionMaxima = CATALOGO_DESCRIPCION_MAXIMA;
  readonly ordenMaximo = CATALOGO_ORDEN_MAXIMO;

  actual: DefinicionCatalogo = CATALOGOS[0];
  elementos: ElementoCatalogo[] = [];
  cargando = false;
  error: string | null = null;
  aviso: string | null = null;

  /** null: formulario cerrado; 0: elemento nuevo; otro: id en edición */
  editandoId: number | null = null;
  guardando = false;
  errorFormulario: string | null = null;
  /** Elemento que no se pudo borrar porque lo usan perfiles (409) */
  conflicto: { elemento: ElementoCatalogo; mensaje: string } | null = null;
  procesandoId: number | null = null;

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(CATALOGO_NOMBRE_MAXIMO), Validators.pattern(/\S/)]],
    descripcion: ['', Validators.maxLength(CATALOGO_DESCRIPCION_MAXIMA)],
    orden: [0, [Validators.required, Validators.min(0), Validators.max(CATALOGO_ORDEN_MAXIMO), Validators.pattern(/^\d+$/)]],
    activo: [true]
  });

  constructor(
    private fb: FormBuilder,
    private catalogoService: CatalogoService,
    private dialog: MatDialog,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get formularioAbierto(): boolean {
    return this.editandoId !== null;
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.cargar();
    }
  }

  seleccionar(definicion: DefinicionCatalogo): void {
    if (definicion.tipo === this.actual.tipo) {
      return;
    }
    this.actual = definicion;
    this.cerrarFormulario();
    this.aviso = null;
    this.conflicto = null;
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = null;
    this.catalogoService
      .listar(this.actual.tipo, true)
      .pipe(finalize(() => (this.cargando = false)))
      .subscribe({
        next: (elementos) => (this.elementos = elementos ?? []),
        error: (err) => {
          this.elementos = [];
          this.error = this.mensajeError(err, `No se pudo cargar el catálogo de ${this.actual.nombre.toLowerCase()}.`);
        }
      });
  }

  nuevo(): void {
    this.aviso = null;
    this.conflicto = null;
    this.errorFormulario = null;
    const siguienteOrden = this.elementos.reduce((max, e) => Math.max(max, e.orden), 0) + 1;
    this.form.reset({ nombre: '', descripcion: '', orden: Math.min(siguienteOrden, CATALOGO_ORDEN_MAXIMO), activo: true });
    this.editandoId = 0;
  }

  editar(elemento: ElementoCatalogo): void {
    this.aviso = null;
    this.conflicto = null;
    this.errorFormulario = null;
    this.form.reset({
      nombre: elemento.nombre,
      descripcion: elemento.descripcion ?? '',
      orden: elemento.orden,
      activo: elemento.activo
    });
    this.editandoId = elemento.id;
  }

  cerrarFormulario(): void {
    this.editandoId = null;
    this.errorFormulario = null;
    this.form.reset({ nombre: '', descripcion: '', orden: 0, activo: true });
  }

  mensaje(campo: CampoCatalogo): string | null {
    const control = this.form.controls[campo];
    if (!control.invalid || !(control.touched || control.dirty)) {
      return null;
    }
    const e = control.errors ?? {};
    if (e['servidor']) {
      return e['servidor'];
    }
    if (e['required'] || (campo === 'nombre' && e['pattern'])) {
      return 'Este campo es obligatorio';
    }
    if (e['maxlength']) {
      return `Máximo ${e['maxlength'].requiredLength} caracteres`;
    }
    return `Ingresa un número entero entre 0 y ${CATALOGO_ORDEN_MAXIMO}`;
  }

  guardar(): void {
    if (this.guardando || this.editandoId === null) {
      return;
    }
    this.errorFormulario = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const cuerpo: ElementoCatalogoRequest = {
      nombre: v.nombre.trim(),
      descripcion: v.descripcion.trim() ? v.descripcion.trim() : null,
      orden: Number(v.orden),
      activo: v.activo
    };
    const esNuevo = this.editandoId === 0;
    const peticion = esNuevo
      ? this.catalogoService.crear(this.actual.tipo, cuerpo)
      : this.catalogoService.actualizar(this.actual.tipo, this.editandoId, cuerpo);

    this.guardando = true;
    peticion.pipe(finalize(() => (this.guardando = false))).subscribe({
      next: (elemento) => {
        this.aviso = esNuevo ? `Se creó "${elemento.nombre}".` : `Se guardaron los cambios de "${elemento.nombre}".`;
        this.cerrarFormulario();
        this.cargar();
      },
      error: (err) => this.manejarErrorFormulario(err)
    });
  }

  /** Activar o desactivar sin abrir el formulario (PUT completo con los demás valores iguales) */
  cambiarActivo(elemento: ElementoCatalogo, activo: boolean): void {
    if (this.procesandoId !== null) {
      return;
    }
    this.aviso = null;
    this.error = null;
    this.procesandoId = elemento.id;
    this.catalogoService
      .actualizar(this.actual.tipo, elemento.id, {
        nombre: elemento.nombre,
        descripcion: elemento.descripcion,
        orden: elemento.orden,
        activo
      })
      .pipe(finalize(() => (this.procesandoId = null)))
      .subscribe({
        next: (actualizado) => {
          this.conflicto = null;
          this.aviso = activo
            ? `"${actualizado.nombre}" vuelve a ofrecerse en el formulario de perfil.`
            : `"${actualizado.nombre}" ya no se ofrece en el formulario; los perfiles que lo tienen lo conservan.`;
          this.cargar();
        },
        error: (err) => (this.error = this.mensajeError(err, 'No se pudo cambiar el estado.'))
      });
  }

  eliminar(elemento: ElementoCatalogo): void {
    if (this.procesandoId !== null) {
      return;
    }
    this.dialog
      .open(MensajeConfirmacionComponent, {
        width: '420px',
        maxWidth: '95vw',
        data: {
          type: 'confirm',
          title: `Eliminar ${this.actual.singular}`,
          subtitle: `¿Eliminar "${elemento.nombre}"? Solo se puede eliminar si ningún perfil lo usa.`
        }
      })
      .afterClosed()
      .subscribe((confirmado) => {
        if (!confirmado) {
          return;
        }
        this.aviso = null;
        this.error = null;
        this.conflicto = null;
        this.procesandoId = elemento.id;
        this.catalogoService
          .eliminar(this.actual.tipo, elemento.id)
          .pipe(finalize(() => (this.procesandoId = null)))
          .subscribe({
            next: () => {
              this.aviso = `Se eliminó "${elemento.nombre}".`;
              this.cargar();
            },
            error: (err) => {
              const error = leerErrorApi(err);
              if (error.status === 409) {
                this.conflicto = {
                  elemento,
                  mensaje: error.message ?? 'No se puede eliminar porque lo usan perfiles. Desactívalo en su lugar.'
                };
                return;
              }
              this.error = this.mensajeError(err, 'No se pudo eliminar.');
            }
          });
      });
  }

  private manejarErrorFormulario(err: unknown): void {
    const error = leerErrorApi(err);
    if (error.status === 0 || error.status >= 500) {
      this.errorFormulario = mensajeErrorInesperado(error);
      return;
    }
    if ((error.status === 400 || error.status === 409) && error.message) {
      // 409: nombre repetido en el catálogo
      const reglas = error.status === 409 ? REGLAS_CAMPOS_CATALOGO.filter(([c]) => c === 'nombre') : REGLAS_CAMPOS_CATALOGO;
      const { porCampo, generales } = repartirErroresPorCampo(error.message, reglas);
      if (error.status === 409 && !porCampo.nombre && generales.length) {
        porCampo.nombre = generales.splice(0).join('. ');
      }
      for (const [campo, texto] of Object.entries(porCampo) as Array<[CampoCatalogo, string]>) {
        const control = this.form.controls[campo];
        control.setErrors({ ...(control.errors ?? {}), servidor: texto });
        control.markAsTouched();
      }
      this.errorFormulario = generales.length ? generales.join('. ') : null;
      return;
    }
    this.errorFormulario = error.message ?? 'No se pudo guardar. Inténtalo de nuevo.';
  }

  private mensajeError(err: unknown, porDefecto: string): string {
    const error = leerErrorApi(err);
    if (error.status === 0 || error.status >= 500) {
      return mensajeErrorInesperado(error);
    }
    return error.message ?? porDefecto;
  }
}

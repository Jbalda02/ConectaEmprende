import { Component, EventEmitter, Inject, Input, OnChanges, OnInit, Output, PLATFORM_ID, SimpleChanges } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PerfilService } from '../../../../core/services/perfil.service';
import { CatalogoService } from '../../../../core/services/catalogo.service';
import { CiudadDto, LocationService, ProvinciaDto } from '../../../../core/services/location.service';
import {
  ActualizarPerfilRequest,
  ElementoCatalogo,
  FotoPerfil,
  PerfilUsuario,
  ValorCatalogo
} from '../../../../core/types/perfil.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../../core/utils/api-error.util';
import { repartirErroresPorCampo } from '../../../../core/utils/errores-campo.util';
import { CambioFoto, SelectorFotoPerfilComponent } from '../../../../shared/components/selector-foto-perfil/selector-foto-perfil.component';

/** Campos del formulario que pueden recibir un error del servidor */
export type CampoPerfil =
  | 'nombre'
  | 'apellido'
  | 'genero'
  | 'correo'
  | 'fechaNacimiento'
  | 'sectorId'
  | 'etapaId'
  | 'objetivoId'
  | 'fechaInicioActividades'
  | 'tamanoEquipo'
  | 'ciudadId';

/** Cómo reconocer el campo en el `message` del backend (las más específicas primero) */
export const REGLAS_CAMPOS_PERFIL: ReadonlyArray<readonly [CampoPerfil, RegExp]> = [
  ['fechaInicioActividades', /inicio de actividades|fechaInicioActividades/i],
  ['fechaNacimiento', /nacimiento|fechaNacimiento/i],
  ['tamanoEquipo', /tama[ñn]o del equipo|equipo|tamanoEquipo/i],
  ['sectorId', /sector/i],
  ['etapaId', /etapa/i],
  ['objetivoId', /objetivo/i],
  ['ciudadId', /ciudad|ubicaci[óo]n/i],
  ['correo', /correo/i],
  ['genero', /g[ée]nero/i],
  ['apellido', /apellido/i],
  ['nombre', /nombre/i]
];

const FECHA_MINIMA = '1900-01-01';
const MES_MINIMO = '1900-01';
const SIN_FOTO: FotoPerfil = { fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null };

function hoyIso(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
}

/** No vacío después de recortar espacios */
const noVacio: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.length > 0 && c.value.trim().length === 0 ? { required: true } : null;

/** AAAA-MM-DD, desde 1900-01-01 y en el pasado */
const fechaNacimientoValida: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const valor = c.value as string;
  if (!valor) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return { fechaInvalida: true };
  }
  if (valor < FECHA_MINIMA) {
    return { fechaAntigua: true };
  }
  return valor >= hoyIso() ? { fechaFutura: true } : null;
};

/** AAAA-MM, desde 1900-01 y no posterior al mes actual */
const mesInicioValido: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const valor = c.value as string;
  if (!valor) {
    return null;
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(valor)) {
    return { fechaInvalida: true };
  }
  if (valor < MES_MINIMO) {
    return { fechaAntigua: true };
  }
  return valor > hoyIso().slice(0, 7) ? { fechaFutura: true } : null;
};

const entero: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  c.value === null || c.value === '' || Number.isInteger(Number(c.value)) ? null : { entero: true };

/** Opciones del select: los activos del catálogo y, si hace falta, el valor guardado que ya no se ofrece */
function opcionesCon(catalogo: ElementoCatalogo[], actual: ValorCatalogo | null | undefined): Array<{ id: number; nombre: string }> {
  const opciones = catalogo.map((e) => ({ id: e.id, nombre: e.nombre }));
  if (actual && !opciones.some((o) => o.id === actual.id)) {
    opciones.push({ id: actual.id, nombre: `${actual.nombre} (ya no disponible)` });
  }
  return opciones;
}

/**
 * Edición del perfil en una sola vista (RF-03): foto (RF-01), datos básicos y atributos del
 * emprendedor (RF-02). Guarda con `PUT /v1/usuarios/perfil` y después aplica el cambio de foto.
 * Los errores de validación del servidor se muestran junto a cada campo.
 */
@Component({
  selector: 'app-editar-perfil',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, SelectorFotoPerfilComponent],
  templateUrl: './editar-perfil.component.html',
  styleUrls: ['./editar-perfil.component.css']
})
export class EditarPerfilComponent implements OnInit, OnChanges {
  @Input({ required: true }) perfil!: PerfilUsuario;
  @Output() guardado = new EventEmitter<PerfilUsuario>();
  @Output() cancelar = new EventEmitter<void>();

  readonly fechaMinima = FECHA_MINIMA;
  readonly mesMinimo = MES_MINIMO;
  readonly hoy = hoyIso();
  readonly mesActual = hoyIso().slice(0, 7);

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, noVacio, Validators.maxLength(100)]],
    apellido: ['', [Validators.required, noVacio, Validators.maxLength(100)]],
    genero: ['', Validators.required],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    fechaNacimiento: ['', [Validators.required, fechaNacimientoValida]],
    sectorId: [null as number | null],
    etapaId: [null as number | null],
    objetivoId: [null as number | null],
    fechaInicioActividades: ['', mesInicioValido],
    tamanoEquipo: [null as number | null, [Validators.min(1), Validators.max(1000), entero]],
    provinciaId: [null as number | null],
    ciudadId: [null as number | null]
  });

  opcionesSector: Array<{ id: number; nombre: string }> = [];
  opcionesEtapa: Array<{ id: number; nombre: string }> = [];
  opcionesObjetivo: Array<{ id: number; nombre: string }> = [];
  provincias: ProvinciaDto[] = [];
  ciudades: CiudadDto[] = [];
  errorCatalogos: string | null = null;

  guardando = false;
  errorGeneral: string | null = null;
  errorFoto: string | null = null;
  fotoUrl: string | null = null;
  private cambioFoto: CambioFoto = { tipo: 'sin-cambios' };
  private fotoRefrescada = false;

  constructor(
    private fb: FormBuilder,
    private perfilService: PerfilService,
    private catalogoService: CatalogoService,
    private locationService: LocationService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get esEmprendedor(): boolean {
    return this.perfil?.nombreRol === 'EMPRENDEDOR';
  }

  get nombreCompleto(): string {
    return `${this.perfil?.nombre ?? ''} ${this.perfil?.apellido ?? ''}`.trim();
  }

  get antiguedadMeses(): number | null {
    return this.perfil?.perfilEmprendedor?.antiguedadMeses ?? null;
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['perfil'] && this.perfil) {
      this.cargarValores(this.perfil);
    }
  }

  ngOnInit(): void {
    this.form.controls.provinciaId.valueChanges.subscribe((id) => {
      this.form.controls.ciudadId.setValue(null);
      this.cargarCiudades(id);
    });
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.locationService.getProvincias().subscribe({
      next: (provincias) => (this.provincias = provincias ?? []),
      error: () => (this.errorCatalogos = 'No se pudieron cargar las provincias. Recarga la página para intentarlo de nuevo.')
    });
    if (this.esEmprendedor) {
      this.catalogoService.obtenerCatalogosPerfil().subscribe({
        next: (catalogos) => this.armarOpciones(catalogos.sectores, catalogos.etapas, catalogos.objetivos),
        error: () => {
          this.armarOpciones([], [], []);
          this.errorCatalogos = 'No se pudieron cargar las opciones de sector, etapa y objetivo. Recarga la página para intentarlo de nuevo.';
        }
      });
    }
    const provinciaId = this.perfil?.perfilEmprendedor?.ubicacion?.provinciaId ?? null;
    if (provinciaId !== null) {
      this.cargarCiudades(provinciaId);
    }
  }

  mensaje(campo: CampoPerfil): string | null {
    const control = this.form.controls[campo];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) {
      return errores['servidor'];
    }
    if (errores['required']) {
      return 'Este campo es obligatorio';
    }
    if (errores['maxlength']) {
      return `Máximo ${errores['maxlength'].requiredLength} caracteres`;
    }
    if (errores['email']) {
      return 'Ingresa un correo válido';
    }
    if (errores['fechaInvalida']) {
      return campo === 'fechaInicioActividades' ? 'Usa el formato AAAA-MM (año y mes)' : 'Ingresa una fecha válida';
    }
    if (errores['fechaAntigua']) {
      return 'La fecha no puede ser anterior a 1900';
    }
    if (errores['fechaFutura']) {
      return campo === 'fechaNacimiento' ? 'La fecha de nacimiento debe estar en el pasado' : 'La fecha no puede ser posterior a hoy';
    }
    if (errores['min'] || errores['max'] || errores['entero']) {
      return 'Ingresa un número entero entre 1 y 1000';
    }
    return 'Revisa este campo';
  }

  invalido(campo: CampoPerfil): boolean {
    return this.mensaje(campo) !== null;
  }

  alCambiarFoto(cambio: CambioFoto): void {
    this.cambioFoto = cambio;
    this.errorFoto = null;
  }

  /** La URL firmada venció (403): se piden URLs nuevas una vez */
  alFallarFoto(): void {
    if (this.fotoRefrescada) {
      return;
    }
    this.fotoRefrescada = true;
    this.perfilService.obtenerFoto().subscribe({
      next: (foto) => (this.fotoUrl = foto.fotoUrl),
      error: () => (this.fotoUrl = null)
    });
  }

  guardar(): void {
    if (this.guardando) {
      return;
    }
    this.errorGeneral = null;
    this.errorFoto = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorGeneral = 'Revisa los campos marcados antes de guardar.';
      return;
    }

    this.guardando = true;
    this.perfilService.actualizarPerfil(this.armarCuerpo()).subscribe({
      next: (perfil) => this.aplicarCambioFoto(perfil),
      error: (err) => {
        this.guardando = false;
        this.manejarErrorPerfil(err);
      }
    });
  }

  private aplicarCambioFoto(perfil: PerfilUsuario): void {
    let operacion: Observable<FotoPerfil> | null = null;
    if (this.cambioFoto.tipo === 'nueva') {
      operacion = this.perfilService.subirFoto(this.cambioFoto.archivo);
    } else if (this.cambioFoto.tipo === 'eliminar') {
      operacion = this.perfilService.eliminarFoto().pipe(map(() => SIN_FOTO));
    }
    if (!operacion) {
      this.terminar(perfil);
      return;
    }
    operacion.subscribe({
      next: (foto) => this.terminar({ ...perfil, ...foto }),
      error: (err) => {
        this.guardando = false;
        this.errorFoto = this.mensajeErrorFoto(err);
        this.errorGeneral = 'Tus datos se guardaron, pero la foto no. Revisa el mensaje junto a la foto e inténtalo de nuevo.';
      }
    });
  }

  private terminar(perfil: PerfilUsuario): void {
    this.guardando = false;
    this.cambioFoto = { tipo: 'sin-cambios' };
    this.guardado.emit(perfil);
  }

  private armarCuerpo(): ActualizarPerfilRequest {
    const v = this.form.getRawValue();
    const cuerpo: ActualizarPerfilRequest = {
      nombre: (v.nombre ?? '').trim(),
      apellido: (v.apellido ?? '').trim(),
      genero: v.genero ?? '',
      correo: (v.correo ?? '').trim(),
      // Solo la fecha: evita que la zona horaria la corra un día
      fechaNacimiento: `${v.fechaNacimiento}T00:00:00`
    };
    if (this.esEmprendedor) {
      cuerpo.sectorId = v.sectorId ?? null;
      cuerpo.etapaId = v.etapaId ?? null;
      cuerpo.objetivoId = v.objetivoId ?? null;
      cuerpo.fechaInicioActividades = v.fechaInicioActividades ? `${v.fechaInicioActividades}-01` : null;
      cuerpo.tamanoEquipo =
        v.tamanoEquipo === null || (v.tamanoEquipo as unknown) === '' ? null : Number(v.tamanoEquipo);
      cuerpo.ciudadId = v.ciudadId ?? null;
    }
    return cuerpo;
  }

  private manejarErrorPerfil(err: unknown): void {
    const error = leerErrorApi(err);
    if (error.status === 0 || error.status >= 500) {
      this.errorGeneral = mensajeErrorInesperado(error);
      return;
    }
    if (error.status === 401) {
      this.errorGeneral = error.message ?? 'Tu sesión expiró. Inicia sesión nuevamente.';
      return;
    }
    if ((error.status === 400 || error.status === 404) && error.message) {
      const { porCampo, generales } = repartirErroresPorCampo(error.message, REGLAS_CAMPOS_PERFIL);
      for (const [campo, texto] of Object.entries(porCampo) as Array<[CampoPerfil, string]>) {
        const control = this.form.controls[campo];
        control.setErrors({ ...(control.errors ?? {}), servidor: texto });
        control.markAsTouched();
      }
      this.errorGeneral = generales.length
        ? generales.join('. ')
        : 'Revisa los campos marcados antes de guardar.';
      return;
    }
    this.errorGeneral = error.message ?? 'No se pudo guardar tu perfil. Inténtalo de nuevo.';
  }

  private mensajeErrorFoto(err: unknown): string {
    const error = leerErrorApi(err);
    if (error.status === 0 || error.status >= 500) {
      return mensajeErrorInesperado(error);
    }
    if (error.status === 413) {
      return error.message ?? 'La foto supera el tamaño máximo de 10 MB.';
    }
    return error.message ?? 'No se pudo guardar la foto. Usa una imagen JPEG o PNG.';
  }

  private cargarValores(perfil: PerfilUsuario): void {
    const pe = perfil.perfilEmprendedor;
    this.fotoUrl = perfil.fotoUrl ?? null;
    this.fotoRefrescada = false;
    this.form.reset(
      {
        nombre: perfil.nombre ?? '',
        apellido: perfil.apellido ?? '',
        genero: this.normalizarGenero(perfil.genero),
        correo: perfil.correo ?? '',
        fechaNacimiento: perfil.fechaNacimiento ? perfil.fechaNacimiento.slice(0, 10) : '',
        sectorId: pe?.sector?.id ?? null,
        etapaId: pe?.etapa?.id ?? null,
        objetivoId: pe?.objetivo?.id ?? null,
        fechaInicioActividades: pe?.fechaInicioActividades ? pe.fechaInicioActividades.slice(0, 7) : '',
        tamanoEquipo: pe?.tamanoEquipo ?? null,
        provinciaId: pe?.ubicacion?.provinciaId ?? null,
        ciudadId: pe?.ubicacion?.ciudadId ?? null
      },
      { emitEvent: false }
    );
  }

  private normalizarGenero(genero: string | null | undefined): string {
    const valor = (genero ?? '').toLowerCase();
    if (valor === 'masculino') {
      return 'Masculino';
    }
    return valor === 'femenino' ? 'Femenino' : '';
  }

  private armarOpciones(sectores: ElementoCatalogo[], etapas: ElementoCatalogo[], objetivos: ElementoCatalogo[]): void {
    const pe = this.perfil?.perfilEmprendedor;
    this.opcionesSector = opcionesCon(sectores ?? [], pe?.sector);
    this.opcionesEtapa = opcionesCon(etapas ?? [], pe?.etapa);
    this.opcionesObjetivo = opcionesCon(objetivos ?? [], pe?.objetivo);
  }

  private cargarCiudades(provinciaId: number | null): void {
    this.ciudades = [];
    if (provinciaId === null || !isPlatformBrowser(this.platformId)) {
      return;
    }
    const ciudadGuardada = this.perfil?.perfilEmprendedor?.ubicacion;
    this.locationService.getCiudadesPorProvincia(provinciaId).subscribe({
      next: (ciudades) => {
        this.ciudades = ciudades ?? [];
        // La ciudad guardada se conserva aunque la lista tarde en llegar
        if (ciudadGuardada && ciudadGuardada.provinciaId === provinciaId && !this.ciudades.some((c) => c.id === ciudadGuardada.ciudadId)) {
          this.ciudades = [
            ...this.ciudades,
            { id: ciudadGuardada.ciudadId, nombreCiudad: ciudadGuardada.ciudad, provincia: { id: provinciaId, nombre: ciudadGuardada.provincia, activo: true } }
          ];
        }
      },
      error: () => (this.errorCatalogos = 'No se pudieron cargar las ciudades. Recarga la página para intentarlo de nuevo.')
    });
  }

  /** Para el texto de solo lectura de la antigüedad */
  textoAntiguedad(meses: number | null): string {
    return textoAntiguedad(meses);
  }
}

export function textoAntiguedad(meses: number | null | undefined): string {
  if (meses === null || meses === undefined) {
    return 'Sin registrar';
  }
  if (meses < 1) {
    return 'Menos de un mes';
  }
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes: string[] = [];
  if (anios > 0) {
    partes.push(anios === 1 ? '1 año' : `${anios} años`);
  }
  if (resto > 0) {
    partes.push(resto === 1 ? '1 mes' : `${resto} meses`);
  }
  return partes.join(' y ');
}

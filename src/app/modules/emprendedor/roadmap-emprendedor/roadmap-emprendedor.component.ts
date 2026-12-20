import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { NavbarComponent } from '../../../layout/navbar/navbar.component';
import { FooterComponent } from '../../../layout/footer/footer.component';
import { RoadmapService } from '../../../core/services/roadmap.service';
import { AuthService } from '../../auth/auth.service';
import { SesionService } from '../../../core/services/sesion.service';
import {
  AvanceRoadmap,
  CODIGO_TAREA_AUTOMATICA,
  FaseRoadmap,
  RetroalimentacionTarea,
  RoadmapDetalle,
  TareaRoadmap
} from '../../../core/types/roadmap.types';
import { CODIGO_CONSENTIMIENTO_REQUERIDO } from '../../../core/types/consentimiento-ia.types';
import { ErrorApi } from '../../../core/types/api-error.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { rutaInternaSegura } from '../../../core/utils/ruta-segura.util';
import { RoadmapCaminoComponent } from './roadmap-camino.component';
import { colorFase, tinteFase } from './roadmap-colores';

/** Mensaje si el emprendedor no acepta el consentimiento y el backend no trae uno */
const MENSAJE_SIN_CONSENTIMIENTO =
  'Para generar tu roadmap con inteligencia artificial necesitas aceptar el consentimiento de tratamiento de datos.';

/**
 * Roadmap de un emprendimiento (RF-12 a RF-15, RF-17): fases y tareas con su avance, generación y
 * regeneración a pedido (con confirmación), tareas manuales que el emprendedor marca, tareas de hito que
 * cierra el sistema y retroalimentación "útil / no aplica". Si la IA falló, el roadmap es la plantilla
 * base (`degradado`) y se avisa. Las fases se despliegan y contraen; a la derecha, un camino en forma de
 * serpiente muestra las fases y su avance (como el primer roadmap). Contrato: docs/api/roadmap.md.
 */
@Component({
  selector: 'app-roadmap-emprendedor',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, FooterComponent, RoadmapCaminoComponent],
  templateUrl: './roadmap-emprendedor.component.html',
  styleUrls: ['./roadmap-emprendedor.component.css']
})
export class RoadmapEmprendedorComponent implements OnInit, OnDestroy {
  idEmprendimiento = 0;
  roadmap: RoadmapDetalle | null = null;
  cargando = true;
  /** El emprendimiento aún no tiene roadmap (404 en el GET) */
  sinRoadmap = false;
  /** Generando o regenerando: puede tardar hasta ~12 s */
  generando = false;
  confirmandoRegeneracion = false;
  /** Error que impide mostrar el roadmap */
  error = '';
  /** Error de generar o regenerar; el roadmap anterior sigue visible */
  errorGeneracion = '';
  aviso = '';
  /** Tareas con una petición en curso */
  tareasOcupadas = new Set<number>();
  /** Error por tarea (marcar o retroalimentar) */
  erroresTarea: Record<number, string> = {};
  /** Fases desplegadas (por orden). Al cargar, solo la fase actual */
  abiertas = new Set<number>();

  readonly colorFase = colorFase;
  readonly tinteFase = tinteFase;
  /** Circunferencias de los anillos de avance (radios 42 y 21 en sus viewBox) */
  readonly circunferenciaAvance = 2 * Math.PI * 42;
  readonly circunferenciaFase = 2 * Math.PI * 21;

  private subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private roadmapService: RoadmapService,
    private authService: AuthService,
    private sesionService: SesionService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.error = 'El enlace del roadmap no es válido.';
      this.cargando = false;
      return;
    }
    this.idEmprendimiento = id;
    this.cargar();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.sinRoadmap = false;
    this.subs.add(
      this.roadmapService.obtener(this.idEmprendimiento).subscribe({
        next: (roadmap) => {
          this.roadmap = roadmap;
          this.abrirFaseActual();
          this.cargando = false;
        },
        error: (err) => {
          this.cargando = false;
          const api = leerErrorApi(err);
          if (this.manejarSesion(api)) {
            return;
          }
          if (api.status === 404) {
            this.sinRoadmap = true;
            return;
          }
          this.error = api.status === 403
            ? api.message ?? 'No tienes permiso para ver este roadmap.'
            : mensajeErrorInesperado(api);
        }
      })
    );
  }

  get esHeredado(): boolean {
    return this.roadmap?.origen === 'HEREDADO';
  }

  /** Roadmap base: la plantilla local, por falla de la IA (degradado) o porque no hay proveedor */
  get esRoadmapBase(): boolean {
    return !!this.roadmap && (this.roadmap.degradado || this.roadmap.origen === 'PLANTILLA');
  }

  generar(): void {
    this.ejecutarGeneracion(false);
  }

  pedirRegeneracion(): void {
    this.errorGeneracion = '';
    this.aviso = '';
    this.confirmandoRegeneracion = true;
  }

  cancelarRegeneracion(): void {
    this.confirmandoRegeneracion = false;
  }

  confirmarRegeneracion(): void {
    this.confirmandoRegeneracion = false;
    this.ejecutarGeneracion(true);
  }

  /** El roadmap heredado no tiene seguimiento: "Actualizar roadmap" crea la primera versión nueva */
  actualizarHeredado(): void {
    this.ejecutarGeneracion(true);
  }

  private ejecutarGeneracion(regenerar: boolean): void {
    if (this.generando) {
      return;
    }
    this.generando = true;
    this.errorGeneracion = '';
    this.aviso = '';
    const peticion = regenerar
      ? this.roadmapService.regenerar(this.idEmprendimiento)
      : this.roadmapService.generar(this.idEmprendimiento);
    this.subs.add(
      peticion.pipe(finalize(() => (this.generando = false))).subscribe({
        next: (roadmap) => {
          this.roadmap = roadmap;
          this.abrirFaseActual();
          this.sinRoadmap = false;
          this.erroresTarea = {};
          this.aviso = regenerar ? `Se creó la versión ${roadmap.version} de tu roadmap.` : 'Tu roadmap está listo.';
        },
        error: (err) => {
          const api = leerErrorApi(err);
          if (this.manejarSesion(api)) {
            return;
          }
          if (api.status === 409 && !regenerar) {
            // Ya existe un roadmap vigente (otra pestaña o generación simultánea): se muestra ese
            this.cargar();
            return;
          }
          this.errorGeneracion = this.mensajeGeneracion(api);
        }
      })
    );
  }

  private mensajeGeneracion(api: ErrorApi): string {
    if (api.status === 403 && api.codigo === CODIGO_CONSENTIMIENTO_REQUERIDO) {
      return api.message ?? MENSAJE_SIN_CONSENTIMIENTO;
    }
    if (api.status === 403) {
      return api.message ?? 'No tienes permiso para generar el roadmap de este emprendimiento.';
    }
    if (api.status === 404) {
      return api.message ?? 'El emprendimiento no existe.';
    }
    if (api.status === 409) {
      return api.message ?? 'Otra generación del roadmap terminó al mismo tiempo. Recarga la página.';
    }
    return mensajeErrorInesperado(api);
  }

  // ---------- Tareas ----------

  /** Solo las tareas manuales con id (no las heredadas) se marcan a mano */
  puedeMarcar(tarea: TareaRoadmap): boolean {
    return tarea.tipoVerificacion === 'MANUAL' && tarea.id !== null && !this.esHeredado;
  }

  puedeCalificar(tarea: TareaRoadmap): boolean {
    return tarea.id !== null && !this.esHeredado;
  }

  ocupada(tarea: TareaRoadmap): boolean {
    return tarea.id !== null && this.tareasOcupadas.has(tarea.id);
  }

  alternarEstado(tarea: TareaRoadmap): void {
    if (!this.puedeMarcar(tarea) || this.ocupada(tarea)) {
      return;
    }
    const nuevo = tarea.estado === 'COMPLETADA' ? 'PENDIENTE' : 'COMPLETADA';
    this.actualizarTarea(tarea, this.roadmapService.cambiarEstadoTarea(tarea.id!, nuevo));
  }

  /** Pulsar la marca activa la quita (envía `null`) */
  calificar(tarea: TareaRoadmap, valor: RetroalimentacionTarea): void {
    if (!this.puedeCalificar(tarea) || this.ocupada(tarea)) {
      return;
    }
    const nuevo = tarea.retroalimentacion === valor ? null : valor;
    this.actualizarTarea(tarea, this.roadmapService.enviarRetroalimentacion(tarea.id!, nuevo));
  }

  private actualizarTarea(tarea: TareaRoadmap, peticion: ReturnType<RoadmapService['cambiarEstadoTarea']>): void {
    const id = tarea.id!;
    this.tareasOcupadas.add(id);
    delete this.erroresTarea[id];
    this.subs.add(
      peticion.pipe(finalize(() => this.tareasOcupadas.delete(id))).subscribe({
        next: (actualizada) => this.reemplazarTarea(actualizada),
        error: (err) => {
          const api = leerErrorApi(err);
          if (this.manejarSesion(api)) {
            return;
          }
          if (api.status === 409 && api.codigo === CODIGO_TAREA_AUTOMATICA) {
            this.erroresTarea[id] = api.message ?? 'Esta tarea la completa el sistema automáticamente.';
          } else if (api.status === 409) {
            this.erroresTarea[id] = api.message ?? 'Este roadmap ya no es el vigente. Recarga la página.';
          } else if (api.status >= 400 && api.status < 500 && api.message) {
            this.erroresTarea[id] = api.message;
          } else {
            this.erroresTarea[id] = mensajeErrorInesperado(api);
          }
        }
      })
    );
  }

  /** Reemplaza la tarea y recalcula el avance de su fase, el global, la fase actual y la siguiente tarea */
  private reemplazarTarea(actualizada: TareaRoadmap): void {
    const roadmap = this.roadmap;
    if (!roadmap) {
      return;
    }
    const fases = roadmap.fases.map((fase) => {
      if (!fase.tareas.some((t) => t.id === actualizada.id)) {
        return fase;
      }
      const tareas = fase.tareas.map((t) => (t.id === actualizada.id ? actualizada : t));
      return { ...fase, tareas, avance: calcularAvance(tareas) };
    });
    const todas = fases.flatMap((f) => f.tareas);
    const faseActual = fases.find((f) => f.tareas.some((t) => t.estado !== 'COMPLETADA')) ?? null;
    const siguiente = faseActual?.tareas.find((t) => t.estado !== 'COMPLETADA') ?? null;
    this.roadmap = {
      ...roadmap,
      fases,
      avance: calcularAvance(todas),
      faseActual: faseActual ? { orden: faseActual.orden, nombre: faseActual.nombre } : null,
      siguienteTarea: siguiente ? { id: siguiente.id, titulo: siguiente.titulo } : null
    };
  }

  // ---------- Fases desplegables y camino ----------

  /** Al cargar o generar: abierta la fase actual; si no hay (todo completado o heredado), la primera */
  private abrirFaseActual(): void {
    const fases = this.roadmap?.fases ?? [];
    const orden = this.roadmap?.faseActual?.orden ?? (this.esHeredado ? fases[0]?.orden : undefined);
    this.abiertas = new Set(orden !== undefined ? [orden] : []);
  }

  estaAbierta(fase: FaseRoadmap): boolean {
    return this.abiertas.has(fase.orden);
  }

  alternarFase(fase: FaseRoadmap): void {
    const abiertas = new Set(this.abiertas);
    if (abiertas.has(fase.orden)) {
      abiertas.delete(fase.orden);
    } else {
      abiertas.add(fase.orden);
    }
    this.abiertas = abiertas;
  }

  get todasAbiertas(): boolean {
    const fases = this.roadmap?.fases ?? [];
    return fases.length > 0 && fases.every((f) => this.abiertas.has(f.orden));
  }

  expandirTodo(): void {
    this.abiertas = new Set((this.roadmap?.fases ?? []).map((f) => f.orden));
  }

  contraerTodo(): void {
    this.abiertas = new Set();
  }

  /** Desde el camino: abre la fase y la lleva a la vista */
  irAFase(orden: number): void {
    this.abiertas = new Set([...this.abiertas, orden]);
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    setTimeout(() => {
      const elemento = document.getElementById(`roadmap-fase-${orden}`);
      elemento?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      elemento?.querySelector<HTMLButtonElement>('.roadmap-fase-cabecera')?.focus({ preventScroll: true });
    });
  }

  faseCompleta(fase: FaseRoadmap): boolean {
    return fase.avance.totalTareas > 0 && fase.avance.completadas >= fase.avance.totalTareas;
  }

  // ---------- Presentación ----------

  porcentaje(avance: AvanceRoadmap | null | undefined): number {
    const valor = avance?.porcentaje;
    return Number.isFinite(valor) ? Math.min(100, Math.max(0, valor as number)) : 0;
  }

  /** Porcentaje con coma decimal (es) */
  textoPorcentaje(avance: AvanceRoadmap | null | undefined): string {
    return this.porcentaje(avance).toLocaleString('es', { maximumFractionDigits: 1 });
  }

  esFaseActual(fase: FaseRoadmap): boolean {
    return this.roadmap?.faseActual?.orden === fase.orden;
  }

  esSiguiente(tarea: TareaRoadmap): boolean {
    return tarea.id !== null && this.roadmap?.siguienteTarea?.id === tarea.id;
  }

  textoOrigen(): string {
    switch (this.roadmap?.origen) {
      case 'IA':
        return 'Generado con IA';
      case 'PLANTILLA':
        return 'Roadmap base (sin IA)';
      case 'HEREDADO':
        return 'Roadmap de la versión anterior';
      default:
        return '';
    }
  }

  trackFase(_: number, fase: FaseRoadmap): string {
    return `${fase.id ?? 'h'}-${fase.orden}`;
  }

  trackTarea(_: number, tarea: TareaRoadmap): string {
    return `${tarea.id ?? 'h'}-${tarea.orden}`;
  }

  private manejarSesion(api: ErrorApi): boolean {
    if (api.status !== 401) {
      return false;
    }
    this.authService.logout();
    this.sesionService.irAlLoginPorVencimiento(
      api.codigo === 'SESION_EXPIRADA' && api.message ? api.message : 'Inicia sesión para ver tu roadmap.',
      rutaInternaSegura(this.router.url)
    );
    return true;
  }
}

/** Mismo cálculo del backend: completadas / total × 100, con un decimal */
export function calcularAvance(tareas: TareaRoadmap[]): AvanceRoadmap {
  const totalTareas = tareas.length;
  const completadas = tareas.filter((t) => t.estado === 'COMPLETADA').length;
  const porcentaje = totalTareas ? Math.round((completadas / totalTareas) * 1000) / 10 : 0;
  return { totalTareas, completadas, porcentaje };
}

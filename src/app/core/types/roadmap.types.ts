/** Roadmap adaptativo con IA (RF-12 a RF-17). Contrato: docs/api/roadmap.md */

/** `IA` (proveedor), `PLANTILLA` (plantilla base local) o `HEREDADO` (roadmap de la versión 1 del sistema) */
export type OrigenRoadmap = 'IA' | 'PLANTILLA' | 'HEREDADO';

export type TipoVerificacionTarea = 'HITO' | 'MANUAL';

export type EstadoTarea = 'PENDIENTE' | 'COMPLETADA';

export type CompletadaPor = 'SISTEMA' | 'EMPRENDEDOR';

/** RF-17 */
export type RetroalimentacionTarea = 'UTIL' | 'NO_APLICA';

export interface AvanceRoadmap {
  totalTareas: number;
  completadas: number;
  /** Completadas / total × 100, con un decimal */
  porcentaje: number;
}

export interface FaseActual {
  orden: number;
  nombre: string;
}

export interface SiguienteTarea {
  /** `null` en los roadmaps heredados */
  id: number | null;
  titulo: string;
}

export interface TareaRoadmap {
  /** `null` en los roadmaps heredados: no se pueden marcar ni calificar */
  id: number | null;
  orden: number;
  titulo: string;
  descripcion: string | null;
  tipoVerificacion: TipoVerificacionTarea;
  hito: string | null;
  descripcionHito: string | null;
  estado: EstadoTarea;
  completadaPor: CompletadaPor | null;
  fechaCompletada: string | null;
  retroalimentacion: RetroalimentacionTarea | null;
}

export interface FaseRoadmap {
  id: number | null;
  orden: number;
  nombre: string;
  objetivo: string | null;
  avance: AvanceRoadmap;
  tareas: TareaRoadmap[];
}

/** Cuerpo de `GET /v1/roadmap/emprendimiento/{id}`, de generar y de regenerar */
export interface RoadmapDetalle {
  /** Id de la versión; `null` si `origen` es `HEREDADO` */
  id: number | null;
  idEmprendimiento: number;
  nombreEmprendimiento: string;
  version: number;
  vigente: boolean;
  fechaGeneracion: string | null;
  origen: OrigenRoadmap;
  /** La IA falló y el contenido es la plantilla base (RF-15) */
  degradado: boolean;
  mensajeContingencia: string | null;
  proveedor: string | null;
  modelo: string | null;
  avance: AvanceRoadmap;
  faseActual: FaseActual | null;
  siguienteTarea: SiguienteTarea | null;
  fases: FaseRoadmap[];
}

/** Resumen por emprendimiento en `GET /v1/roadmap/mis-roadmaps` */
export interface RoadmapResumen {
  id: number | null;
  version: number;
  fechaGeneracion: string | null;
  origen: OrigenRoadmap;
  degradado: boolean;
  avance: AvanceRoadmap | null;
  faseActual: FaseActual | null;
  siguienteTarea: SiguienteTarea | null;
}

export interface EmprendimientoConRoadmap {
  idEmprendimiento: number;
  nombreEmprendimiento: string;
  estadoEmprendimiento: string | null;
  /** `null`: el emprendimiento aún no tiene roadmap */
  roadmap: RoadmapResumen | null;
}

/** `GET /v1/roadmap/mis-roadmaps` (RF-16) */
export interface MisRoadmaps {
  avanceGlobal: AvanceRoadmap;
  emprendimientos: EmprendimientoConRoadmap[];
}

/** Códigos de error propios del roadmap (docs/api/roadmap.md, sección 5) */
export const CODIGO_TAREA_AUTOMATICA = 'TAREA_AUTOMATICA';

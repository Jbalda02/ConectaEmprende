import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Inject,
  Input,
  OnChanges,
  Output,
  PLATFORM_ID,
  QueryList,
  ViewChildren
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FaseRoadmap } from '../../../core/types/roadmap.types';
import { colorFase } from './roadmap-colores';

export type OrientacionCamino = 'vertical' | 'horizontal';

/** Un punto del camino: una fase o la meta */
export interface NodoCamino {
  orden: number;
  nombre: string;
  x: number;
  y: number;
  color: string;
  porcentaje: number;
  completada: boolean;
  actual: boolean;
  /** Lado de la etiqueta en el camino vertical */
  lado: 'izquierda' | 'derecha';
}

/** Geometría del camino vertical (px) */
const V_ANCHO = 260;
const V_X = [70, 190];
const V_INICIO = 44;
const V_PASO = 112;
/** Geometría del camino horizontal (unidades del viewBox; se escala al ancho) */
const H_PASO = 96;
const H_INICIO = 40;
const H_Y = [44, 108];
const H_ALTO = 150;

/** Radio del anillo de avance de cada nodo */
export const RADIO_ANILLO = 28;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO_ANILLO;

/**
 * Camino en forma de serpiente con las fases del roadmap (como el primer roadmap): una curva con un nodo
 * por fase, su anillo de avance, la parte recorrida pintada y "Tú estás aquí" en la punta. Pulsar un nodo
 * abre esa fase. Vertical a la derecha en pantallas grandes; horizontal y compacto en el celular.
 */
@Component({
  selector: 'app-roadmap-camino',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './roadmap-camino.component.html',
  styleUrls: ['./roadmap-camino.component.css']
})
export class RoadmapCaminoComponent implements OnChanges, AfterViewInit {
  @Input() fases: FaseRoadmap[] = [];
  @Input() faseActual: number | null = null;
  @Input() orientacion: OrientacionCamino = 'vertical';
  /** Avance global (0 a 100) que se muestra en la meta */
  @Input() avanceGlobal = 0;
  @Output() seleccionar = new EventEmitter<number>();

  /** Un tramo por fase: va del nodo de la fase al siguiente (o a la meta) */
  @ViewChildren('tramo') tramos?: QueryList<ElementRef<SVGPathElement>>;

  readonly radioAnillo = RADIO_ANILLO;
  readonly circunferencia = CIRCUNFERENCIA;

  nodos: NodoCamino[] = [];
  meta: { x: number; y: number } = { x: 0, y: 0 };
  ruta = '';
  /** Tramos de la serpiente, pintados con el color de su fase según su avance */
  segmentos: { d: string; color: string; porcentaje: number }[] = [];
  ancho = V_ANCHO;
  alto = 0;
  /** Punta del recorrido: "Tú estás aquí" */
  punta: { x: number; y: number } | null = null;
  enfocado: number | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  ngOnChanges(): void {
    this.construir();
    // Después de pintar el trazo nuevo
    setTimeout(() => this.ubicarPunta());
  }

  ngAfterViewInit(): void {
    // La longitud del trazo solo existe en el navegador
    setTimeout(() => this.ubicarPunta());
  }

  get vertical(): boolean {
    return this.orientacion === 'vertical';
  }

  private construir(): void {
    const fases = [...(this.fases ?? [])].sort((a, b) => a.orden - b.orden);
    const n = fases.length;
    const puntos: { x: number; y: number }[] = [];
    for (let i = 0; i <= n; i++) {
      puntos.push(this.vertical
        ? { x: V_X[i % 2], y: V_INICIO + i * V_PASO }
        : { x: H_INICIO + i * H_PASO, y: H_Y[i % 2] });
    }
    this.nodos = fases.map((fase, i) => {
      const porcentaje = limitar(fase.avance?.porcentaje);
      return {
        orden: fase.orden,
        nombre: fase.nombre,
        x: puntos[i].x,
        y: puntos[i].y,
        color: colorFase(fase.orden),
        porcentaje,
        completada: (fase.avance?.totalTareas ?? 0) > 0 && fase.avance.completadas >= fase.avance.totalTareas,
        actual: this.faseActual === fase.orden,
        lado: puntos[i].x < V_ANCHO / 2 ? 'derecha' : 'izquierda'
      };
    });
    this.meta = puntos[n] ?? { x: 0, y: 0 };
    this.ruta = rutaSerpiente(puntos, this.vertical);
    this.segmentos = this.nodos.map((nodo, i) => ({
      d: rutaSerpiente([puntos[i], puntos[i + 1]], this.vertical),
      color: nodo.color,
      porcentaje: nodo.porcentaje
    }));
    if (this.vertical) {
      this.ancho = V_ANCHO;
      this.alto = V_INICIO + n * V_PASO + 56;
    } else {
      this.ancho = H_INICIO * 2 + n * H_PASO;
      this.alto = H_ALTO;
    }
  }

  /** "Tú estás aquí": en el tramo de la fase actual, tan lejos como su avance */
  private ubicarPunta(): void {
    const indice = this.nodos.findIndex((n) => n.actual);
    const trazo = indice >= 0 ? this.tramos?.get(indice)?.nativeElement : undefined;
    if (!isPlatformBrowser(this.platformId) || !trazo || typeof trazo.getTotalLength !== 'function') {
      this.punta = null;
      return;
    }
    try {
      const largo = trazo.getTotalLength();
      const p = trazo.getPointAtLength((largo * this.nodos[indice].porcentaje) / 100);
      this.punta = { x: p.x, y: p.y };
    } catch {
      this.punta = null;
    }
  }

  /** Trazo del anillo de avance de un nodo */
  desplazamientoAnillo(nodo: NodoCamino): number {
    return CIRCUNFERENCIA * (1 - nodo.porcentaje / 100);
  }

  textoPorcentaje(valor: number): string {
    return valor.toLocaleString('es', { maximumFractionDigits: 0 });
  }

  /** Posición en % del contenedor (camino horizontal, que se escala al ancho) */
  izquierdaPct(x: number): number {
    return (x / this.ancho) * 100;
  }

  arribaPct(y: number): number {
    return (y / this.alto) * 100;
  }

  etiquetaAccesible(nodo: NodoCamino): string {
    const estado = nodo.completada ? 'completada' : `${this.textoPorcentaje(nodo.porcentaje)} % completado`;
    return `Ir a la fase ${nodo.orden}: ${nodo.nombre}, ${estado}${nodo.actual ? ', fase actual' : ''}`;
  }

  trackNodo(_: number, nodo: NodoCamino): number {
    return nodo.orden;
  }
}

function limitar(valor: number | null | undefined): number {
  return Number.isFinite(valor) ? Math.min(100, Math.max(0, valor as number)) : 0;
}

/**
 * Curva en S entre puntos consecutivos. Vertical: las tangentes en cada nodo son verticales, así la curva
 * cruza de un lado al otro entre nodos y no pasa por las etiquetas. Horizontal: lo mismo, girado.
 */
export function rutaSerpiente(puntos: { x: number; y: number }[], vertical: boolean): string {
  if (!puntos.length) {
    return '';
  }
  let d = `M ${puntos[0].x} ${puntos[0].y}`;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1];
    const b = puntos[i];
    if (vertical) {
      const medio = (b.y - a.y) / 2;
      d += ` C ${a.x} ${a.y + medio}, ${b.x} ${b.y - medio}, ${b.x} ${b.y}`;
    } else {
      const medio = (b.x - a.x) / 2;
      d += ` C ${a.x + medio} ${a.y}, ${b.x - medio} ${b.y}, ${b.x} ${b.y}`;
    }
  }
  return d;
}

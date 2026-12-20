import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RoadmapCaminoComponent, rutaSerpiente } from './roadmap-camino.component';
import { colorFase } from './roadmap-colores';
import { roadmapPrueba } from '../../../../testing/roadmap-prueba';
import { FaseRoadmap } from '../../../core/types/roadmap.types';

describe('RoadmapCaminoComponent (camino en serpiente)', () => {
  let fixture: ComponentFixture<RoadmapCaminoComponent>;
  let componente: RoadmapCaminoComponent;

  function fasesConAvance(): FaseRoadmap[] {
    const fases = roadmapPrueba().fases;
    return [
      { ...fases[0], avance: { totalTareas: 2, completadas: 2, porcentaje: 100 } },
      { ...fases[1], avance: { totalTareas: 2, completadas: 1, porcentaje: 50 } }
    ];
  }

  function montar(orientacion: 'vertical' | 'horizontal', faseActual: number | null = 2): void {
    fixture = TestBed.createComponent(RoadmapCaminoComponent);
    componente = fixture.componentInstance;
    componente.fases = fasesConAvance();
    componente.faseActual = faseActual;
    componente.orientacion = orientacion;
    componente.avanceGlobal = 75;
    componente.ngOnChanges();
    fixture.detectChanges();
  }

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoadmapCaminoComponent] }).compileComponents();
  });

  it('la ruta es una curva en S que une los puntos en orden', () => {
    const d = rutaSerpiente([{ x: 70, y: 44 }, { x: 190, y: 156 }], true);
    expect(d).toBe('M 70 44 C 70 100, 190 100, 190 156');
    expect(rutaSerpiente([], true)).toBe('');
    // Horizontal: las tangentes van de lado
    expect(rutaSerpiente([{ x: 40, y: 44 }, { x: 136, y: 108 }], false)).toBe('M 40 44 C 88 44, 88 108, 136 108');
  });

  it('dibuja un nodo y un tramo de color por fase, en zigzag, con la meta al final', () => {
    montar('vertical');
    expect(componente.nodos.length).toBe(2);
    expect(componente.segmentos.length).toBe(2);
    expect(componente.nodos[0].x).not.toBe(componente.nodos[1].x);
    expect(componente.nodos[0].color).toBe(colorFase(1));
    expect(componente.segmentos[1]).toEqual(jasmine.objectContaining({ color: colorFase(2), porcentaje: 50 }));
    expect(componente.nodos[0].completada).toBeTrue();
    expect(componente.nodos[1].actual).toBeTrue();

    const svg = html().querySelector('svg')!;
    // Los elementos del dibujo compartido son SVG de verdad (si no, no se pintan)
    const tramos = svg.querySelectorAll('path.camino-tramo');
    expect(tramos.length).toBe(2);
    expect(tramos[0] instanceof SVGPathElement).toBeTrue();
    expect(svg.querySelectorAll('.camino-check').length).toBe(1);
    expect(html().querySelector('.camino-meta-texto')?.textContent).toContain('Meta · 75 %');
  });

  it('cada fase es un botón con su nombre y avance que avisa al pulsarlo; la actual lleva aria-current', () => {
    montar('vertical');
    const botones = Array.from(html().querySelectorAll<HTMLButtonElement>('button.camino-boton'));
    expect(botones.length).toBe(2);
    expect(botones[0].getAttribute('aria-label')).toBe('Ir a la fase 1: Idea, completada');
    expect(botones[1].getAttribute('aria-label')).toBe('Ir a la fase 2: Validación, 50 % completado, fase actual');
    expect(botones[1].getAttribute('aria-current')).toBe('step');
    expect(botones[0].getAttribute('aria-current')).toBeNull();
    expect(botones[1].textContent).toContain('50 %');

    const elegidas: number[] = [];
    componente.seleccionar.subscribe((orden) => elegidas.push(orden));
    botones[1].click();
    expect(elegidas).toEqual([2]);
  });

  it('no usa role="progressbar" (el avance accesible está en las barras de la página)', () => {
    montar('vertical');
    expect(html().querySelectorAll('[role="progressbar"]').length).toBe(0);
  });

  it('horizontal: compacto, con un punto pulsable por fase y su porcentaje', () => {
    montar('horizontal', 1);
    expect(html().querySelector('.camino-horizontal')).not.toBeNull();
    const puntos = html().querySelectorAll<HTMLButtonElement>('button.camino-boton-punto');
    expect(puntos.length).toBe(2);
    expect(puntos[0].getAttribute('aria-current')).toBe('step');
    const porcentajes = Array.from(html().querySelectorAll('text.camino-pct')).map((t) => t.textContent?.trim());
    expect(porcentajes).toEqual(['✓', '50 %']);
  });

  it('ubica "Tú estás aquí" en el tramo de la fase actual según su avance', fakeAsync(() => {
    montar('vertical');
    tick();
    fixture.detectChanges();
    const punta = componente.punta;
    expect(punta).not.toBeNull();
    // A mitad del tramo de la fase 2: entre su nodo y la meta
    const nodo = componente.nodos[1];
    expect(punta!.y).toBeGreaterThan(nodo.y);
    expect(punta!.y).toBeLessThan(componente.meta.y);
    expect(html().querySelector('.camino-punta')).not.toBeNull();
  }));

  it('sin fase actual (todo completado) no hay punta', fakeAsync(() => {
    montar('vertical', null);
    tick();
    expect(componente.punta).toBeNull();
    // Cambiar las fases reconstruye el camino
    componente.fases = [fasesConAvance()[0]];
    componente.ngOnChanges();
    tick();
    expect(componente.nodos.length).toBe(1);
  }));
});

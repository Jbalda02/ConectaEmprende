import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { NavbarAdminComponent } from '../../../layout/navbar-admin/navbar-admin.component';
import { ConsumoIaService } from '../../../core/services/consumo-ia.service';
import { ConsumoDiaIa, PrecioModeloIa, ReporteConsumoIa } from '../../../core/types/consumo-ia.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

/** Qué mide el gráfico diario: una sola medida a la vez (un solo eje) */
export type MetricaConsumo = 'costo' | 'tokens' | 'llamadas';

/** Geometría del gráfico (unidades del viewBox) */
const ANCHO = 720;
const ALTO = 220;
const MARGEN_IZQ = 56;
const MARGEN_DER = 8;
const MARGEN_SUP = 12;
const MARGEN_INF = 28;

export interface BarraConsumo {
  dia: ConsumoDiaIa;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  /** Columna completa: el área de hover es más grande que la barra */
  xColumna: number;
  anchoColumna: number;
}

/**
 * Consumo de IA y costo estimado para el administrador (RF-33): llamadas, tokens y costo por día, por
 * función (roadmap y Lucy) y por modelo, con la proyección mensual. Los montos son estimaciones con los
 * precios de referencia del backend (AI_PRECIOS), en USD. Contrato: docs/api/consumo-ia.md.
 */
@Component({
  selector: 'app-admin-consumo-ia',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NavbarAdminComponent],
  templateUrl: './admin-consumo-ia.component.html'
})
export class AdminConsumoIaComponent implements OnInit, OnDestroy {
  readonly ancho = ANCHO;
  readonly alto = ALTO;
  readonly margenIzq = MARGEN_IZQ;
  readonly margenDer = MARGEN_DER;
  readonly baseY = ALTO - MARGEN_INF;
  readonly rapidos = [7, 30, 90];

  reporte: ReporteConsumoIa | null = null;
  cargando = true;
  error = '';

  /** Días del periodo rápido elegido; null si es un rango personalizado */
  periodo: number | null = 30;
  desde = '';
  hasta = '';
  errorRango = '';

  metrica: MetricaConsumo = 'costo';
  barras: BarraConsumo[] = [];
  /** Marcas del eje Y: valor y posición */
  marcasY: { valor: number; y: number }[] = [];
  /** Índice de la barra bajo el puntero o el teclado */
  activa: number | null = null;
  verTabla = false;

  private sub?: Subscription;

  constructor(private consumoIa: ConsumoIaService) {}

  ngOnInit(): void {
    this.elegirPeriodo(30);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  // ---------- Periodo ----------

  elegirPeriodo(dias: number): void {
    this.periodo = dias;
    const hoy = new Date();
    const inicio = new Date(hoy);
    inicio.setDate(hoy.getDate() - (dias - 1));
    this.hasta = aIso(hoy);
    this.desde = aIso(inicio);
    this.cargar();
  }

  aplicarRango(): void {
    this.errorRango = '';
    if (!this.desde || !this.hasta) {
      this.errorRango = 'Elige la fecha inicial y la final.';
      return;
    }
    if (this.desde > this.hasta) {
      this.errorRango = 'La fecha inicial no puede ser posterior a la final.';
      return;
    }
    this.periodo = null;
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.sub?.unsubscribe();
    this.sub = this.consumoIa
      .reporte(this.desde, this.hasta)
      .pipe(finalize(() => (this.cargando = false)))
      .subscribe({
        next: (reporte) => {
          this.reporte = reporte;
          this.activa = null;
          this.construirGrafico();
        },
        error: (err) => {
          const api = leerErrorApi(err);
          if (api.status === 400 && api.message) {
            this.errorRango = api.message;
            return;
          }
          this.error = api.status === 403
            ? 'Solo un administrador puede ver el consumo de IA.'
            : mensajeErrorInesperado(api);
        }
      });
  }

  // ---------- Gráfico ----------

  elegirMetrica(metrica: MetricaConsumo): void {
    this.metrica = metrica;
    this.construirGrafico();
  }

  valorDe(dia: ConsumoDiaIa, metrica: MetricaConsumo = this.metrica): number {
    switch (metrica) {
      case 'costo':
        return dia.costoEstimado ?? 0;
      case 'tokens':
        return (dia.tokensEntrada ?? 0) + (dia.tokensSalida ?? 0);
      default:
        return dia.llamadas ?? 0;
    }
  }

  construirGrafico(): void {
    const dias = this.reporte?.porDia ?? [];
    if (!dias.length) {
      this.barras = [];
      this.marcasY = [];
      return;
    }
    const maximo = escalaAmigable(Math.max(...dias.map((d) => this.valorDe(d))));
    const altoPlot = this.baseY - MARGEN_SUP;
    const anchoPlot = ANCHO - MARGEN_IZQ - MARGEN_DER;
    const columna = anchoPlot / dias.length;
    // Barras delgadas con 2 px de separación mínima
    const anchoBarra = Math.max(1, Math.min(24, columna - 2));
    this.barras = dias.map((dia, i) => {
      const valor = this.valorDe(dia);
      const alto = maximo > 0 ? (valor / maximo) * altoPlot : 0;
      const xColumna = MARGEN_IZQ + i * columna;
      return {
        dia,
        x: xColumna + (columna - anchoBarra) / 2,
        y: this.baseY - alto,
        ancho: anchoBarra,
        alto,
        xColumna,
        anchoColumna: columna
      };
    });
    this.marcasY = [0, 0.5, 1].map((f) => ({ valor: maximo * f, y: this.baseY - altoPlot * f }));
  }

  /** Barra con la punta redondeada (4 px) y la base recta sobre el eje */
  rutaBarra(b: BarraConsumo): string {
    if (b.alto <= 0) {
      return '';
    }
    const r = Math.min(4, b.ancho / 2, b.alto);
    const { x, y, ancho, alto } = b;
    return `M${x},${y + alto} V${y + r} Q${x},${y} ${x + r},${y} H${x + ancho - r} Q${x + ancho},${y} ${x + ancho},${y + r} V${y + alto} Z`;
  }

  /** El puntero elige la columna por su posición: toda la columna es el área de hover */
  alMoverPuntero(evento: MouseEvent, svg: Element): void {
    const caja = svg.getBoundingClientRect();
    if (!caja.width || !this.barras.length) {
      return;
    }
    const x = ((evento.clientX - caja.left) / caja.width) * ANCHO;
    const columna = this.barras[0].anchoColumna;
    const i = Math.floor((x - MARGEN_IZQ) / columna);
    this.activa = i >= 0 && i < this.barras.length ? i : null;
  }

  alTeclado(evento: KeyboardEvent): void {
    if (!this.barras.length) {
      return;
    }
    const actual = this.activa ?? -1;
    if (evento.key === 'ArrowRight') {
      this.activa = Math.min(this.barras.length - 1, actual + 1);
      evento.preventDefault();
    } else if (evento.key === 'ArrowLeft') {
      this.activa = Math.max(0, actual < 0 ? this.barras.length - 1 : actual - 1);
      evento.preventDefault();
    } else if (evento.key === 'Escape') {
      this.activa = null;
    }
  }

  /** Posición horizontal del tooltip en % del ancho, sin salirse del gráfico */
  posicionTooltip(b: BarraConsumo): number {
    const centro = ((b.xColumna + b.anchoColumna / 2) / ANCHO) * 100;
    return Math.min(82, Math.max(18, centro));
  }

  /** Fechas del eje X: la primera, la del medio y la última */
  get marcasX(): BarraConsumo[] {
    const n = this.barras.length;
    if (n <= 2) {
      return this.barras;
    }
    return [this.barras[0], this.barras[Math.floor((n - 1) / 2)], this.barras[n - 1]];
  }

  get diasConConsumo(): ConsumoDiaIa[] {
    return (this.reporte?.porDia ?? []).filter((d) => d.llamadas > 0);
  }

  // ---------- Formato ----------

  /** USD: con centavos, o con 4 decimales si es menos de un centavo */
  usd(valor: number | null | undefined): string {
    const v = valor ?? 0;
    const decimales = v !== 0 && Math.abs(v) < 0.01 ? 4 : 2;
    return v.toLocaleString('es', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  }

  numero(valor: number | null | undefined): string {
    return (valor ?? 0).toLocaleString('es');
  }

  /** Valor de la medida activa con su unidad, para tooltip y eje */
  textoMetrica(valor: number, metrica: MetricaConsumo = this.metrica): string {
    if (metrica === 'costo') {
      return `${this.usd(valor)} USD`;
    }
    return metrica === 'tokens' ? `${compacto(valor)} tokens` : `${this.numero(valor)} llamadas`;
  }

  etiquetaEje(valor: number): string {
    return this.metrica === 'costo' ? `$${this.usd(valor)}` : compacto(valor);
  }

  fechaCorta(iso: string): string {
    const [anio, mes, dia] = iso.split('-').map(Number);
    return new Date(anio, mes - 1, dia).toLocaleDateString('es', { day: 'numeric', month: 'short' });
  }

  nombreModulo(modulo: string): string {
    return modulo === 'ASISTENTE' ? 'Lucy (asistente)' : modulo === 'ROADMAP' ? 'Roadmap' : modulo;
  }

  /** Parte del costo total que lleva un grupo, 0 a 100 */
  parte(costo: number): number {
    const total = this.reporte?.totales.costoEstimado ?? 0;
    return total > 0 ? Math.round((costo / total) * 100) : 0;
  }

  textoPrecio(precio: PrecioModeloIa | null): string {
    return precio
      ? `${this.usd(precio.entradaPorMillon)} / ${this.usd(precio.salidaPorMillon)} USD por millón (entrada / salida)`
      : 'Sin precio de referencia';
  }
}

/** yyyy-MM-dd en la hora local */
export function aIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Redondea el máximo del eje hacia arriba a 1, 2 o 5 × 10^n; 0 si no hay datos */
export function escalaAmigable(maximo: number): number {
  if (!Number.isFinite(maximo) || maximo <= 0) {
    return 0;
  }
  const potencia = Math.pow(10, Math.floor(Math.log10(maximo)));
  const base = maximo / potencia;
  const paso = base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10;
  return paso * potencia;
}

/** 12 300 → "12,3 mil"; 2 500 000 → "2,5 M" */
function compacto(valor: number): string {
  if (Math.abs(valor) >= 1_000_000) {
    return `${(valor / 1_000_000).toLocaleString('es', { maximumFractionDigits: 1 })} M`;
  }
  if (Math.abs(valor) >= 1_000) {
    return `${(valor / 1_000).toLocaleString('es', { maximumFractionDigits: 1 })} mil`;
  }
  return valor.toLocaleString('es', { maximumFractionDigits: 0 });
}

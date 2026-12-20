/** Consumo de IA y costo estimado (RF-33). Contrato: docs/api/consumo-ia.md. Montos en USD */

/** USD por millón de tokens */
export interface PrecioModeloIa {
  modelo: string;
  entradaPorMillon: number;
  salidaPorMillon: number;
}

export interface ModeloActivoIa {
  proveedor: string;
  modelo: string;
  /** `false` con la plantilla local (no usa un proveedor externo ni cuesta) */
  externo: boolean;
  precio: PrecioModeloIa | null;
}

export interface TotalesConsumoIa {
  llamadas: number;
  exitosas: number;
  degradadas: number;
  plantilla: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimado: number;
  costoPromedioPorLlamada: number;
  proyeccionMensual: number;
  usuarios: number;
  /** Hubo consumo de modelos sin precio en la tabla: el costo es un mínimo */
  modelosSinPrecio: boolean;
}

export interface ConsumoModuloIa {
  modulo: 'ROADMAP' | 'ASISTENTE' | string;
  llamadas: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimado: number;
}

export interface ConsumoModeloIa {
  proveedor: string;
  modelo: string | null;
  llamadas: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimado: number;
  precio: PrecioModeloIa | null;
}

export interface ConsumoDiaIa {
  /** yyyy-MM-dd */
  fecha: string;
  llamadas: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimado: number;
}

/** Cuerpo de `GET /v1/admin/consumo-ia` */
export interface ReporteConsumoIa {
  desde: string;
  hasta: string;
  dias: number;
  moneda: string;
  modeloActivo: ModeloActivoIa;
  totales: TotalesConsumoIa;
  porModulo: ConsumoModuloIa[];
  porModelo: ConsumoModeloIa[];
  porDia: ConsumoDiaIa[];
  preciosReferencia: PrecioModeloIa[];
}

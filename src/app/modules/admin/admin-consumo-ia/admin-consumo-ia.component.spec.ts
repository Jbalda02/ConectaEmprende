import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { AdminConsumoIaComponent, aIso, escalaAmigable } from './admin-consumo-ia.component';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../../testing/proveedores-prueba';
import { jwtQueVenceEn } from '../../../../testing/jwt-prueba';
import { errorApi } from '../../../../testing/qr-prueba';
import { environment } from '../../../../environments/environment';
import { ReporteConsumoIa } from '../../../core/types/consumo-ia.types';

const URL_CONSUMO = `${environment.api_url}/v1/admin/consumo-ia`;

/** Tres días: Opus y Haiku el primero, nada el segundo, Haiku y una plantilla el tercero */
function reportePrueba(extra: Partial<ReporteConsumoIa> = {}): ReporteConsumoIa {
  const precioHaiku = { modelo: 'claude-haiku-5-5', entradaPorMillon: 0.1, salidaPorMillon: 0.5 };
  const precioOpus = { modelo: 'claude-opus-5-5', entradaPorMillon: 4, salidaPorMillon: 20 };
  return {
    desde: '2026-12-01', hasta: '2026-12-03', dias: 3, moneda: 'USD',
    modeloActivo: { proveedor: 'anthropic', modelo: 'claude-haiku-5-5', externo: true, precio: precioHaiku },
    totales: {
      llamadas: 6, exitosas: 4, degradadas: 1, plantilla: 1, tokensEntrada: 9000, tokensSalida: 4000,
      costoEstimado: 0.0344, costoPromedioPorLlamada: 0.0086, proyeccionMensual: 0.344, usuarios: 2,
      modelosSinPrecio: false
    },
    porModulo: [
      { modulo: 'ROADMAP', llamadas: 3, tokensEntrada: 6000, tokensSalida: 3000, costoEstimado: 0.0258 },
      { modulo: 'ASISTENTE', llamadas: 3, tokensEntrada: 3000, tokensSalida: 1000, costoEstimado: 0.0086 }
    ],
    porModelo: [
      { proveedor: 'anthropic', modelo: 'claude-opus-5-5', llamadas: 1, tokensEntrada: 3000, tokensSalida: 1000, costoEstimado: 0.032, precio: precioOpus },
      { proveedor: 'anthropic', modelo: 'claude-haiku-5-5', llamadas: 4, tokensEntrada: 6000, tokensSalida: 3000, costoEstimado: 0.0024, precio: precioHaiku },
      { proveedor: 'plantilla', modelo: null, llamadas: 1, tokensEntrada: 0, tokensSalida: 0, costoEstimado: 0, precio: null }
    ],
    porDia: [
      { fecha: '2026-12-01', llamadas: 3, tokensEntrada: 5000, tokensSalida: 2000, costoEstimado: 0.033 },
      { fecha: '2026-12-02', llamadas: 0, tokensEntrada: 0, tokensSalida: 0, costoEstimado: 0 },
      { fecha: '2026-12-03', llamadas: 3, tokensEntrada: 4000, tokensSalida: 2000, costoEstimado: 0.0014 }
    ],
    preciosReferencia: [precioHaiku, precioOpus],
    ...extra
  };
}

describe('AdminConsumoIaComponent (consumo de IA en el panel)', () => {
  let fixture: ComponentFixture<AdminConsumoIaComponent>;
  let componente: AdminConsumoIaComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    localStorage.setItem('perfil', JSON.stringify({ id: 1, nombreRol: 'ADMINISTRADOR' }));
    await TestBed.configureTestingModule({
      imports: [AdminConsumoIaComponent],
      providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminConsumoIaComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function pedido(): TestRequest {
    return http.expectOne((req) => req.url === URL_CONSUMO);
  }

  function cargar(reporte = reportePrueba()): TestRequest {
    const req = pedido();
    req.flush(reporte);
    fixture.detectChanges();
    return req;
  }

  it('pide los últimos 30 días con la sesión del administrador', () => {
    const req = cargar();
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    const hoy = new Date();
    const inicio = new Date(hoy);
    inicio.setDate(hoy.getDate() - 29);
    expect(req.request.params.get('hasta')).toBe(aIso(hoy));
    expect(req.request.params.get('desde')).toBe(aIso(inicio));
  });

  it('muestra el costo estimado, la proyección, los tokens y las llamadas', () => {
    cargar();
    expect(html().querySelector('.consumo-costo')?.textContent).toContain('0,03 USD');
    expect(html().querySelector('.consumo-proyeccion')?.textContent).toContain('0,34');
    expect(html().querySelector('.consumo-tokens')?.textContent).toContain('13.000');
    expect(html().querySelector('.consumo-llamadas')?.textContent).toContain('2 usuarios');
    expect(html().querySelector('.consumo-modelo')?.textContent).toContain('claude-haiku-5-5');
    expect(html().querySelector('.consumo-degradadas')).not.toBeNull();
    expect(html().querySelector('.consumo-sin-precio')).toBeNull();
  });

  it('separa el consumo de Roadmap y de Lucy y lista los modelos', () => {
    cargar();
    const modulos = html().querySelector('.consumo-por-modulo')?.textContent ?? '';
    expect(modulos).toContain('Roadmap');
    expect(modulos).toContain('Lucy (asistente)');
    expect(modulos).toContain('75 %');
    const modelos = html().querySelector('.consumo-por-modelo')?.textContent ?? '';
    expect(modelos).toContain('claude-opus-5-5');
    expect(modelos).toContain('Plantilla local, sin costo');
  });

  it('el gráfico tiene una barra por día y un tooltip al recorrerlo con el teclado', () => {
    cargar();
    expect(componente.barras.length).toBe(3);
    // El día sin consumo no dibuja barra
    const barras = Array.from(html().querySelectorAll('path.consumo-barra')).map((b) => b.getAttribute('d'));
    expect(barras[1]).toBeFalsy();
    expect(barras[0]).toContain('Q');

    const grafico = html().querySelector<SVGElement>('.consumo-grafico svg')!;
    grafico.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(html().querySelector('.consumo-tooltip')?.textContent).toContain('0,03 USD');
    grafico.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(html().querySelector('.consumo-tooltip')).toBeNull();
  });

  it('cambia la medida del gráfico y ofrece la vista de tabla con los días con consumo', () => {
    cargar();
    const botones = html().querySelectorAll<HTMLButtonElement>('.consumo-metrica');
    botones[1].click();
    fixture.detectChanges();
    expect(componente.metrica).toBe('tokens');
    expect(componente.marcasY[2].valor).toBe(10000);

    html().querySelector<HTMLButtonElement>('.consumo-ver-tabla')!.click();
    fixture.detectChanges();
    const filas = html().querySelectorAll('.consumo-tabla-dias tbody tr');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('01/12/2026');
  });

  it('los periodos rápidos y el rango personalizado vuelven a pedir el reporte', () => {
    cargar();
    html().querySelectorAll<HTMLButtonElement>('.consumo-rapido')[0].click();
    const siete = pedido();
    expect(componente.periodo).toBe(7);
    siete.flush(reportePrueba());

    componente.desde = '2026-12-05';
    componente.hasta = '2026-12-01';
    componente.aplicarRango();
    fixture.detectChanges();
    expect(html().querySelector('.consumo-error-rango')?.textContent).toContain('no puede ser posterior');

    componente.desde = '2026-11-01';
    componente.aplicarRango();
    const rango = pedido();
    expect(rango.request.params.get('desde')).toBe('2026-11-01');
    expect(rango.request.params.get('hasta')).toBe('2026-12-01');
    expect(componente.periodo).toBeNull();
    rango.flush(reportePrueba());
  });

  it('muestra el error de rango del backend y el de permisos', () => {
    pedido().flush(errorApi(400, 'DATOS_INVALIDOS', 'El periodo no puede superar 366 días.'), { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(html().querySelector('.consumo-error-rango')?.textContent).toContain('366 días');

    componente.cargar();
    pedido().flush(errorApi(403, 'ACCESO_DENEGADO', 'Acceso denegado'), { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(html().querySelector('.consumo-error')?.textContent).toContain('Solo un administrador');
  });

  it('la escala del eje redondea a 1, 2 o 5 por potencia de 10', () => {
    cargar();
    expect(escalaAmigable(0)).toBe(0);
    expect(escalaAmigable(0.033)).toBeCloseTo(0.05, 10);
    expect(escalaAmigable(7000)).toBe(10000);
    expect(escalaAmigable(150)).toBe(200);
    expect(escalaAmigable(1)).toBe(1);
  });
});

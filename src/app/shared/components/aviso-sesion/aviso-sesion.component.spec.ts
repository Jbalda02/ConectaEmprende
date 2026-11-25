import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, Observable, of } from 'rxjs';

import { AvisoSesionComponent } from './aviso-sesion.component';
import { SesionService } from '../../../core/services/sesion.service';
import { EstadoSesion, ResultadoRenovacion } from '../../../core/types/sesion.types';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

class SesionServiceFalso {
  estado$ = new BehaviorSubject<EstadoSesion>({ tipo: 'sin-sesion', expiraEn: null, minutosRestantes: null });
  puedeRenovar = false;
  sesionNoRenovable = false;
  mensajeNoRenovable: string | null = null;
  resultadoRenovacion: ResultadoRenovacion = 'renovada';
  iniciar = jasmine.createSpy('iniciar');
  get estado(): EstadoSesion {
    return this.estado$.value;
  }
  seguirConectado(): Observable<ResultadoRenovacion> {
    return of(this.resultadoRenovacion);
  }
}

describe('AvisoSesionComponent (RF-39)', () => {
  let fixture: ComponentFixture<AvisoSesionComponent>;
  let sesion: SesionServiceFalso;

  const porVencer = (minutos: number, expiraEn = 1000): EstadoSesion => ({
    tipo: 'por-vencer',
    expiraEn,
    minutosRestantes: minutos
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function crear(puedeRenovar = false): Promise<void> {
    sesion = new SesionServiceFalso();
    sesion.puedeRenovar = puedeRenovar;
    await TestBed.configureTestingModule({
      imports: [AvisoSesionComponent],
      providers: [...PROVEEDORES_PRUEBA, { provide: SesionService, useValue: sesion }]
    }).compileComponents();
    fixture = TestBed.createComponent(AvisoSesionComponent);
    fixture.detectChanges();
  }

  it('arranca la vigilancia y no muestra nada con la sesión activa', async () => {
    await crear();
    expect(sesion.iniciar).toHaveBeenCalled();
    sesion.estado$.next({ tipo: 'activa', expiraEn: 1000, minutosRestantes: 30 });
    fixture.detectChanges();
    expect(html().querySelector('.aviso-sesion')).toBeNull();
    // La región viva queda en el DOM para que el aviso se anuncie al aparecer
    expect(html().querySelector('[role="status"][aria-live="polite"]')).not.toBeNull();
  });

  it('muestra el aviso con el tiempo restante y sin "Seguir conectado" si no hay renovación', async () => {
    await crear();
    sesion.estado$.next(porVencer(4));
    fixture.detectChanges();
    const texto = html().textContent ?? '';
    expect(texto).toContain('Tu sesión está por vencer');
    expect(texto).toContain('Se cerrará en 4 minutos');
    expect(texto).toContain('tendrás que iniciar sesión otra vez');
    expect(html().querySelector('.aviso-sesion-renovar')).toBeNull();

    sesion.estado$.next(porVencer(1));
    fixture.detectChanges();
    expect(html().textContent).toContain('menos de un minuto');
  });

  it('"Entendido" oculta el aviso de ese token; con otro token vuelve a salir', async () => {
    await crear();
    sesion.estado$.next(porVencer(4, 1000));
    fixture.detectChanges();
    (html().querySelector('.aviso-sesion-descartar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(html().querySelector('.aviso-sesion')).toBeNull();

    sesion.estado$.next(porVencer(3, 1000));
    fixture.detectChanges();
    expect(html().querySelector('.aviso-sesion')).toBeNull();

    sesion.estado$.next(porVencer(5, 2000));
    fixture.detectChanges();
    expect(html().querySelector('.aviso-sesion')).not.toBeNull();
  });

  it('con renovación muestra "Seguir conectado" y avisa si falla', async () => {
    await crear(true);
    sesion.estado$.next(porVencer(2));
    fixture.detectChanges();
    const boton = html().querySelector('.aviso-sesion-renovar') as HTMLButtonElement;
    expect(boton.textContent).toContain('Seguir conectado');

    sesion.resultadoRenovacion = 'error';
    boton.click();
    fixture.detectChanges();
    expect(html().textContent).toContain('No pudimos extender tu sesión');
  });

  it('sesión no renovable: oculta "Seguir conectado" y muestra el mensaje del backend', async () => {
    await crear(true);
    sesion.estado$.next(porVencer(2));
    fixture.detectChanges();
    (html().querySelector('.aviso-sesion-renovar') as HTMLButtonElement).click();

    // Lo que hace SesionService ante 403 SESION_NO_RENOVABLE
    sesion.puedeRenovar = false;
    sesion.sesionNoRenovable = true;
    sesion.mensajeNoRenovable = 'Tu sesión alcanzó su duración máxima.';
    fixture.detectChanges();
    expect(html().querySelector('.aviso-sesion-renovar')).toBeNull();
    expect(html().querySelector('.aviso-sesion-no-renovable')?.textContent).toContain('duración máxima');
    expect(html().textContent).not.toContain('No pudimos extender');
  });

  it('los botones miden al menos 44 × 44 px (RNF-01)', async () => {
    await crear(true);
    sesion.estado$.next(porVencer(2));
    fixture.detectChanges();
    const botones = Array.from(html().querySelectorAll('button'));
    expect(botones.length).toBe(2);
    for (const boton of botones) {
      expect(boton.className).toContain('min-h-[44px]');
      expect(boton.className).toContain('min-w-[44px]');
    }
  });
});

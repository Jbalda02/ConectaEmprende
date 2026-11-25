import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { SesionService, esRutaPrivada } from './sesion.service';
import { AuthService } from '../../modules/auth/auth.service';
import {
  CONFIG_SESION,
  ConfigSesion,
  MENSAJE_SESION_EXPIRADA,
  RENOVADOR_SESION,
  RenovadorSesion,
  ResultadoRenovacion
} from '../types/sesion.types';
import { jwtQueVenceEn } from '../../../testing/jwt-prueba';

@Component({ standalone: true, template: '' })
class VaciaComponent {}

const RUTAS = ['panel', 'admin', 'login', 'restablecer-contrasena'].map((path) => ({ path, component: VaciaComponent }));
const ESTADO_LOGIN = { state: { aviso: MENSAJE_SESION_EXPIRADA, tipoAviso: 'advertencia' } };

describe('SesionService (RF-39)', () => {
  let servicio: SesionService;
  let router: Router;
  let navigate: jasmine.Spy;

  function configurar(opciones: {
    config?: Partial<ConfigSesion>;
    renovador?: RenovadorSesion | null;
    plataforma?: string;
  } = {}): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
        provideRouter(RUTAS),
        { provide: CONFIG_SESION, useValue: { avisoMinutos: 5, intervaloRevisionMs: 1000, ...opciones.config } },
        { provide: RENOVADOR_SESION, useValue: opciones.renovador ?? null },
        ...(opciones.plataforma ? [{ provide: PLATFORM_ID, useValue: opciones.plataforma }] : [])
      ]
    });
    servicio = TestBed.inject(SesionService);
    router = TestBed.inject(Router);
    navigate = spyOn(router, 'navigate').and.callThrough();
  }

  /** Navega a `url` y arranca la vigilancia, como tras la primera navegación de la app */
  function arrancarEn(url: string): void {
    router.navigateByUrl(url);
    tick();
    servicio.iniciar();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('sin token queda sin sesión', fakeAsync(() => {
    configurar();
    arrancarEn('/panel');
    expect(servicio.estado.tipo).toBe('sin-sesion');
    servicio.detener();
  }));

  it('avisa a los minutos configurados y al vencer cierra la sesión y va al login con el mensaje', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(10 * 60));
    localStorage.setItem('perfil', '{"nombreRol":"EMPRENDEDOR"}');
    arrancarEn('/panel');

    expect(servicio.estado.tipo).toBe('activa');
    expect(servicio.estado.minutosRestantes).toBe(10);

    tick(5 * 60_000 - 2000);
    expect(servicio.estado.tipo).toBe('activa');

    tick(2000);
    expect(servicio.estado.tipo).toBe('por-vencer');
    expect(servicio.estado.minutosRestantes).toBe(5);

    tick(4 * 60_000 + 30_000);
    expect(servicio.estado.minutosRestantes).toBe(1);
    expect(navigate).not.toHaveBeenCalledWith(['/login'], jasmine.anything());

    tick(31_000);
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('perfil')).toBeNull();
    expect(servicio.estado.tipo).toBe('sin-sesion');
    expect(navigate).toHaveBeenCalledOnceWith(['/login'], ESTADO_LOGIN);
    flush();
    expect(router.url).toBe('/login');
    servicio.detener();
  }));

  it('respeta otro tiempo de aviso configurado', fakeAsync(() => {
    configurar({ config: { avisoMinutos: 2 } });
    localStorage.setItem('token', jwtQueVenceEn(3 * 60));
    arrancarEn('/panel');
    expect(servicio.estado.tipo).toBe('activa');
    tick(61_000);
    expect(servicio.estado.tipo).toBe('por-vencer');
    servicio.detener();
  }));

  it('un token viejo en una página pública solo se limpia, sin redirigir', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(-60));
    arrancarEn('/panel');
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    servicio.detener();
  }));

  it('un token vencido en una ruta privada lleva al login con el mensaje', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(-60));
    arrancarEn('/admin');
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledOnceWith(['/login'], ESTADO_LOGIN);
    flush();
    servicio.detener();
  }));

  it('no redirige si vence durante el restablecimiento de contraseña (se perdería el enlace)', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(30));
    arrancarEn('/restablecer-contrasena');
    tick(31_000);
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    servicio.detener();
  }));

  it('reacciona al login de otra pestaña (evento storage) y al login en esta', fakeAsync(() => {
    configurar();
    arrancarEn('/panel');
    expect(servicio.estado.tipo).toBe('sin-sesion');

    localStorage.setItem('token', jwtQueVenceEn(60 * 60));
    window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    expect(servicio.estado.tipo).toBe('activa');

    TestBed.inject(AuthService).logout();
    expect(servicio.estado.tipo).toBe('sin-sesion');

    TestBed.inject(AuthService).guardarToken(jwtQueVenceEn(2 * 60));
    expect(servicio.estado.tipo).toBe('por-vencer');
    servicio.detener();
  }));

  it('si otra pestaña limpió primero el token vencido, esta también lleva al login', fakeAsync(() => {
    // Revisión lenta: la otra pestaña se adelanta a esta
    configurar({ config: { intervaloRevisionMs: 60_000 } });
    localStorage.setItem('token', jwtQueVenceEn(2));
    arrancarEn('/panel');
    tick(2500);
    expect(navigate).not.toHaveBeenCalled();
    // La otra pestaña cerró la sesión antes de la siguiente revisión de esta
    localStorage.removeItem('token');
    window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    expect(navigate).toHaveBeenCalledOnceWith(['/login'], ESTADO_LOGIN);
    flush();
    servicio.detener();
  }));

  it('si otra pestaña cierra la sesión vigente, esta solo deja de vigilarla', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(3600));
    arrancarEn('/panel');
    localStorage.removeItem('token');
    window.dispatchEvent(new StorageEvent('storage', { key: 'token' }));
    expect(servicio.estado.tipo).toBe('sin-sesion');
    expect(navigate).not.toHaveBeenCalled();
    servicio.detener();
  }));

  it('sin renovador no ofrece "Seguir conectado" (no hay endpoint en el contrato)', fakeAsync(() => {
    configurar();
    localStorage.setItem('token', jwtQueVenceEn(60));
    arrancarEn('/panel');
    expect(servicio.puedeRenovar).toBeFalse();
    let resultado: ResultadoRenovacion | undefined;
    servicio.seguirConectado().subscribe((r) => (resultado = r));
    expect(resultado).toBe('no-disponible');
    servicio.detener();
  }));

  it('con renovador guarda el token nuevo y sale del estado por vencer', fakeAsync(() => {
    const nuevo = jwtQueVenceEn(5 * 60 * 60);
    const renovador: RenovadorSesion = { renovar: () => of(nuevo) };
    configurar({ renovador });
    localStorage.setItem('token', jwtQueVenceEn(60));
    arrancarEn('/panel');
    expect(servicio.estado.tipo).toBe('por-vencer');

    let resultado: ResultadoRenovacion | undefined;
    servicio.seguirConectado().subscribe((r) => (resultado = r));
    expect(resultado).toBe('renovada');
    expect(localStorage.getItem('token')).toBe(nuevo);
    expect(servicio.estado.tipo).toBe('activa');
    servicio.detener();
  }));

  it('si la renovación falla por red emite error y conserva la sesión', fakeAsync(() => {
    const renovador: RenovadorSesion = { renovar: (): Observable<string> => throwError(() => new Error('401')) };
    configurar({ renovador });
    const token = jwtQueVenceEn(60);
    localStorage.setItem('token', token);
    arrancarEn('/panel');

    let resultado: ResultadoRenovacion | undefined;
    servicio.seguirConectado().subscribe((r) => (resultado = r));
    expect(resultado).toBe('error');
    expect(localStorage.getItem('token')).toBe(token);
    expect(servicio.puedeRenovar).toBeTrue();
    servicio.detener();
  }));

  function errorHttp(status: number, codigo: string, message: string): HttpErrorResponse {
    return new HttpErrorResponse({ status, error: { status, codigo, message, timestamp: 't' } });
  }

  it('403 SESION_NO_RENOVABLE: deja de ofrecer "Seguir conectado" y guarda el mensaje', fakeAsync(() => {
    const renovador: RenovadorSesion = {
      renovar: (): Observable<string> => throwError(() => errorHttp(403, 'SESION_NO_RENOVABLE', 'Duración máxima alcanzada.'))
    };
    configurar({ renovador });
    const token = jwtQueVenceEn(60);
    localStorage.setItem('token', token);
    arrancarEn('/panel');

    let resultado: ResultadoRenovacion | undefined;
    servicio.seguirConectado().subscribe((r) => (resultado = r));
    expect(resultado).toBe('no-renovable');
    expect(servicio.puedeRenovar).toBeFalse();
    expect(servicio.sesionNoRenovable).toBeTrue();
    expect(servicio.mensajeNoRenovable).toBe('Duración máxima alcanzada.');
    expect(localStorage.getItem('token')).toBe(token);

    // Con un token nuevo (otro login) vuelve a ofrecerse
    localStorage.setItem('token', jwtQueVenceEn(3600));
    expect(servicio.puedeRenovar).toBeTrue();
    servicio.detener();
  }));

  it('401 al renovar: cierra la sesión y va al login con el mensaje del backend', fakeAsync(() => {
    const renovador: RenovadorSesion = {
      renovar: (): Observable<string> =>
        throwError(() => errorHttp(401, 'NO_AUTENTICADO', 'Debes iniciar sesión para acceder a este recurso'))
    };
    configurar({ renovador });
    localStorage.setItem('token', jwtQueVenceEn(60));
    arrancarEn('/panel');

    let resultado: ResultadoRenovacion | undefined;
    servicio.seguirConectado().subscribe((r) => (resultado = r));
    expect(resultado).toBe('sesion-cerrada');
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      state: { aviso: 'Debes iniciar sesión para acceder a este recurso', tipoAviso: 'advertencia' }
    });
    flush();
    servicio.detener();
  }));

  it('en el servidor (SSR) no lee el token ni programa temporizadores', fakeAsync(() => {
    configurar({ plataforma: 'server' });
    servicio.iniciar();
    tick(10_000);
    expect(servicio.estado.tipo).toBe('sin-sesion');
    // Sin detener(): fakeAsync fallaría si hubiera quedado un setInterval pendiente
  }));

  it('esRutaPrivada reconoce /admin y /emprendedor', () => {
    expect(esRutaPrivada('/admin')).toBeTrue();
    expect(esRutaPrivada('/admin/blog?x=1')).toBeTrue();
    expect(esRutaPrivada('/emprendedor/gestion')).toBeTrue();
    expect(esRutaPrivada('/administracion-publica')).toBeFalse();
    expect(esRutaPrivada('/inicio')).toBeFalse();
  });
});

import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { SesionGuard, MENSAJE_INICIA_SESION } from './sesion.guard';
import { MENSAJE_SESION_EXPIRADA } from '../types/sesion.types';
import { PROVEEDORES_PRUEBA } from '../../../testing/proveedores-prueba';
import { jwtQueVenceEn } from '../../../testing/jwt-prueba';

const ruta = (data: Record<string, unknown> = {}) => ({ data } as unknown as ActivatedRouteSnapshot);

describe('SesionGuard (autoevaluación con sesión, docs/api/qr.md 4.2)', () => {
  let navigate: jasmine.Spy;

  function configurar(plataforma = 'browser'): SesionGuard {
    TestBed.configureTestingModule({ providers: [...PROVEEDORES_PRUEBA, { provide: PLATFORM_ID, useValue: plataforma }] });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    return TestBed.inject(SesionGuard);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('con sesión vigente deja pasar', () => {
    localStorage.setItem('token', jwtQueVenceEn(3600));
    expect(configurar().canActivate(ruta())).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sin sesión va al login con el aviso de la ruta', () => {
    const guard = configurar();
    expect(guard.canActivate(ruta({ avisoLogin: 'Inicia sesión para responder la autoevaluación.' }))).toBeFalse();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      state: { aviso: 'Inicia sesión para responder la autoevaluación.', tipoAviso: 'advertencia' }
    });
  });

  it('sin aviso en la ruta usa el genérico', () => {
    expect(configurar().canActivate(ruta())).toBeFalse();
    expect(navigate).toHaveBeenCalledWith(['/login'], { state: { aviso: MENSAJE_INICIA_SESION, tipoAviso: 'advertencia' } });
  });

  it('con el token vencido cierra la sesión y va al login con el aviso de sesión expirada', () => {
    localStorage.setItem('token', jwtQueVenceEn(-60));
    localStorage.setItem('perfil', JSON.stringify({ nombreRol: 'EMPRENDEDOR' }));
    expect(configurar().canActivate(ruta())).toBeFalse();
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { state: { aviso: MENSAJE_SESION_EXPIRADA, tipoAviso: 'advertencia' } });
  });

  it('pasa la ruta pedida como returnUrl para volver tras el login', () => {
    const guard = configurar();
    expect(guard.canActivate(ruta({ avisoLogin: 'Aviso' }), { url: '/autoevaluacion/5/24' } as RouterStateSnapshot)).toBeFalse();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/autoevaluacion/5/24' },
      state: { aviso: 'Aviso', tipoAviso: 'advertencia' }
    });
  });

  it('con el token vencido también conserva el returnUrl', () => {
    localStorage.setItem('token', jwtQueVenceEn(-60));
    const guard = configurar();
    guard.canActivate(ruta(), { url: '/autoevaluacion/5/24' } as RouterStateSnapshot);
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      state: { aviso: MENSAJE_SESION_EXPIRADA, tipoAviso: 'advertencia' },
      queryParams: { returnUrl: '/autoevaluacion/5/24' }
    });
  });

  it('en SSR deja pasar (el guard vuelve a correr en el navegador)', () => {
    expect(configurar('server').canActivate(ruta())).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
  });
});

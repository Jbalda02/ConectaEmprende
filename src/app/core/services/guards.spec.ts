import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';

import { AuthGuard } from './auth.guard';
import { RoleGuard } from './role.guard';
import { MENSAJE_SESION_EXPIRADA } from '../types/sesion.types';
import { PROVEEDORES_PRUEBA } from '../../../testing/proveedores-prueba';
import { jwtQueVenceEn } from '../../../testing/jwt-prueba';

const estadoRuta = (url: string) => ({ url } as RouterStateSnapshot);
const rutaConRoles = (roles: string[]) => ({ data: { roles } } as unknown as ActivatedRouteSnapshot);

describe('Guards de sesión', () => {
  let navigate: jasmine.Spy;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: PROVEEDORES_PRUEBA });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });

  afterEach(() => localStorage.clear());

  function iniciarSesion(segundos: number, rol = 'EMPRENDEDOR'): void {
    localStorage.setItem('token', jwtQueVenceEn(segundos));
    localStorage.setItem('perfil', JSON.stringify({ nombreRol: rol }));
  }

  describe('AuthGuard', () => {
    it('con sesión abierta deja abrir el enlace del correo /restablecer-contrasena?token=...', () => {
      iniciarSesion(3600);
      const guard = TestBed.inject(AuthGuard);
      expect(guard.canActivate({} as ActivatedRouteSnapshot, estadoRuta('/restablecer-contrasena?token=abc'))).toBeTrue();
      expect(navigate).not.toHaveBeenCalled();
      // La sesión se conserva hasta restablecer con éxito
      expect(localStorage.getItem('token')).not.toBeNull();
    });

    it('con sesión abierta sigue mandando a /inicio desde login y /recuperar-contrasena', () => {
      iniciarSesion(3600);
      const guard = TestBed.inject(AuthGuard);
      expect(guard.canActivate({} as ActivatedRouteSnapshot, estadoRuta('/recuperar-contrasena'))).toBeFalse();
      expect(guard.canActivate({} as ActivatedRouteSnapshot, estadoRuta('/login'))).toBeFalse();
      expect(navigate).toHaveBeenCalledWith(['/inicio']);
    });

    it('con la sesión vencida limpia y deja restablecer', () => {
      iniciarSesion(-60);
      const guard = TestBed.inject(AuthGuard);
      expect(guard.canActivate({} as ActivatedRouteSnapshot, estadoRuta('/restablecer-contrasena?token=abc'))).toBeTrue();
      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  describe('RoleGuard', () => {
    it('con el token vencido cierra la sesión y va al login con el mensaje (RF-39)', () => {
      iniciarSesion(-60, 'ADMINISTRADOR');
      const guard = TestBed.inject(RoleGuard);
      expect(guard.canActivate(rutaConRoles(['ADMINISTRADOR']), estadoRuta('/admin'))).toBeFalse();
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('perfil')).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/login'], {
        state: { aviso: MENSAJE_SESION_EXPIRADA, tipoAviso: 'advertencia' }
      });
    });

    it('con el token vigente y el rol correcto deja pasar', () => {
      iniciarSesion(3600, 'ADMINISTRADOR');
      const guard = TestBed.inject(RoleGuard);
      expect(guard.canActivate(rutaConRoles(['ADMINISTRADOR']), estadoRuta('/admin'))).toBeTrue();
      expect(navigate).not.toHaveBeenCalled();
    });
  });
});

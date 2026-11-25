import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withFetch } from '@angular/common/http';

import { PerfilService } from './perfil.service';
import { FotoPerfilService } from './foto-perfil.service';
import { CatalogoService } from './catalogo.service';
import { RenovadorSesionHttp } from './renovador-sesion-http.service';
import { AuthService } from '../../modules/auth/auth.service';
import { PROVEEDORES_PRUEBA_CON_INTERCEPTOR } from '../../../testing/proveedores-prueba';
import { environment } from '../../../environments/environment';
import { jwtQueVenceEn } from '../../../testing/jwt-prueba';
import { FOTO_PRUEBA as FOTO, perfilDePrueba } from '../../../testing/perfil-prueba';

const API_PERFIL = `${environment.api_url}${environment.api_usuarios}/perfil`;
describe('Servicios de perfil (RF-01, RF-02)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: PROVEEDORES_PRUEBA_CON_INTERCEPTOR });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('PerfilService', () => {
    it('al recibir el perfil guarda una copia local sin las URLs firmadas de la foto', () => {
      TestBed.inject(PerfilService).obtenerPerfil().subscribe();
      http.expectOne(API_PERFIL).flush(perfilDePrueba());

      const local = JSON.parse(localStorage.getItem('perfil') ?? '{}');
      expect(local.nombre).toBe('Ana');
      expect(local.fotoUrl).toBeUndefined();
      expect(local.fotoMiniaturaUrl).toBeUndefined();
      expect(local.fotoUrlExpiraEn).toBeUndefined();
      expect(TestBed.inject(FotoPerfilService).foto?.fotoMiniaturaUrl).toBe(FOTO.fotoMiniaturaUrl);
    });

    it('si el correo cambió reemplaza el token por el jwtToken de la respuesta', () => {
      localStorage.setItem('token', 'token-viejo');
      const nuevo = jwtQueVenceEn(3600);
      TestBed.inject(PerfilService)
        .actualizarPerfil({ nombre: 'Ana', apellido: 'P', genero: 'Femenino', correo: 'nueva@uees.edu.ec', fechaNacimiento: '2001-05-10T00:00:00' })
        .subscribe();
      const peticion = http.expectOne(API_PERFIL);
      expect(peticion.request.method).toBe('PUT');
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-viejo');
      peticion.flush(perfilDePrueba({ correo: 'nueva@uees.edu.ec', jwtToken: nuevo }));

      expect(localStorage.getItem('token')).toBe(nuevo);
      expect(JSON.parse(localStorage.getItem('perfil') ?? '{}').jwtToken).toBeUndefined();
    });

    it('sube la foto como multipart con la parte "foto" y sin Content-Type fijo', () => {
      const archivo = new File([new Uint8Array([1, 2, 3])], 'yo.png', { type: 'image/png' });
      TestBed.inject(PerfilService).subirFoto(archivo).subscribe();
      const peticion = http.expectOne(`${API_PERFIL}/foto`);
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body instanceof FormData).toBeTrue();
      expect((peticion.request.body as FormData).get('foto')).toBe(archivo);
      expect(peticion.request.headers.has('Content-Type')).toBeFalse();
      peticion.flush(FOTO);
      expect(TestBed.inject(FotoPerfilService).foto?.fotoUrl).toBe(FOTO.fotoUrl);
    });

    it('al eliminar la foto la quita también de la barra', () => {
      const fotoPerfil = TestBed.inject(FotoPerfilService);
      fotoPerfil.establecer(FOTO);
      TestBed.inject(PerfilService).eliminarFoto().subscribe();
      const peticion = http.expectOne(`${API_PERFIL}/foto`);
      expect(peticion.request.method).toBe('DELETE');
      peticion.flush(null, { status: 204, statusText: 'No Content' });
      expect(fotoPerfil.foto).toBeNull();
    });
  });

  describe('FotoPerfilService', () => {
    it('pide las URLs de la miniatura una sola vez mientras sigan vigentes', () => {
      localStorage.setItem('token', 'token');
      const servicio = TestBed.inject(FotoPerfilService);
      let miniatura: string | null = 'sin-valor';
      servicio.miniatura$.subscribe((url) => (miniatura = url));

      servicio.asegurarCargada();
      servicio.asegurarCargada();
      http.expectOne(`${API_PERFIL}/foto`).flush(FOTO);
      servicio.asegurarCargada();
      http.expectNone(`${API_PERFIL}/foto`);
      expect(miniatura as string | null).toBe(FOTO.fotoMiniaturaUrl);
    });

    it('sin sesión no pide nada', () => {
      const servicio = TestBed.inject(FotoPerfilService);
      servicio.asegurarCargada();
      http.expectNone(`${API_PERFIL}/foto`);
      expect(servicio.foto).toBeNull();
    });

    it('si la imagen falla (URL vencida) pide URLs nuevas una sola vez por URL', () => {
      localStorage.setItem('token', 'token');
      const servicio = TestBed.inject(FotoPerfilService);
      servicio.establecer(FOTO);
      servicio.alFallarImagen(FOTO.fotoMiniaturaUrl);
      http.expectOne(`${API_PERFIL}/foto`).flush({ ...FOTO, fotoMiniaturaUrl: 'data:image/gif;base64,AAAA#nueva' });
      servicio.alFallarImagen(FOTO.fotoMiniaturaUrl);
      http.expectNone(`${API_PERFIL}/foto`);
      expect(servicio.foto?.fotoMiniaturaUrl).toBe('data:image/gif;base64,AAAA#nueva');
    });

    it('al cerrar sesión olvida la foto', () => {
      localStorage.setItem('token', 'token');
      const servicio = TestBed.inject(FotoPerfilService);
      servicio.establecer(FOTO);
      TestBed.inject(AuthService).logout();
      expect(servicio.foto).toBeNull();
    });
  });

  describe('CatalogoService', () => {
    it('lista con incluirInactivos solo cuando se pide (administración)', () => {
      const servicio = TestBed.inject(CatalogoService);
      servicio.listar('etapas').subscribe();
      servicio.listar('sectores', true).subscribe();
      http.expectOne(`${environment.api_url}/v1/catalogos/etapas`).flush([]);
      const conInactivos = http.expectOne((r) => r.url === `${environment.api_url}/v1/catalogos/sectores`);
      expect(conInactivos.request.params.get('incluirInactivos')).toBe('true');
      conInactivos.flush([]);
    });
  });

  describe('RenovadorSesionHttp (docs/api/sesion.md)', () => {
    it('POST /v1/auth/renovar-sesion sin cuerpo, con el token, y emite el jwtToken', () => {
      localStorage.setItem('token', 'token-vigente');
      let token: string | undefined;
      TestBed.inject(RenovadorSesionHttp).renovar().subscribe((t) => (token = t));
      const peticion = http.expectOne(`${environment.api_url}/v1/auth/renovar-sesion`);
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toBeNull();
      expect(peticion.request.headers.get('Authorization')).toBe('Bearer token-vigente');
      peticion.flush({ jwtToken: 'nuevo', expiraEn: 'x', inicioSesion: 'y', renovableHasta: 'z' });
      expect(token).toBe('nuevo');
    });
  });
});

describe('FotoPerfilService en el servidor (SSR)', () => {
  it('no pide URLs firmadas', () => {
    localStorage.setItem('token', 'token');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withFetch()), provideHttpClientTesting(), { provide: PLATFORM_ID, useValue: 'server' }]
    });
    const http = TestBed.inject(HttpTestingController);
    const servicio = TestBed.inject(FotoPerfilService);
    servicio.asegurarCargada();
    http.expectNone(`${API_PERFIL}/foto`);
    http.verify();
    expect(servicio.foto).toBeNull();
    localStorage.clear();
  });
});

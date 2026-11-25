import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { NavbarComponent } from './navbar.component';
import { FotoPerfilService } from '../../core/services/foto-perfil.service';
import { AuthService } from '../../modules/auth/auth.service';
import { PROVEEDORES_PRUEBA } from '../../../testing/proveedores-prueba';
import { FOTO_PRUEBA } from '../../../testing/perfil-prueba';
import { environment } from '../../../environments/environment';

describe('NavbarComponent: foto de perfil (RF-01)', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let http: HttpTestingController;
  const URL_FOTO = `${environment.api_url}/v1/usuarios/perfil/foto`;

  beforeEach(async () => {
    localStorage.setItem('token', 'token');
    localStorage.setItem('perfil', JSON.stringify({ nombre: 'Ana', nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({ imports: [NavbarComponent], providers: PROVEEDORES_PRUEBA }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('con sesión pide la miniatura y la muestra en lugar de la inicial', () => {
    http.expectOne(URL_FOTO).flush(FOTO_PRUEBA);
    fixture.detectChanges();
    const img = html().querySelector('.avatar-button img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(FOTO_PRUEBA.fotoMiniaturaUrl);
  });

  it('sin foto muestra la inicial', () => {
    http.expectOne(URL_FOTO).flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null });
    fixture.detectChanges();
    expect(html().querySelector('.avatar-button img')).toBeNull();
    expect(html().querySelector('.avatar-button .avatar-circle')?.textContent?.trim()).toBe('A');
  });

  it('si la miniatura falla (URL vencida) muestra la inicial y pide URLs nuevas una vez', () => {
    http.expectOne(URL_FOTO).flush(FOTO_PRUEBA);
    fixture.detectChanges();
    const fotoPerfil = TestBed.inject(FotoPerfilService);
    spyOn(fotoPerfil, 'alFallarImagen').and.callThrough();
    (html().querySelector('.avatar-button img') as HTMLImageElement).dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fotoPerfil.alFallarImagen).toHaveBeenCalledWith(FOTO_PRUEBA.fotoMiniaturaUrl);
    expect(html().querySelector('.avatar-button img')).toBeNull();
    http.expectOne(URL_FOTO).flush(FOTO_PRUEBA);
  });

  it('al cerrar sesión deja de mostrar la foto', () => {
    http.expectOne(URL_FOTO).flush(FOTO_PRUEBA);
    TestBed.inject(AuthService).logout();
    fixture.detectChanges();
    expect(html().querySelector('.avatar-button')).toBeNull();
  });
});

import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, distinctUntilChanged, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../modules/auth/auth.service';
import { FotoPerfil } from '../types/perfil.types';

const SIN_FOTO: FotoPerfil = { fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null };

/** Margen para pedir URLs nuevas antes de que venzan */
const MARGEN_VENCIMIENTO_MS = 30_000;

/**
 * Foto de perfil propia para la barra de navegación (RF-01). Las URLs firmadas vencen a los 15
 * minutos (RNF-18), así que viven solo en memoria: se piden con `GET /v1/usuarios/perfil/foto` cuando
 * hacen falta y otra vez si la imagen falla.
 */
@Injectable({
  providedIn: 'root'
})
export class FotoPerfilService {
  private readonly apiFoto = `${environment.api_url}${environment.api_usuarios}/perfil/foto`;
  private readonly fotoSubject = new BehaviorSubject<FotoPerfil | null>(null);

  /** URL de la miniatura (128 x 128) o null sin foto */
  readonly miniatura$: Observable<string | null> = this.fotoSubject.pipe(
    map((foto) => foto?.fotoMiniaturaUrl ?? null),
    distinctUntilChanged()
  );

  private cargando = false;
  /** URL que ya falló una vez: no se reintenta en bucle */
  private urlFallida: string | null = null;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.authService.isAuthenticated$.subscribe((autenticado) => {
      if (!autenticado) {
        this.limpiar();
      }
    });
  }

  get foto(): FotoPerfil | null {
    return this.fotoSubject.value;
  }

  establecer(foto: FotoPerfil | null | undefined): void {
    this.fotoSubject.next({
      fotoUrl: foto?.fotoUrl ?? null,
      fotoMiniaturaUrl: foto?.fotoMiniaturaUrl ?? null,
      fotoActualizada: foto?.fotoActualizada ?? null,
      fotoUrlExpiraEn: foto?.fotoUrlExpiraEn ?? null
    });
  }

  limpiar(): void {
    this.urlFallida = null;
    this.fotoSubject.next(null);
  }

  /** Pide las URLs si hay sesión y no se tienen o están por vencer. Solo en el navegador */
  asegurarCargada(): void {
    if (!isPlatformBrowser(this.platformId) || this.cargando || !this.authService.getToken()) {
      return;
    }
    const actual = this.fotoSubject.value;
    if (actual && !this.porVencer(actual)) {
      return;
    }
    this.refrescar();
  }

  /** La `<img>` falló (URL vencida o alterada responde 403): se piden URLs nuevas una sola vez */
  alFallarImagen(url: string | null): void {
    if (!url || url === this.urlFallida) {
      return;
    }
    this.urlFallida = url;
    this.refrescar();
  }

  private refrescar(): void {
    if (this.cargando || !this.authService.getToken()) {
      return;
    }
    this.cargando = true;
    this.http.get<FotoPerfil>(this.apiFoto).subscribe({
      next: (foto) => {
        this.cargando = false;
        this.establecer(foto);
      },
      error: () => {
        // Sin foto en la barra: se muestra la inicial. No es un error para el usuario
        this.cargando = false;
        this.establecer(SIN_FOTO);
      }
    });
  }

  private porVencer(foto: FotoPerfil): boolean {
    if (!foto.fotoMiniaturaUrl || !foto.fotoUrlExpiraEn) {
      return false;
    }
    const vence = Date.parse(foto.fotoUrlExpiraEn);
    return Number.isNaN(vence) || vence - Date.now() <= MARGEN_VENCIMIENTO_MS;
  }
}

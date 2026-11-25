import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../auth/auth.service';
import { PerfilService } from '../../../../core/services/perfil.service';
import { PerfilUsuario } from '../../../../core/types/perfil.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../../core/utils/api-error.util';
import { EditarPerfilComponent, textoAntiguedad } from '../editar-perfil/editar-perfil.component';
import { ConsentimientoIaSeccionComponent } from '../../../../shared/components/consentimiento-ia-seccion/consentimiento-ia-seccion.component';

/**
 * Pestaña "Mi Perfil" (RF-01, RF-02, RF-03, RF-38): resumen del perfil con foto y atributos del
 * emprendedor, edición en la misma vista y consentimiento de IA.
 *
 * Usa el AuthService raíz (antes tenía `providers: [AuthService]`, que creaba otra instancia cuyo
 * estado de sesión no veían la barra ni el aviso de sesión).
 */
@Component({
  selector: 'app-seccion-personal',
  standalone: true,
  imports: [CommonModule, MatIconModule, EditarPerfilComponent, ConsentimientoIaSeccionComponent],
  templateUrl: './seccion-personal.component.html'
})
export class SeccionPersonalComponent implements OnInit {
  perfil: PerfilUsuario | null = null;
  cargando = false;
  error: string | null = null;
  editando = false;
  aviso: string | null = null;
  private fotoRefrescada = false;

  constructor(
    private authService: AuthService,
    private perfilService: PerfilService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get esEmprendedor(): boolean {
    return this.perfil?.nombreRol === 'EMPRENDEDOR';
  }

  get nombreCompleto(): string {
    return `${this.perfil?.nombre ?? ''} ${this.perfil?.apellido ?? ''}`.trim() || 'Usuario';
  }

  get inicial(): string {
    return this.nombreCompleto.charAt(0).toUpperCase();
  }

  get ubicacion(): string {
    const u = this.perfil?.perfilEmprendedor?.ubicacion;
    return u ? `${u.ciudad}, ${u.provincia}` : 'Sin registrar';
  }

  textoAntiguedad(meses: number | null | undefined): string {
    return textoAntiguedad(meses);
  }

  /** Fecha AAAA-MM-DD... a dd/MM/AAAA sin pasar por la zona horaria */
  fecha(valor: string | null | undefined): string {
    if (!valor || !/^\d{4}-\d{2}-\d{2}/.test(valor)) {
      return 'Sin registrar';
    }
    const [anio, mes, dia] = valor.slice(0, 10).split('-');
    return `${dia}/${mes}/${anio}`;
  }

  ngOnInit(): void {
    // Mientras llega el perfil completo se muestra el guardado en el navegador
    const local = this.authService.getPerfilLocal();
    if (local) {
      this.perfil = { perfilEmprendedor: null, fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null, ...local };
    }
    if (isPlatformBrowser(this.platformId)) {
      this.cargarPerfil();
    }
  }

  cargarPerfil(): void {
    this.cargando = true;
    this.error = null;
    this.perfilService.obtenerPerfil().subscribe({
      next: (perfil) => {
        this.perfil = perfil;
        this.fotoRefrescada = false;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        const error = leerErrorApi(err);
        this.error =
          error.status === 0 || error.status >= 500
            ? mensajeErrorInesperado(error)
            : error.message ?? 'No se pudo cargar tu perfil.';
      }
    });
  }

  editarPerfil(): void {
    this.aviso = null;
    this.editando = true;
  }

  onGuardado(perfil: PerfilUsuario): void {
    this.perfil = perfil;
    this.fotoRefrescada = false;
    this.editando = false;
    this.aviso = 'Tu perfil se actualizó correctamente.';
  }

  onCancelarEdicion(): void {
    this.editando = false;
  }

  /** La URL firmada de la foto venció (403): se piden URLs nuevas una vez */
  alFallarFoto(): void {
    if (this.fotoRefrescada || !this.perfil) {
      return;
    }
    this.fotoRefrescada = true;
    this.perfilService.obtenerFoto().subscribe({
      next: (foto) => this.perfil && (this.perfil = { ...this.perfil, ...foto }),
      error: () => this.perfil && (this.perfil = { ...this.perfil, fotoUrl: null })
    });
  }
}

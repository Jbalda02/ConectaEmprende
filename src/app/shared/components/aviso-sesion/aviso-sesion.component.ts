import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { SesionService } from '../../../core/services/sesion.service';
import { EstadoSesion } from '../../../core/types/sesion.types';

/**
 * Aviso no intrusivo de sesión por vencer (RF-39). Va una sola vez en AppComponent: es una tarjeta
 * fija abajo que no bloquea la pantalla ni roba el foco. En SSR no se muestra (no hay sesión).
 */
@Component({
  selector: 'app-aviso-sesion',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './aviso-sesion.component.html'
})
export class AvisoSesionComponent implements OnInit {
  private readonly sesionService = inject(SesionService);
  private readonly destroyRef = inject(DestroyRef);

  estado: EstadoSesion = this.sesionService.estado;
  renovando = false;
  errorRenovacion: string | null = null;

  /** Vencimiento del token cuyo aviso cerró el usuario; con otro token el aviso vuelve a salir */
  private descartadoPara: number | null = null;

  get puedeRenovar(): boolean {
    return this.sesionService.puedeRenovar;
  }

  get visible(): boolean {
    return this.estado.tipo === 'por-vencer' && this.estado.expiraEn !== this.descartadoPara;
  }

  get textoRestante(): string {
    const minutos = this.estado.minutosRestantes ?? 0;
    if (minutos <= 1) {
      return 'menos de un minuto';
    }
    return `${minutos} minutos`;
  }

  ngOnInit(): void {
    this.sesionService.estado$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((estado) => {
        if (estado.expiraEn !== this.estado.expiraEn) {
          this.errorRenovacion = null;
        }
        this.estado = estado;
      });
    this.sesionService.iniciar();
  }

  /** La sesión llegó a su duración máxima (403 SESION_NO_RENOVABLE): solo queda informar */
  get mensajeNoRenovable(): string | null {
    return this.sesionService.sesionNoRenovable ? this.sesionService.mensajeNoRenovable : null;
  }

  seguirConectado(): void {
    if (this.renovando) {
      return;
    }
    this.renovando = true;
    this.errorRenovacion = null;
    this.sesionService.seguirConectado().subscribe((resultado) => {
      this.renovando = false;
      if (resultado === 'error' || resultado === 'no-disponible') {
        this.errorRenovacion = 'No pudimos extender tu sesión. Revisa tu conexión e inténtalo de nuevo.';
      }
    });
  }

  descartar(): void {
    this.descartadoPara = this.estado.expiraEn;
  }
}

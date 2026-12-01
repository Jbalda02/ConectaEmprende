import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { NavbarComponent } from '../../../layout/navbar/navbar.component';
import { FooterComponent } from '../../../layout/footer/footer.component';
import { RoadmapService } from '../../../core/services/roadmap.service';
import { AuthService } from '../../auth/auth.service';
import { SesionService } from '../../../core/services/sesion.service';
import { AvanceRoadmap, EmprendimientoConRoadmap, MisRoadmaps } from '../../../core/types/roadmap.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { rutaInternaSegura } from '../../../core/utils/ruta-segura.util';

/**
 * Vista consolidada de los roadmaps del emprendedor (RF-16): avance global y, por emprendimiento, su
 * avance, la fase actual y la siguiente tarea. Contrato: docs/api/roadmap.md, sección 4.
 */
@Component({
  selector: 'app-mis-roadmaps',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, FooterComponent],
  templateUrl: './mis-roadmaps.component.html'
})
export class MisRoadmapsComponent implements OnInit, OnDestroy {
  datos: MisRoadmaps | null = null;
  cargando = true;
  error = '';

  private peticion?: Subscription;

  constructor(
    private router: Router,
    private roadmapService: RoadmapService,
    private authService: AuthService,
    private sesionService: SesionService
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.peticion?.unsubscribe();
    this.peticion = this.roadmapService.misRoadmaps().subscribe({
      next: (datos) => {
        this.datos = datos;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        const api = leerErrorApi(err);
        if (api.status === 401) {
          this.authService.logout();
          this.sesionService.irAlLoginPorVencimiento(
            api.codigo === 'SESION_EXPIRADA' && api.message ? api.message : 'Inicia sesión para ver tus roadmaps.',
            rutaInternaSegura(this.router.url)
          );
          return;
        }
        this.error = api.status === 403
          ? api.message ?? 'No tienes permiso para ver estos roadmaps.'
          : mensajeErrorInesperado(api);
      }
    });
  }

  /** Hay al menos un roadmap con seguimiento (los heredados no cuentan en el avance global) */
  get hayAvanceGlobal(): boolean {
    return !!this.datos && this.datos.avanceGlobal.totalTareas > 0;
  }

  porcentaje(avance: AvanceRoadmap | null | undefined): number {
    const valor = avance?.porcentaje;
    return Number.isFinite(valor) ? Math.min(100, Math.max(0, valor as number)) : 0;
  }

  textoPorcentaje(avance: AvanceRoadmap | null | undefined): string {
    return this.porcentaje(avance).toLocaleString('es', { maximumFractionDigits: 1 });
  }

  textoOrigen(item: EmprendimientoConRoadmap): string {
    const roadmap = item.roadmap;
    if (!roadmap) {
      return '';
    }
    if (roadmap.degradado || roadmap.origen === 'PLANTILLA') {
      return 'Roadmap base (sin IA)';
    }
    return roadmap.origen === 'HEREDADO' ? 'Versión anterior, sin seguimiento' : 'Generado con IA';
  }

  textoEstado(estado: string | null): string {
    switch (estado) {
      case 'PUBLICADO':
        return 'Publicado';
      case 'BORRADOR':
        return 'Borrador';
      case 'PENDIENTE':
        return 'En revisión';
      default:
        return estado ? estado.charAt(0) + estado.slice(1).toLowerCase().replace(/_/g, ' ') : '';
    }
  }
}

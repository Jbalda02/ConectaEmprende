import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { NavbarComponent } from '../../../layout/navbar/navbar.component';
import { FooterComponent } from '../../../layout/footer/footer.component';
import { AutoevaluacionResultadoService } from '../../../core/services/autoevaluacion-resultado.service';
import { AuthService } from '../../auth/auth.service';
import { SesionService } from '../../../core/services/sesion.service';
import { CanalOrigen, DimensionResultado, ResultadoAutoevaluacion } from '../../../core/types/autoevaluacion.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { rutaInternaSegura } from '../../../core/utils/ruta-segura.util';

/**
 * Resultado interpretado de una autoevaluación (RF-08, T4.6): etapa, promedio frente al umbral,
 * puntaje por dimensión en barras, brechas principales y lo que respondió el emprendedor.
 * Para el dueño del emprendimiento o un administrador (el backend responde 403 a los demás).
 * Contrato: docs/api/autoevaluacion.md, sección 2.
 */
@Component({
  selector: 'app-resultado-autoevaluacion',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, FooterComponent],
  templateUrl: './resultado-autoevaluacion.component.html'
})
export class ResultadoAutoevaluacionComponent implements OnInit, OnDestroy {
  resultado: ResultadoAutoevaluacion | null = null;
  cargando = true;
  error = '';
  esAdministrador = false;

  private peticion?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private servicio: AutoevaluacionResultadoService,
    private authService: AuthService,
    private sesionService: SesionService
  ) {}

  ngOnInit(): void {
    this.esAdministrador = this.authService.getPerfilLocal()?.nombreRol === 'ADMINISTRADOR';
    const id = Number(this.route.snapshot.paramMap.get('idAutoevaluacion'));
    if (!Number.isInteger(id) || id <= 0) {
      this.error = 'El enlace de la autoevaluación no es válido.';
      this.cargando = false;
      return;
    }
    this.peticion = this.servicio.obtenerResultado(id).subscribe({
      next: (resultado) => {
        this.resultado = resultado;
        this.cargando = false;
      },
      error: (err) => this.alFallar(err)
    });
  }

  ngOnDestroy(): void {
    this.peticion?.unsubscribe();
  }

  get rutaVolver(): string {
    return this.esAdministrador ? '/admin/autoevaluacion' : '/emprendedor/gestion';
  }

  /** Posición de la línea del umbral sobre la barra de una dimensión, en % */
  posicionUmbral(dimension: DimensionResultado): number {
    if (!this.resultado || !dimension.maximo) {
      return 0;
    }
    return Math.min(100, Math.max(0, (this.resultado.umbral / dimension.maximo) * 100));
  }

  anchoBarra(dimension: DimensionResultado): number {
    const porcentaje = Number.isFinite(dimension.porcentaje)
      ? dimension.porcentaje
      : (dimension.maximo ? (dimension.puntaje / dimension.maximo) * 100 : 0);
    return Math.min(100, Math.max(0, porcentaje));
  }

  textoCanal(canal: CanalOrigen | undefined): string {
    switch (canal) {
      case 'QR':
        return 'Código QR';
      case 'ENLACE':
        return 'Enlace de la ficha pública';
      default:
        return 'Sin dato';
    }
  }

  textoTipoFormulario(tipo: string | undefined): string {
    if (tipo === 'EVALUACION_PRODUCTO') {
      return 'Valoración de producto';
    }
    if (tipo === 'EVALUACION_SERVICIO') {
      return 'Valoración de servicio';
    }
    return tipo || '';
  }

  /** Número con coma decimal (es) */
  numero(valor: number | null | undefined, decimales = 1): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) {
      return '-';
    }
    return valor.toLocaleString('es', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  }

  claseEtapa(codigo: string | undefined): string {
    switch (codigo) {
      case 'CRITICA':
        return 'bg-red-50 border-red-300 text-red-900';
      case 'EN_DESARROLLO':
        return 'bg-amber-50 border-amber-300 text-amber-900';
      case 'CONSOLIDADA':
        return 'bg-green-50 border-green-300 text-green-900';
      default:
        return 'bg-gray-50 border-gray-300 text-gray-900';
    }
  }

  private alFallar(err: unknown): void {
    this.cargando = false;
    const api = leerErrorApi(err);
    if (api.status === 401) {
      this.authService.logout();
      this.sesionService.irAlLoginPorVencimiento(
        api.codigo === 'SESION_EXPIRADA' && api.message ? api.message : 'Inicia sesión para ver el resultado de la autoevaluación.',
        rutaInternaSegura(this.router.url)
      );
      return;
    }
    switch (api.status) {
      case 403:
        this.error = api.message ?? 'No tienes permiso para ver esta autoevaluación.';
        return;
      case 404:
        this.error = api.message ?? 'Autoevaluación no encontrada.';
        return;
      case 400:
        this.error = api.message ?? 'El enlace de la autoevaluación no es válido.';
        return;
    }
    this.error = mensajeErrorInesperado(api);
  }
}

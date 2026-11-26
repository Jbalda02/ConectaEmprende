import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { NavbarComponent } from '../../../layout/navbar/navbar.component';
import { FooterComponent } from '../../../layout/footer/footer.component';
import { EmprendimientoPublico } from '../../../core/types/emprendimiento.types';
import { EmprendimientoService } from '../../../core/services/emprendimiento.service';
import { AuthService } from '../../auth/auth.service';
import { QrEmprendimientoComponent } from '../../../shared/components/qr-emprendimiento/qr-emprendimiento.component';

@Component({
  selector: 'app-emprendimiento-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, NavbarComponent, FooterComponent, QrEmprendimientoComponent],
  templateUrl: './emprendimiento-detail.component.html',
})
export class EmprendimientoDetailComponent implements OnInit {

  emprendimiento: EmprendimientoPublico | null = null;
  cargando = true;
  error: string | null = null;

  /**
   * El código QR de valoración solo lo ve el dueño del emprendimiento o un administrador (RF-06,
   * RF-09). Se decide en el navegador con el perfil local; el backend vuelve a validarlo (403).
   */
  puedeVerQr = false;
  esStartup = false;
  textoCarga = 'Cargando emprendimiento...';

  /** La foto del emprendedor ya se volvió a pedir una vez (URL firmada vencida) */
  private fotoEmprendedorReintentada = false;

  // Modal
  modalAbierto = false;
  modalTitulo = '';
  modalContenido = '';

  constructor(
    private route: ActivatedRoute,
    private emprendimientoService: EmprendimientoService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error = 'ID de emprendimiento no encontrado.';
      this.cargando = false;
      return;
    }

    this.determinarTipoDesdeURL();
    this.cargarEmprendimiento(+id);
  }

  determinarTipoDesdeURL(): void {
    if (typeof window === 'undefined') return;

    if (window.location.pathname.includes('/startups/')) {
      this.esStartup = true;
      this.textoCarga = 'Cargando startup...';
    }
  }

  cargarEmprendimiento(id: number): void {
    this.emprendimientoService.obtenerEmprendimientoPublico(id).subscribe({
      next: (data) => {
        this.emprendimiento = data;

        const tipo = data?.nombreTipoEmprendimiento?.toLowerCase() || '';
        this.esStartup = tipo.includes('startup');

        // En SSR no hay perfil local: el QR aparece al hidratar en el navegador
        this.puedeVerQr = this.esDuenoOAdministrador(data);

        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al cargar emprendimiento:', err);
        this.error = 'Error al cargar el emprendimiento.';
        this.cargando = false;
      }
    });
  }

  /** Dueño del emprendimiento o administrador, con sesión iniciada */
  private esDuenoOAdministrador(emprendimiento: EmprendimientoPublico | null): boolean {
    if (!emprendimiento || !this.authService.getToken()) {
      return false;
    }
    const perfil = this.authService.getPerfilLocal();
    if (!perfil) {
      return false;
    }
    if (perfil.nombreRol === 'ADMINISTRADOR') {
      return true;
    }
    return perfil.id != null && emprendimiento.usuarioId != null && Number(perfil.id) === Number(emprendimiento.usuarioId);
  }

  /**
   * La URL firmada de la foto del emprendedor vence a los 15 minutos: si la imagen falla se vuelve
   * a pedir el emprendimiento una vez (docs/api/perfil.md); si vuelve a fallar, se oculta.
   */
  onFotoEmprendedorError(): void {
    const actual = this.emprendimiento;
    if (!actual) {
      return;
    }
    if (this.fotoEmprendedorReintentada) {
      this.emprendimiento = { ...actual, fotoEmprendedorUrl: null, fotoEmprendedorMiniaturaUrl: null };
      return;
    }
    this.fotoEmprendedorReintentada = true;
    this.emprendimientoService.obtenerEmprendimientoPublico(actual.id).subscribe({
      next: (data) => {
        if (this.emprendimiento) {
          this.emprendimiento = {
            ...this.emprendimiento,
            fotoEmprendedorUrl: data?.fotoEmprendedorUrl ?? null,
            fotoEmprendedorMiniaturaUrl: data?.fotoEmprendedorMiniaturaUrl ?? null
          };
        }
      },
      error: () => {
        if (this.emprendimiento) {
          this.emprendimiento = { ...this.emprendimiento, fotoEmprendedorUrl: null, fotoEmprendedorMiniaturaUrl: null };
        }
      }
    });
  }

  getDescripcionByBase(descripcionBase: string): string | null {
    if (!this.emprendimiento?.descripciones) return null;

    const descripcion = this.emprendimiento.descripciones.find(
      d => d.descripcionBase?.toLowerCase() === descripcionBase.toLowerCase()
    );

    return descripcion?.respuesta || null;
  }

  // Métodos helpers para obtener descripciones específicas
  getQueOfrece(): string | null {
    return this.getDescripcionByBase('¿Qué ofrece?');
  }

  getHistoria(): string | null {
    return this.getDescripcionByBase('Historia del emprendimiento');
  }

  getQueLoHaceDiferente(): string | null {
    return this.getDescripcionByBase('¿Qué lo hace diferente o innovador?');
  }

  getPublicoObjetivo(): string | null {
    return this.getDescripcionByBase('¿A qué público objetivo te diriges?');
  }

  getProposito(): string | null {
    return this.getDescripcionByBase('¿Cuál es tu propósito o misión como emprendedor/a?');
  }

  // Modal - Versión actualizada
  abrirModal(titulo: string, descripcionBase: string) {
    const contenido = this.getDescripcionByBase(descripcionBase);
    if (!contenido) {
      console.warn(`No se encontró descripción para: ${descripcionBase}`);
      return;
    }

    this.modalTitulo = titulo;
    this.modalContenido = contenido;
    this.modalAbierto = true;
  }

  cerrarModal() {
    this.modalAbierto = false;
    this.modalTitulo = '';
    this.modalContenido = '';
  }

  // Métodos útiles para el template
  getLogo(): string | null {
    if (!this.emprendimiento?.multimedia) return null;
    
    const logo = this.emprendimiento.multimedia.find(
      m => m.nombreActivo?.toUpperCase().includes('LOGO')
    );
    
    return logo?.urlArchivo || null;
  }

  getFotosProducto(): string[] {
    if (!this.emprendimiento?.multimedia) return [];
    
    return this.emprendimiento.multimedia
      .filter(m => m.nombreActivo?.toUpperCase().includes('FOTO_PRODUCTO'))
      .map(m => m.urlArchivo);
  }
  getVideo(): string | null {
    if (!this.emprendimiento?.multimedia) return null;
    
    const video = this.emprendimiento.multimedia.find(
      m => m.nombreActivo?.toUpperCase().includes('VIDEO') || 
          m.urlArchivo?.includes('.mp4')
    );
    
    return video?.urlArchivo || null;
  }

  getBanner(): string | null {
    if (!this.emprendimiento?.multimedia) return null;
    
    const banner = this.emprendimiento.multimedia.find(
      m => m.nombreActivo?.toUpperCase().includes('BANNER')
    );
    
    return banner?.urlArchivo || null;
  }

  getPresenciaDigital(plataforma: string): string | null {
    if (!this.emprendimiento?.presenciasDigitales) return null;
    
    const presencia = this.emprendimiento.presenciasDigitales.find(
      p => p.plataforma?.toLowerCase() === plataforma.toLowerCase()
    );
    
    return presencia?.descripcion || null;
  }

  // Método para obtener el link de WhatsApp formateado
  getWhatsAppLink(numero: string): string {
    const numeroLimpio = numero.replace(/[^0-9]/g, '');
    return `https://wa.me/${numeroLimpio}`;
  }
}
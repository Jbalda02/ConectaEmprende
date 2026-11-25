import { Component, ElementRef, EventEmitter, Inject, Input, OnDestroy, Output, PLATFORM_ID, ViewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { FOTO_BYTES_MAXIMOS, FOTO_TIPOS_PERMITIDOS } from '../../../core/types/perfil.types';

/** Cambio pendiente de la foto; se aplica al guardar el formulario de perfil */
export type CambioFoto =
  | { tipo: 'sin-cambios' }
  | { tipo: 'nueva'; archivo: File }
  | { tipo: 'eliminar' };

export const MENSAJE_FOTO_TIPO = 'La foto debe ser una imagen JPEG o PNG.';
export const MENSAJE_FOTO_VACIA = 'La foto está vacía.';
export const MENSAJE_FOTO_GRANDE = 'La foto supera el tamaño máximo de 10 MB.';

/** Validación del cliente según docs/api/perfil.md (el servidor revisa además el contenido) */
export function validarArchivoFoto(archivo: File): string | null {
  const tipo = (archivo.type || '').toLowerCase();
  const extensionValida = /\.(jpe?g|png)$/i.test(archivo.name);
  if (tipo ? !FOTO_TIPOS_PERMITIDOS.includes(tipo) : !extensionValida) {
    return MENSAJE_FOTO_TIPO;
  }
  if (archivo.size <= 0) {
    return MENSAJE_FOTO_VACIA;
  }
  if (archivo.size > FOTO_BYTES_MAXIMOS) {
    return MENSAJE_FOTO_GRANDE;
  }
  return null;
}

/**
 * Foto de perfil dentro del formulario (RF-01): vista previa, cargar, reemplazar y quitar. No sube
 * nada por sí mismo: emite el cambio pendiente y el formulario lo aplica al guardar.
 */
@Component({
  selector: 'app-selector-foto-perfil',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './selector-foto-perfil.component.html'
})
export class SelectorFotoPerfilComponent implements OnDestroy {
  /** URL firmada de la foto guardada (vence a los 15 minutos) */
  @Input() fotoUrl: string | null = null;
  /** Para la inicial cuando no hay foto */
  @Input() nombre = '';
  @Input() deshabilitado = false;
  /** Error del servidor al subir la foto */
  @Input() errorServidor: string | null = null;

  @Output() cambio = new EventEmitter<CambioFoto>();
  /** La foto guardada no cargó (URL vencida): el padre pide URLs nuevas */
  @Output() errorImagen = new EventEmitter<string>();

  @ViewChild('entrada') entrada?: ElementRef<HTMLInputElement>;

  readonly aceptar = FOTO_TIPOS_PERMITIDOS.join(',');
  vistaPrevia: string | null = null;
  marcadaParaEliminar = false;
  error: string | null = null;
  nombreArchivo: string | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  get inicial(): string {
    return this.nombre?.trim()?.charAt(0)?.toUpperCase() || '?';
  }

  /** Lo que se ve: la vista previa, la foto guardada o nada si se quitó */
  get imagenVisible(): string | null {
    if (this.vistaPrevia) {
      return this.vistaPrevia;
    }
    return this.marcadaParaEliminar ? null : this.fotoUrl;
  }

  get hayCambio(): boolean {
    return !!this.vistaPrevia || this.marcadaParaEliminar;
  }

  get mensajeError(): string | null {
    return this.error ?? this.errorServidor;
  }

  elegir(): void {
    this.entrada?.nativeElement.click();
  }

  alElegirArchivo(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    // Permite volver a elegir el mismo archivo después de corregir
    input.value = '';
    if (!archivo) {
      return;
    }
    const error = validarArchivoFoto(archivo);
    if (error) {
      this.error = error;
      return;
    }
    this.error = null;
    this.liberarVistaPrevia();
    this.vistaPrevia = this.crearUrl(archivo);
    this.nombreArchivo = archivo.name;
    this.marcadaParaEliminar = false;
    this.cambio.emit({ tipo: 'nueva', archivo });
  }

  quitar(): void {
    this.error = null;
    this.liberarVistaPrevia();
    this.nombreArchivo = null;
    // Si solo había una vista previa sin guardar, quitarla deja la foto guardada como estaba
    this.marcadaParaEliminar = !!this.fotoUrl;
    this.cambio.emit(this.marcadaParaEliminar ? { tipo: 'eliminar' } : { tipo: 'sin-cambios' });
  }

  deshacer(): void {
    this.error = null;
    this.liberarVistaPrevia();
    this.nombreArchivo = null;
    this.marcadaParaEliminar = false;
    this.cambio.emit({ tipo: 'sin-cambios' });
  }

  alFallarImagen(): void {
    if (!this.vistaPrevia && this.fotoUrl) {
      this.errorImagen.emit(this.fotoUrl);
    }
  }

  ngOnDestroy(): void {
    this.liberarVistaPrevia();
  }

  private crearUrl(archivo: File): string | null {
    if (!isPlatformBrowser(this.platformId) || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    return URL.createObjectURL(archivo);
  }

  private liberarVistaPrevia(): void {
    if (this.vistaPrevia && isPlatformBrowser(this.platformId)) {
      URL.revokeObjectURL(this.vistaPrevia);
    }
    this.vistaPrevia = null;
  }
}

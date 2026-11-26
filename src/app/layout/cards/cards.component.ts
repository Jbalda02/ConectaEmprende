import { Component, Input, Output, EventEmitter, TemplateRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { QrEmprendimientoComponent } from '../../shared/components/qr-emprendimiento/qr-emprendimiento.component';

export interface CardItem {
  id: number;
  title: string;
  description?: string;
  image: string;
  category?: string;
  location?: string;
  date?: string | Date;
  views?: number;
  favorites?: number;
  status?: string; // aprobado, pendiente, rechazado
  rawStatus?: string;
  formLink?: string;
}

@Component({
  selector: 'app-cards',
  standalone: true,
  imports: [CommonModule, RouterModule, QrEmprendimientoComponent],
  templateUrl: './cards.component.html',
  styleUrls: ['./cards.component.css']
})
export class CardsComponent {
  @Input() items: CardItem[] = [];
  @Input() pageSize = 6;
  // when true cards are displayed in a single column (one per row)
  @Input() singleColumn: boolean = false;
  // TemplateRefs for customizable slots
  @Input() badgeTemplate?: TemplateRef<any>;
  @Input() actionTemplate?: TemplateRef<any>;
  @Input() overlayTemplate?: TemplateRef<any>;
  @Input() footerTemplate?: TemplateRef<any>;

  // Simple flags for small variations
  @Input() showLocation = true;
  @Input() ctaLabel = 'Descubrir';
  @Input() showRoadmapButton = false;  // Nuevo: controla si se muestra el botón Roadmap
  /**
   * Muestra el botón del código QR de valoración en las tarjetas aprobadas (RF-06, RF-09). Solo para
   * la sección del dueño: el QR no se muestra al visitante público (el backend responde 403).
   */
  @Input() mostrarQr = false;
  @Input() roadmapLabel = 'Roadmap';   // Nuevo: texto del botón Roadmap
  @Input() showStatus = false;
  // NUEVO: Control para cards de altura fija (específico para eventos)
  @Input() fixedHeightCards: boolean = false;

  @Output() discover = new EventEmitter<CardItem>();
  @Output() toggleFavorite = new EventEmitter<CardItem>();
  @Output() roadmap = new EventEmitter<CardItem>();  // Nuevo: evento para Roadmap

  currentPage = 1;

  /** Tarjeta cuyo código QR está abierto en el panel */
  qrAbierto: CardItem | null = null;

  get totalPages(): number {
    return Math.max(1, Math.ceil((this.items?.length || 0) / this.pageSize));
  }

  get pagedItems(): CardItem[] {
    if (!this.items) return [];
    const start = (this.currentPage - 1) * this.pageSize;
    return this.items.slice(start, start + this.pageSize);
  }

  goTo(page: number) {
    if (page < 1) page = 1;
    if (page > this.totalPages) page = this.totalPages;
    this.currentPage = page;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onDiscover(item: CardItem) {
    this.discover.emit(item);
  }

  onToggleFavorite(item: CardItem, event?: Event) {
    if (event) event.stopPropagation();
    this.toggleFavorite.emit(item);
  }

  onRoadmap(item: CardItem) {
    this.roadmap.emit(item);
  }

  isEditDisabled(item: any): boolean {
    return item?.rawStatus === 'PENDIENTE_APROBACION'
      || item?.rawStatus === 'EN_REVISION'
      || item?.rawStatus === 'RECHAZADO';
  }

  abrirQr(item: CardItem, event?: Event): void {
    event?.stopPropagation();
    this.qrAbierto = item;
  }

  cerrarQr(): void {
    this.qrAbierto = null;
  }
}

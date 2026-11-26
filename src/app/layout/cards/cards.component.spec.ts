import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { CardItem, CardsComponent } from './cards.component';
import { PROVEEDORES_PRUEBA } from '../../../testing/proveedores-prueba';
import { IMAGEN_PRUEBA } from '../../../testing/perfil-prueba';
import { API_QR, TOKEN_QR } from '../../../testing/qr-prueba';

const TARJETAS: CardItem[] = [
  { id: 5, title: 'Café Ana', image: IMAGEN_PRUEBA, status: 'Aprobado', rawStatus: 'PUBLICADO' },
  { id: 6, title: 'Taller Luis', image: IMAGEN_PRUEBA, status: 'En revisión', rawStatus: 'EN_REVISION' }
];

describe('CardsComponent', () => {
  let component: CardsComponent;
  let fixture: ComponentFixture<CardsComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardsComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CardsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('en los listados públicos no muestra el botón del QR', () => {
    fixture.componentRef.setInput('items', TARJETAS);
    fixture.detectChanges();
    expect(html().querySelector('.card-qr')).toBeNull();
  });

  it('en la sección del dueño muestra el QR solo en las tarjetas aprobadas y lo abre en un panel', () => {
    fixture.componentRef.setInput('items', TARJETAS);
    fixture.componentRef.setInput('mostrarQr', true);
    fixture.detectChanges();
    const botones = html().querySelectorAll<HTMLButtonElement>('.card-qr');
    expect(botones.length).toBe(1);

    botones[0].click();
    fixture.detectChanges();
    expect(html().querySelector('.card-qr-panel')?.textContent).toContain('Café Ana');
    http.expectOne(`${API_QR}/emprendimiento/5`).flush({ token: TOKEN_QR });

    component.cerrarQr();
    fixture.detectChanges();
    expect(html().querySelector('.card-qr-panel')).toBeNull();
  });
});

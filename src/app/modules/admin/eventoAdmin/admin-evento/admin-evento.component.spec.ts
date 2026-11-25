import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminEventoComponent } from './admin-evento.component';
import { PROVEEDORES_PRUEBA } from '../../../../../testing/proveedores-prueba';

describe('AdminEventoComponent', () => {
  let component: AdminEventoComponent;
  let fixture: ComponentFixture<AdminEventoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminEventoComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AdminEventoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

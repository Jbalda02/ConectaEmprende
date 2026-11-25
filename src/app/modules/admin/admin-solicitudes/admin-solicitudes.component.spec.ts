import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminSolicitudesComponent } from './admin-solicitudes.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('AdminSolicitudesComponent', () => {
  let component: AdminSolicitudesComponent;
  let fixture: ComponentFixture<AdminSolicitudesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSolicitudesComponent],
      providers: PROVEEDORES_PRUEBA
    }).compileComponents();

    fixture = TestBed.createComponent(AdminSolicitudesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

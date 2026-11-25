import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmprendimientosComponent } from './emprendimientos.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('EmprendimientosComponent', () => {
  let component: EmprendimientosComponent;
  let fixture: ComponentFixture<EmprendimientosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmprendimientosComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(EmprendimientosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventosComponent } from './eventos.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('EventosComponent', () => {
  let component: EventosComponent;
  let fixture: ComponentFixture<EventosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventosComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(EventosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

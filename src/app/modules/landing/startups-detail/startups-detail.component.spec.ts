import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StartupsDetailComponent } from './startups-detail.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('StartupsDetailComponent', () => {
  let component: StartupsDetailComponent;
  let fixture: ComponentFixture<StartupsDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StartupsDetailComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(StartupsDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

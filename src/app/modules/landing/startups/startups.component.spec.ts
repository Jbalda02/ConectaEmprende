import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StartupsComponent } from './startups.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('StartupsComponent', () => {
  let component: StartupsComponent;
  let fixture: ComponentFixture<StartupsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StartupsComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(StartupsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

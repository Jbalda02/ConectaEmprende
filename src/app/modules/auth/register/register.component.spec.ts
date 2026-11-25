import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';

import { RegisterComponent } from './register.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('contraseña con la política del backend (8 caracteres, letra, número, 72 bytes)', () => {
    function contrasena(valor: string) {
      const control = component.firstFormGroup.get('contrasena')!;
      control.setValue(valor);
      control.markAsTouched();
      return control;
    }

    it('rechaza menos de 8 caracteres, sin número o sin letra', () => {
      expect(contrasena('Abc123').hasError('contrasenaDebil')).toBeTrue();
      expect(contrasena('abcdefgh').hasError('contrasenaDebil')).toBeTrue();
      expect(contrasena('12345678').hasError('contrasenaDebil')).toBeTrue();
      expect(component.mensajeErrorContrasena).toContain('Al menos 8 caracteres');
    });

    it('acepta 8 caracteres con letra y número, y mide el máximo en bytes', () => {
      expect(contrasena('Clave2026').valid).toBeTrue();
      expect(contrasena('a1' + 'ñ'.repeat(35)).valid).toBeTrue(); // 72 bytes
      expect(contrasena('a1' + 'ñ'.repeat(36)).hasError('contrasenaLarga')).toBeTrue(); // 74 bytes
      expect(component.mensajeErrorContrasena).toContain('cuentan como 2');
    });

    it('no muestra textos técnicos del servidor al fallar el registro', () => {
      const err = new HttpErrorResponse({ status: 500, error: { status: 500, codigo: 'ERROR_INTERNO', message: 'NullPointerException', timestamp: 't' } });
      expect(component.mensajeErrorRegistro(err)).not.toContain('NullPointer');
      const debil = new HttpErrorResponse({ status: 400, error: { status: 400, codigo: 'CONTRASENA_DEBIL', message: 'La contraseña debe tener al menos 8 caracteres', timestamp: 't' } });
      expect(component.mensajeErrorRegistro(debil)).toBe('La contraseña debe tener al menos 8 caracteres');
    });
  });
});

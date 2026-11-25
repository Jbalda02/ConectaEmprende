import { FormControl } from '@angular/forms';
import { evaluarContrasena, politicaContrasenaValidator } from './politica-contrasena';

describe('politica-contrasena', () => {
  const validar = (valor: string) => politicaContrasenaValidator()(new FormControl(valor));

  it('acepta 8 caracteres con letra y número', () => {
    expect(validar('abcdefg1')).toBeNull();
  });

  it('rechaza menos de 8 caracteres, sin letra o sin número', () => {
    expect(validar('abcdef1')).toEqual({ contrasenaDebil: true });
    expect(validar('12345678')).toEqual({ contrasenaDebil: true });
    expect(validar('abcdefgh')).toEqual({ contrasenaDebil: true });
  });

  it('cuenta el mínimo en caracteres, no en bytes (ñandú12á tiene 8)', () => {
    expect(validar('ñandú12á')).toBeNull();
  });

  it('acepta exactamente 72 bytes y rechaza 73', () => {
    expect(validar('a1' + 'b'.repeat(70))).toBeNull();
    expect(validar('a1' + 'b'.repeat(71))).toEqual({ contrasenaLarga: true });
  });

  it('mide el máximo en bytes UTF-8: a1 + 35 ñ (72 bytes) pasa, a1 + 36 ñ (74 bytes) no', () => {
    expect(validar('a1' + 'ñ'.repeat(35))).toBeNull();
    const larga = 'a1' + 'ñ'.repeat(36);
    expect(larga.length).toBeLessThan(72);
    expect(validar(larga)).toEqual({ contrasenaLarga: true });
  });

  it('los emojis cuentan como 4 bytes', () => {
    expect(evaluarContrasena('a1' + '😀'.repeat(17)).longitudMaxima).toBeTrue(); // 70 bytes
    expect(evaluarContrasena('a1' + '😀'.repeat(18)).longitudMaxima).toBeFalse(); // 74 bytes
  });

  it('deja el vacío a Validators.required', () => {
    expect(validar('')).toBeNull();
  });
});

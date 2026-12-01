import { rutaInternaSegura } from './ruta-segura.util';

describe('rutaInternaSegura (returnUrl del login sin open redirect)', () => {
  it('acepta rutas internas con query y fragmento', () => {
    expect(rutaInternaSegura('/autoevaluacion/5/24')).toBe('/autoevaluacion/5/24');
    expect(rutaInternaSegura('/admin/umbral?x=1#a')).toBe('/admin/umbral?x=1#a');
  });

  it('rechaza URLs externas, relativas al protocolo, con barra invertida o con esquema', () => {
    for (const valor of [
      'https://malo.example/x', '//malo.example', '/\\malo.example', '\\\\malo.example', 'javascript:alert(1)',
      ' //malo.example', '/\t/malo.example', '/ruta\nmala', 'malo.example', '', null, undefined, 42
    ]) {
      expect(rutaInternaSegura(valor)).withContext(String(valor)).toBeNull();
    }
  });

  it('no vuelve a las pantallas de acceso ni a la raíz', () => {
    expect(rutaInternaSegura('/login')).toBeNull();
    expect(rutaInternaSegura('/login/')).toBeNull();
    expect(rutaInternaSegura('/register?x=1')).toBeNull();
    expect(rutaInternaSegura('/restablecer-contrasena?token=abc')).toBeNull();
    expect(rutaInternaSegura('/')).toBeNull();
  });

  it('rechaza rutas demasiado largas', () => {
    expect(rutaInternaSegura('/' + 'a'.repeat(600))).toBeNull();
  });
});

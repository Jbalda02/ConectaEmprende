import { formatearLinea, formatearMensaje } from './formato-mensaje.util';
import { saludoDeLucy } from '../../modules/emprendedor/asistente/asistente.component';

describe('formato de mensajes de Lucy', () => {
  it('convierte **negrita** y *cursiva* en fragmentos sin asteriscos', () => {
    expect(formatearLinea('Te sugiero **Gato Café**, etapa *Crítica*.')).toEqual([
      { texto: 'Te sugiero ', negrita: false, cursiva: false },
      { texto: 'Gato Café', negrita: true, cursiva: false },
      { texto: ', etapa ', negrita: false, cursiva: false },
      { texto: 'Crítica', negrita: false, cursiva: true },
      { texto: '.', negrita: false, cursiva: false }
    ]);
  });

  it('admite cursiva dentro de negrita', () => {
    const f = formatearLinea('**Siguiente paso: *ya***');
    expect(f.some((x) => x.negrita && x.cursiva && x.texto === 'ya')).toBeTrue();
    expect(f.map((x) => x.texto).join('')).toBe('Siguiente paso: ya');
  });

  it('no toma los guiones bajos de una palabra como cursiva', () => {
    expect(formatearLinea('mi_correo_de_prueba')).toEqual([{ texto: 'mi_correo_de_prueba', negrita: false, cursiva: false }]);
  });

  it('separa párrafos y arma listas con viñetas y numeradas', () => {
    const bloques = formatearMensaje('Hola.\nSegunda línea\n\n- uno\n- **dos**\n1. a\n2. b\nFin');
    expect(bloques.map((b) => b.tipo)).toEqual(['parrafo', 'lista', 'lista', 'parrafo']);
    expect(bloques[0].tipo === 'parrafo' && bloques[0].lineas.length).toBe(2);
    expect(bloques[1].tipo === 'lista' && !bloques[1].ordenada && bloques[1].elementos.length).toBe(2);
    expect(bloques[2].tipo === 'lista' && bloques[2].ordenada).toBeTrue();
  });

  it('el HTML del modelo queda como texto, nunca como etiqueta', () => {
    const [bloque] = formatearMensaje('<img src=x onerror=alert(1)> **hola**');
    expect(bloque.tipo === 'parrafo' && bloque.lineas[0][0].texto).toBe('<img src=x onerror=alert(1)> ');
  });

  it('tolera contenido vacío o nulo', () => {
    expect(formatearMensaje(null)).toEqual([]);
    expect(formatearMensaje('  \n ')).toEqual([]);
  });

  it('Lucy saluda con el primer nombre del usuario', () => {
    expect(saludoDeLucy('  Ana María ')).toBe('Hola Ana, soy Lucy. Estoy lista para ayudarte.');
    expect(saludoDeLucy(null)).toBe('Hola, soy Lucy. Estoy lista para ayudarte.');
  });
});

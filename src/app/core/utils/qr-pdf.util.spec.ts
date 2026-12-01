import { crearPdfQr, INSTRUCCION_QR, JsPdfConstructor, leerJsPdf } from './qr-pdf.util';

/** PNG de 1 x 1 px: jsPDF necesita un PNG real para addImage */
const PNG_PRUEBA =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('PDF imprimible del QR (RF-09, T4.7)', () => {
  let JsPdf: JsPdfConstructor;

  beforeAll(async () => {
    JsPdf = leerJsPdf(await import('jspdf'));
  });

  async function texto(pdf: Blob): Promise<string> {
    return new TextDecoder('latin1').decode(await pdf.arrayBuffer());
  }

  it('acepta jsPDF como export con nombre, dentro de default o como default', () => {
    const Falso = function () {} as unknown as JsPdfConstructor;
    expect(leerJsPdf({ jsPDF: Falso })).toBe(Falso);
    expect(leerJsPdf({ default: { jsPDF: Falso } })).toBe(Falso);
    expect(leerJsPdf({ default: Falso })).toBe(Falso);
    expect(() => leerJsPdf({ default: {} })).toThrowError('La librería jspdf no expone jsPDF');
  });

  it('genera un PDF A4 de una página con el nombre, la instrucción, el QR y la URL', async () => {
    const pdf = crearPdfQr(JsPdf, {
      nombre: 'Cafeteria del Puerto', imagenPng: PNG_PRUEBA, enlace: 'http://localhost/valoracion/qr/abc-123'
    });
    expect(pdf.type).toBe('application/pdf');
    const contenido = await texto(pdf);
    expect(contenido.startsWith('%PDF-')).toBeTrue();
    expect(contenido).toContain('Cafeteria del Puerto');
    expect(contenido).toContain(INSTRUCCION_QR);
    expect(contenido).toContain('http://localhost/valoracion/qr/abc-123');
    expect(contenido).toContain('/Subtype /Image');
    // A4 vertical: 595.28 x 841.89 pt
    expect(contenido).toMatch(/\/MediaBox \[0 0 595\.2\d* 841\.8\d*\]/);
    expect((contenido.match(/\/Type \/Page\b/g) ?? []).length).toBe(1);
  });

  it('en tamaño carta usa 612 x 792 pt', async () => {
    const pdf = crearPdfQr(JsPdf, { nombre: 'X', imagenPng: PNG_PRUEBA, enlace: 'http://x/y', tamano: 'letter' });
    expect(await texto(pdf)).toMatch(/\/MediaBox \[0 0 612\.?\d* 792\.?\d*\]/);
  });
});

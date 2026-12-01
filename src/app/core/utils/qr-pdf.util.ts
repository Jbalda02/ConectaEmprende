import type { jsPDF as JsPdf, jsPDFOptions } from 'jspdf';

/** Constructor de jsPDF, tal como lo exporta la librería */
export type JsPdfConstructor = new (opciones?: jsPDFOptions) => JsPdf;

/** Tamaño de página del PDF imprimible (RF-09) */
export type TamanoPaginaQr = 'a4' | 'letter';

/** Datos del cartel del QR */
export interface DatosPdfQr {
  nombre: string;
  /** PNG del QR como data URL (`data:image/png;base64,...`) */
  imagenPng: string;
  /** URL que codifica el QR; se imprime debajo para quien no pueda escanear */
  enlace: string;
  tamano?: TamanoPaginaQr;
}

export const INSTRUCCION_QR = 'Escanea para valorar';

/**
 * Toma el constructor `jsPDF` del módulo cargado con `import()`. El build de navegador de jsPDF es
 * ESM (export con nombre), pero se acepta también la forma `default` por si el empaquetador lo
 * envuelve como CommonJS (como pasó con qrcode en el build de producción).
 */
export function leerJsPdf(modulo: unknown): JsPdfConstructor {
  const m = modulo as { jsPDF?: unknown; default?: unknown } | null | undefined;
  const porDefecto = m?.default as { jsPDF?: unknown } | undefined;
  const candidato = m?.jsPDF ?? porDefecto?.jsPDF ?? m?.default;
  if (typeof candidato !== 'function') {
    throw new Error('La librería jspdf no expone jsPDF');
  }
  return candidato as JsPdfConstructor;
}

/**
 * Cartel imprimible del QR en una página (A4 o carta, vertical): nombre del emprendimiento, la
 * instrucción, el QR grande y la URL. Todo en el navegador, sin servicios externos.
 */
export function crearPdfQr(JsPdf: JsPdfConstructor, datos: DatosPdfQr): Blob {
  const doc = new JsPdf({ orientation: 'portrait', unit: 'mm', format: datos.tamano ?? 'a4' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 20;
  const anchoUtil = ancho - margen * 2;
  const centro = ancho / 2;

  doc.setProperties({ title: `Código QR de valoración - ${datos.nombre}`, creator: 'Conecta Emprende' });

  // Nombre del emprendimiento (hasta 3 líneas)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(39, 107, 199);
  const lineasNombre = (doc.splitTextToSize(datos.nombre || 'Emprendimiento', anchoUtil) as string[]).slice(0, 3);
  let y = margen + 12;
  doc.text(lineasNombre, centro, y, { align: 'center' });
  y += lineasNombre.length * 11 + 6;

  // Instrucción
  doc.setFontSize(22);
  doc.setTextColor(237, 108, 28);
  doc.text(INSTRUCCION_QR, centro, y, { align: 'center' });
  y += 8;

  // QR grande, centrado; deja espacio para la URL y el pie
  const ladoQr = Math.min(anchoUtil, alto - y - 50, 150);
  // 'FAST' comprime la imagen (un QR de 1024 px pasa de ~3 MB a ~35 KB); el texto queda legible
  doc.addImage(datos.imagenPng, 'PNG', centro - ladoQr / 2, y, ladoQr, ladoQr, 'qr', 'FAST');
  y += ladoQr + 10;

  // URL, por si no se puede escanear
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(55, 65, 81);
  const lineasUrl = doc.splitTextToSize(datos.enlace, anchoUtil) as string[];
  doc.text(lineasUrl, centro, y, { align: 'center' });

  // Pie
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text('Conecta Emprende', centro, alto - margen, { align: 'center' });

  return doc.output('blob');
}

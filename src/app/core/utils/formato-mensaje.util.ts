/**
 * Formato básico de las respuestas de la IA (negrita, cursiva y listas) SIN innerHTML: el texto se
 * convierte en una estructura de datos que la plantilla dibuja con interpolación, así que cualquier
 * HTML que traiga el modelo se muestra como texto y nunca se ejecuta.
 */

export interface FragmentoTexto {
  texto: string;
  negrita: boolean;
  cursiva: boolean;
}

/** Una línea de texto ya dividida en fragmentos con su estilo */
export type LineaFormateada = FragmentoTexto[];

export type BloqueMensaje =
  | { tipo: 'parrafo'; lineas: LineaFormateada[] }
  | { tipo: 'lista'; ordenada: boolean; elementos: LineaFormateada[] };

const VINETA = /^\s*[-*•]\s+(.*)$/;
const NUMERADA = /^\s*\d+[.)]\s+(.*)$/;
const TITULO = /^\s*#{1,6}\s+(.*)$/;
/** **negrita**, __negrita__, *cursiva* o _cursiva_ (sin cruzar saltos de línea) */
const MARCAS = /(\*\*([^\n]+?)\*\*(?!\*)|__([^_\n]+?)__|\*([^*\s\n][^*\n]*?)\*|(?<![\p{L}\p{N}])_([^_\s\n][^_\n]*?)_(?![\p{L}\p{N}]))/gu;

/** Divide una línea en fragmentos de texto normal, negrita y cursiva */
export function formatearLinea(linea: string, base: Partial<FragmentoTexto> = {}): LineaFormateada {
  const negritaBase = base.negrita ?? false;
  const cursivaBase = base.cursiva ?? false;
  const fragmentos: LineaFormateada = [];
  let ultimo = 0;
  for (const marca of linea.matchAll(MARCAS)) {
    const inicio = marca.index ?? 0;
    if (inicio > ultimo) {
      fragmentos.push({ texto: linea.slice(ultimo, inicio), negrita: negritaBase, cursiva: cursivaBase });
    }
    const negrita = marca[2] ?? marca[3];
    const cursiva = marca[4] ?? marca[5];
    if (negrita !== undefined) {
      fragmentos.push(...formatearLinea(negrita, { negrita: true, cursiva: cursivaBase }));
    } else {
      fragmentos.push(...formatearLinea(cursiva ?? '', { negrita: negritaBase, cursiva: true }));
    }
    ultimo = inicio + marca[0].length;
  }
  if (ultimo < linea.length) {
    fragmentos.push({ texto: linea.slice(ultimo), negrita: negritaBase, cursiva: cursivaBase });
  }
  return fragmentos;
}

/** Convierte el texto del mensaje en párrafos y listas */
export function formatearMensaje(contenido: string | null | undefined): BloqueMensaje[] {
  const bloques: BloqueMensaje[] = [];
  let actual: BloqueMensaje | null = null;

  for (const linea of (contenido ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (!linea.trim()) {
      actual = null;
      continue;
    }
    const vineta = VINETA.exec(linea);
    const numerada = vineta ? null : NUMERADA.exec(linea);
    if (vineta || numerada) {
      const ordenada = !!numerada;
      if (!actual || actual.tipo !== 'lista' || actual.ordenada !== ordenada) {
        actual = { tipo: 'lista', ordenada, elementos: [] };
        bloques.push(actual);
      }
      actual.elementos.push(formatearLinea((vineta ?? numerada)![1]));
      continue;
    }
    const titulo = TITULO.exec(linea);
    const lineaFormateada = titulo ? formatearLinea(titulo[1], { negrita: true }) : formatearLinea(linea.trim());
    if (!actual || actual.tipo !== 'parrafo') {
      actual = { tipo: 'parrafo', lineas: [] };
      bloques.push(actual);
    }
    actual.lineas.push(lineaFormateada);
  }
  return bloques;
}

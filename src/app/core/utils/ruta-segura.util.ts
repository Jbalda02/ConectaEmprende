/**
 * `returnUrl` del login sin open redirect: solo se aceptan rutas internas de la app (`/algo`), nunca
 * URLs absolutas (`https://...`), relativas al protocolo (`//otro.sitio`), con barra invertida
 * (`/\otro.sitio`, que algunos navegadores tratan como `//`), con esquema (`javascript:`) ni con
 * caracteres de control. Tampoco se vuelve a las pantallas de acceso (login, registro, recuperación).
 */
const ORIGEN_FICTICIO = 'http://interno.invalid';
const LONGITUD_MAXIMA = 500;
const RUTAS_DE_ACCESO = ['/login', '/register', '/recuperar-contrasena', '/restablecer-contrasena'];

export function rutaInternaSegura(valor: unknown): string | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const ruta = valor.trim();
  if (!ruta || ruta.length > LONGITUD_MAXIMA || !ruta.startsWith('/') || ruta.startsWith('//')) {
    return null;
  }
  // Barra invertida y caracteres de control (incluidos tab y salto de línea, que el parser de URL descarta)
  if (/[\\\u0000-\u001f\u007f]/.test(ruta)) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(ruta, ORIGEN_FICTICIO);
  } catch {
    return null;
  }
  if (url.origin !== ORIGEN_FICTICIO) {
    return null;
  }
  // '/' no aporta nada (redirige a /inicio, el destino por defecto del login)
  if (url.pathname === '/' || RUTAS_DE_ACCESO.includes(url.pathname.replace(/\/+$/, ''))) {
    return null;
  }
  return url.pathname + url.search + url.hash;
}

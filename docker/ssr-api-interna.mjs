// Precarga opcional del servidor SSR (Node) para el entorno local con Docker.
//
// El bundle trae incrustada la URL publica del backend (environment.ts, por ejemplo
// http://localhost:8080). El navegador la alcanza, pero dentro del contenedor del frontend
// "localhost" es el propio contenedor, asi que el renderizado en el servidor no obtendria datos.
// Esta precarga reescribe solo las peticiones fetch() del SSR que empiezan con SSR_API_PUBLIC_URL
// para que vayan a SSR_API_URL (por ejemplo http://backend:8080, dentro de la red de compose).
// HttpClient usa fetch en el servidor (withFetch) y la cache de transferencia conserva la URL
// original, asi que el navegador reutiliza los datos sin pedirlos otra vez.
//
// Se activa con:  NODE_OPTIONS=--import=file:///app/docker/ssr-api-interna.mjs
// Sin las dos variables no hace nada. No modifica el codigo de la aplicacion.

const publica = (process.env.SSR_API_PUBLIC_URL || '').replace(/\/+$/, '');
const interna = (process.env.SSR_API_URL || '').replace(/\/+$/, '');

if (publica && interna && publica !== interna && typeof globalThis.fetch === 'function') {
  const fetchOriginal = globalThis.fetch;
  const reescribir = (url) =>
    url === publica || url.startsWith(publica + '/') || url.startsWith(publica + '?')
      ? interna + url.slice(publica.length)
      : null;

  globalThis.fetch = function fetchSsrInterno(recurso, opciones) {
    if (typeof recurso === 'string') {
      const nueva = reescribir(recurso);
      if (nueva) return fetchOriginal(nueva, opciones);
    } else if (recurso instanceof URL) {
      const nueva = reescribir(recurso.href);
      if (nueva) return fetchOriginal(nueva, opciones);
    } else if (recurso instanceof Request) {
      const nueva = reescribir(recurso.url);
      if (nueva) return fetchOriginal(new Request(nueva, recurso), opciones);
    }
    return fetchOriginal(recurso, opciones);
  };
}

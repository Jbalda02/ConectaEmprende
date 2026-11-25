/**
 * Red de seguridad para todas las pruebas: ninguna petición puede salir del navegador de Karma hacia
 * otro origen (p. ej. el backend en localhost:8080). Las peticiones de la app deben pasar por
 * provideHttpClientTesting; si un componente importa HttpClientModule, crea su propio HttpClient,
 * esquiva el backend de pruebas (y el authInterceptor) y esta comprobación hace fallar la prueba.
 *
 * Las peticiones bloqueadas terminan como un error de red (status 0) sin llegar al servidor.
 */
import { environment } from '../environments/environment';

const peticionesReales: string[] = [];

function esOtroOrigen(url: string | URL): URL | null {
  try {
    const destino = new URL(String(url), location.href);
    return destino.origin !== location.origin ? destino : null;
  } catch {
    return null;
  }
}

type XhrMarcado = XMLHttpRequest & { __destinoBloqueado?: string };

const abrirOriginal = XMLHttpRequest.prototype.open;
const enviarOriginal = XMLHttpRequest.prototype.send;

XMLHttpRequest.prototype.open = function (this: XhrMarcado, metodo: string, url: string | URL, ...resto: unknown[]) {
  const destino = esOtroOrigen(url);
  this.__destinoBloqueado = destino ? `${metodo} ${destino.href}` : undefined;
  return (abrirOriginal as (...args: unknown[]) => void).call(this, metodo, url, ...resto);
} as typeof XMLHttpRequest.prototype.open;

XMLHttpRequest.prototype.send = function (this: XhrMarcado, cuerpo?: Document | XMLHttpRequestBodyInit | null) {
  if (this.__destinoBloqueado) {
    peticionesReales.push(this.__destinoBloqueado);
    setTimeout(() => this.dispatchEvent(new ProgressEvent('error')));
    return;
  }
  return enviarOriginal.call(this, cuerpo);
};

const fetchOriginal = window.fetch.bind(window);
window.fetch = (entrada: RequestInfo | URL, opciones?: RequestInit) => {
  const url = entrada instanceof Request ? entrada.url : entrada;
  const destino = esOtroOrigen(url);
  if (destino) {
    peticionesReales.push(`${opciones?.method ?? 'GET'} ${destino.href}`);
    return Promise.reject(new TypeError('Petición bloqueada en las pruebas'));
  }
  return fetchOriginal(entrada, opciones);
};

/**
 * Imágenes, scripts u otros recursos pedidos al backend (p. ej. una `<img>` con una URL firmada de
 * localhost:8080): no pasan por XHR ni fetch, así que se revisan con la Resource Timing API.
 */
const ORIGEN_BACKEND = new URL(environment.api_url).origin;
let recursosRevisados = 0;
performance.setResourceTimingBufferSize(100_000);

function recursosDelBackend(): string[] {
  const entradas = performance.getEntriesByType('resource');
  const nuevas = entradas.slice(recursosRevisados);
  recursosRevisados = entradas.length;
  return nuevas
    .map((e) => e.name)
    .filter((nombre) => {
      try {
        return new URL(nombre).origin === ORIGEN_BACKEND;
      } catch {
        return false;
      }
    });
}

// afterEach global: se aplica a todas las pruebas del proyecto
afterEach(() => {
  peticionesReales.push(...recursosDelBackend().map((url) => `RECURSO ${url}`));
  if (peticionesReales.length > 0) {
    const lista = peticionesReales.splice(0);
    fail(`La prueba intentó salir a la red (usa provideHttpClientTesting): ${lista.join(', ')}`);
  }
});

describe('Pruebas sin red', () => {
  it('bloquea y reporta una petición XHR a otro origen', (hecho) => {
    const xhr = new XMLHttpRequest();
    xhr.addEventListener('error', () => {
      expect(peticionesReales).toEqual(['GET http://localhost:8080/v1/blog']);
      peticionesReales.splice(0);
      hecho();
    });
    xhr.open('GET', 'http://localhost:8080/v1/blog');
    xhr.send();
  });

  it('bloquea fetch a otro origen', async () => {
    await expectAsync(fetch('http://localhost:8080/v1/blog')).toBeRejected();
    expect(peticionesReales).toEqual(['GET http://localhost:8080/v1/blog']);
    peticionesReales.splice(0);
  });
});

import { Inject, Injectable, NgZone, OnDestroy, PLATFORM_ID } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationExtras, Router } from '@angular/router';
import { BehaviorSubject, Observable, Subscription, fromEvent, merge, of } from 'rxjs';
import { catchError, filter, finalize, map, take } from 'rxjs/operators';
import { AuthService } from '../../modules/auth/auth.service';
import { jwtVencido, leerExpiracionJwt } from '../utils/jwt.util';
import { leerErrorApi } from '../utils/api-error.util';
import {
  CONFIG_SESION,
  ConfigSesion,
  EstadoSesion,
  MENSAJE_SESION_EXPIRADA,
  MENSAJE_SESION_NO_RENOVABLE,
  RENOVADOR_SESION,
  RenovadorSesion,
  ResultadoRenovacion
} from '../types/sesion.types';

const SIN_SESION: EstadoSesion = { tipo: 'sin-sesion', expiraEn: null, minutosRestantes: null };

/** Rutas desde las que nunca se redirige al login al vencer la sesión */
const RUTAS_SIN_REDIRECCION = ['/login', '/register', '/recuperar-contrasena', '/restablecer-contrasena'];

/** Rutas privadas: con un token vencido en ellas sí se lleva al login con el mensaje */
const PREFIJOS_PRIVADOS = ['/admin', '/emprendedor'];

function rutaSinQuery(url: string): string {
  return url.split(/[?#]/)[0] || '/';
}

export function esRutaPrivada(url: string): boolean {
  const ruta = rutaSinQuery(url);
  return PREFIJOS_PRIVADOS.some((prefijo) => ruta === prefijo || ruta.startsWith(prefijo + '/'));
}

/**
 * Vigila el vencimiento del JWT en el navegador (RF-39):
 * - Lee el `exp` del token y pasa a `por-vencer` unos minutos antes (CONFIG_SESION).
 * - Al vencer, cierra la sesión local y lleva al login con el mensaje de sesión expirada.
 * - "Seguir conectado" usa RENOVADOR_SESION si alguien lo provee (hoy no hay endpoint).
 *
 * En el servidor (SSR) no hace nada: no hay token ni temporizadores. En el navegador revisa fuera
 * de la zona de Angular para no impedir que la app quede estable (hidratación, pruebas).
 */
@Injectable({
  providedIn: 'root'
})
export class SesionService implements OnDestroy {
  private readonly estadoSubject = new BehaviorSubject<EstadoSesion>(SIN_SESION);
  readonly estado$: Observable<EstadoSesion> = this.estadoSubject.asObservable();

  private iniciado = false;
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private readonly suscripciones = new Subscription();

  /** Token que se vio vigente en esta pestaña: si vence, se avisa y se redirige */
  private tokenVigilado: string | null = null;
  private cerrandoPorVencimiento = false;
  private renovando = false;
  /** Token que el backend dijo que ya no se puede renovar (403 SESION_NO_RENOVABLE) */
  private tokenNoRenovable: string | null = null;
  /** Mensaje del backend para la sesión que no se puede extender */
  mensajeNoRenovable: string | null = null;

  constructor(
    private authService: AuthService,
    private router: Router,
    private zone: NgZone,
    @Inject(CONFIG_SESION) private config: ConfigSesion,
    @Inject(RENOVADOR_SESION) private renovador: RenovadorSesion | null,
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get estado(): EstadoSesion {
    return this.estadoSubject.value;
  }

  /** True si hay con qué renovar la sesión ("Seguir conectado") y el backend no la dio por agotada */
  get puedeRenovar(): boolean {
    return !!this.renovador && !this.sesionNoRenovable;
  }

  /** La sesión actual alcanzó su duración máxima: termina en su `exp` y después hay que iniciar sesión */
  get sesionNoRenovable(): boolean {
    const token = this.authService.getToken();
    return !!token && token === this.tokenNoRenovable;
  }

  /**
   * Empieza a vigilar la sesión. Idempotente. Espera a que termine la primera navegación para que
   * los guards decidan primero sobre la ruta inicial (RoleGuard lleva al login si el token venció).
   */
  iniciar(): void {
    if (this.iniciado || !isPlatformBrowser(this.platformId)) {
      return;
    }
    this.iniciado = true;

    if (this.router.navigated) {
      this.arrancar();
      return;
    }
    this.suscripciones.add(
      this.router.events
        .pipe(
          filter(
            (e) => e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError
          ),
          take(1)
        )
        .subscribe(() => this.arrancar())
    );
  }

  detener(): void {
    if (this.intervalo !== null) {
      clearInterval(this.intervalo);
      this.intervalo = null;
    }
    this.suscripciones.unsubscribe();
  }

  ngOnDestroy(): void {
    this.detener();
  }

  /** Revisa el token ahora. Público para los eventos del navegador y las pruebas */
  revisar(): void {
    const token = this.authService.getToken();
    if (!token) {
      // Otra pestaña limpió primero un token que aquí estaba vigente y ya venció: también se avisa
      if (this.tokenVigilado && jwtVencido(this.tokenVigilado)) {
        this.cerrarPorVencimiento(true);
        return;
      }
      this.tokenVigilado = null;
      this.emitir(SIN_SESION);
      return;
    }

    const expiraEn = leerExpiracionJwt(token);
    const restanteMs = expiraEn === null ? 0 : expiraEn - Date.now();
    if (restanteMs <= 0) {
      this.alVencer(token);
      return;
    }

    this.tokenVigilado = token;
    const avisoMs = Math.max(0, this.config.avisoMinutos) * 60_000;
    this.emitir({
      tipo: restanteMs <= avisoMs ? 'por-vencer' : 'activa',
      expiraEn,
      minutosRestantes: Math.ceil(restanteMs / 60_000)
    });
  }

  /**
   * "Seguir conectado" (docs/api/sesion.md): pide un token nuevo y lo guarda.
   * - 'renovada': hay token nuevo y se reprogramó el aviso.
   * - 'no-renovable': 403 SESION_NO_RENOVABLE; no se vuelve a ofrecer para este token.
   * - 'sesion-cerrada': 401; se borra la sesión local y se va al login.
   * - 'error': otro fallo (red, 5xx); se puede reintentar.
   * - 'no-disponible': sin renovador o sin sesión.
   */
  seguirConectado(): Observable<ResultadoRenovacion> {
    const tokenActual = this.authService.getToken();
    if (!this.renovador || this.renovando || !tokenActual) {
      return of<ResultadoRenovacion>('no-disponible');
    }
    if (this.sesionNoRenovable) {
      return of<ResultadoRenovacion>('no-renovable');
    }
    this.renovando = true;
    return this.renovador.renovar().pipe(
      take(1),
      map((token): ResultadoRenovacion => {
        if (!token || leerExpiracionJwt(token) === null) {
          return 'error';
        }
        this.authService.guardarToken(token);
        this.revisar();
        return 'renovada';
      }),
      catchError((err: unknown) => of(this.alFallarRenovacion(err, tokenActual))),
      finalize(() => (this.renovando = false))
    );
  }

  private alFallarRenovacion(err: unknown, token: string): ResultadoRenovacion {
    const error = leerErrorApi(err);
    if (error.status === 403 && error.codigo === 'SESION_NO_RENOVABLE') {
      this.tokenNoRenovable = token;
      this.mensajeNoRenovable = error.message ?? MENSAJE_SESION_NO_RENOVABLE;
      return 'no-renovable';
    }
    if (error.status === 401) {
      // Token vencido, cuenta desactivada o contraseña restablecida: la sesión ya no sirve
      this.tokenVigilado = null;
      this.authService.logout();
      this.emitir(SIN_SESION);
      this.irAlLoginPorVencimiento(error.message ?? MENSAJE_SESION_EXPIRADA);
      return 'sesion-cerrada';
    }
    return 'error';
  }

  /**
   * Cierra la sesión local y, salvo en login, registro o recuperación de contraseña, lleva al login
   * con el mensaje de sesión expirada.
   */
  cerrarPorVencimiento(redirigir = true): void {
    if (this.cerrandoPorVencimiento) {
      return;
    }
    this.tokenVigilado = null;
    this.authService.logout();
    this.emitir(SIN_SESION);

    if (redirigir && !RUTAS_SIN_REDIRECCION.includes(rutaSinQuery(this.router.url))) {
      this.irAlLoginPorVencimiento();
    }
  }

  /**
   * Navega al login con el aviso de sesión expirada (también lo usan RoleGuard y SesionGuard). Con
   * `returnUrl` (ruta interna) el login vuelve ahí al iniciar sesión.
   */
  irAlLoginPorVencimiento(aviso: string = MENSAJE_SESION_EXPIRADA, returnUrl?: string | null): Promise<boolean> {
    this.cerrandoPorVencimiento = true;
    const extras: NavigationExtras = { state: { aviso, tipoAviso: 'advertencia' } };
    if (returnUrl) {
      extras.queryParams = { returnUrl };
    }
    return this.zone
      .run(() => this.router.navigate(['/login'], extras))
      .catch(() => false)
      .finally(() => (this.cerrandoPorVencimiento = false));
  }

  private arrancar(): void {
    // Revisa ya (BehaviorSubject) y después con cada login, logout o renovación en esta pestaña
    this.suscripciones.add(this.authService.isAuthenticated$.subscribe(() => this.revisar()));

    this.zone.runOutsideAngular(() => {
      this.intervalo = setInterval(() => this.revisar(), this.config.intervaloRevisionMs);

      const ventana = this.document.defaultView;
      if (ventana) {
        // Otra pestaña inició o cerró sesión; o se vuelve a la pestaña tras suspender el equipo
        this.suscripciones.add(
          merge(
            fromEvent<StorageEvent>(ventana, 'storage').pipe(filter((e) => e.key === null || e.key === 'token')),
            fromEvent(this.document, 'visibilitychange').pipe(filter(() => this.document.visibilityState === 'visible'))
          ).subscribe(() => this.revisar())
        );
      }
    });
  }

  /**
   * Token vencido. Si se vio vigente en esta pestaña o la ruta es privada, se avisa y se redirige;
   * si es un token viejo que quedó en el navegador y se está en una página pública, solo se limpia.
   */
  private alVencer(token: string): void {
    const sesionVistaVigente = this.tokenVigilado === token;
    this.cerrarPorVencimiento(sesionVistaVigente || esRutaPrivada(this.router.url));
  }

  /** Publica el estado dentro de la zona de Angular, solo si cambió lo que se muestra */
  private emitir(estado: EstadoSesion): void {
    const actual = this.estadoSubject.value;
    if (
      actual.tipo === estado.tipo &&
      actual.expiraEn === estado.expiraEn &&
      actual.minutosRestantes === estado.minutosRestantes
    ) {
      return;
    }
    if (NgZone.isInAngularZone()) {
      this.estadoSubject.next(estado);
    } else {
      this.zone.run(() => this.estadoSubject.next(estado));
    }
  }
}

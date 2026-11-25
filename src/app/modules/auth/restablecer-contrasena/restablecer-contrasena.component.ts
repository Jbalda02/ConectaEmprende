import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroupDirective,
  NgForm,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RecuperacionContrasenaService } from '../../../core/services/recuperacion-contrasena.service';
import { AuthService } from '../auth.service';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import {
  CONTRASENA_BYTES_MAXIMOS,
  CONTRASENA_LONGITUD_MINIMA,
  EstadoPoliticaContrasena,
  evaluarContrasena,
  politicaContrasenaValidator
} from '../../../core/utils/politica-contrasena';

/** Situaciones en las que el enlace ya no sirve y no tiene sentido mostrar el formulario */
type EstadoEnlace = 'SIN_TOKEN' | 'TOKEN_INVALIDO' | 'TOKEN_VENCIDO' | 'TOKEN_USADO';

interface AvisoEnlace {
  titulo: string;
  /** Se usa si el backend no envía `message` */
  mensaje: string;
  ayuda: string;
}

const AVISOS_ENLACE: Record<EstadoEnlace, AvisoEnlace> = {
  SIN_TOKEN: {
    titulo: 'El enlace está incompleto',
    mensaje: 'No encontramos el código de recuperación en el enlace. Solicita uno nuevo.',
    ayuda: 'Abre el enlace completo desde el correo que te enviamos o pide uno nuevo.'
  },
  TOKEN_INVALIDO: {
    titulo: 'El enlace no es válido',
    mensaje: 'El enlace para restablecer la contraseña no es válido. Solicita uno nuevo.',
    ayuda: 'Si pediste varios enlaces, solo funciona el último que recibiste.'
  },
  TOKEN_VENCIDO: {
    titulo: 'El enlace venció',
    mensaje: 'El enlace para restablecer la contraseña venció. Solicita uno nuevo.',
    ayuda: 'Por seguridad, cada enlace sirve durante 30 minutos desde que se envía.'
  },
  TOKEN_USADO: {
    titulo: 'El enlace ya fue utilizado',
    mensaje: 'El enlace para restablecer la contraseña ya fue utilizado. Si lo necesitas, solicita uno nuevo.',
    ayuda: 'Cada enlace sirve una sola vez. Si ya cambiaste tu contraseña, inicia sesión con la nueva.'
  }
};

const MENSAJE_EXITO = 'Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.';

/**
 * Copia del token en sessionStorage para que recargar la página no muestre "enlace incompleto"
 * (el token ya se quitó de la URL). Solo vive en esta pestaña, se borra al usarlo, al saber que ya
 * no sirve o al salir de la pantalla, y se descarta pasados 30 minutos (la vigencia del enlace).
 */
export const CLAVE_TOKEN_RESTABLECER = 'restablecer-contrasena.token';
const VIGENCIA_TOKEN_MS = 30 * 60 * 1000;

interface TokenGuardado {
  token: string;
  guardadoEn: number;
}

/** La confirmación debe coincidir con la contraseña nueva (solo se valida en el frontend) */
const contrasenasCoinciden: ValidatorFn = (grupo: AbstractControl): ValidationErrors | null => {
  const nueva = grupo.get('nuevaContrasena')?.value;
  const confirmacion = grupo.get('confirmacion')?.value;
  if (!nueva || !confirmacion) {
    return null;
  }
  return nueva === confirmacion ? null : { noCoinciden: true };
};

/** Marca en rojo el campo de confirmación también cuando no coincide con la contraseña */
class ConfirmacionErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: FormControl | null, form: FormGroupDirective | NgForm | null): boolean {
    if (!control) {
      return false;
    }
    const invalida = control.invalid || !!control.parent?.hasError('noCoinciden');
    return invalida && (control.touched || !!form?.submitted);
  }
}

/**
 * Restablecimiento de contraseña desde el enlace del correo: /restablecer-contrasena?token=... (RF-36).
 * Se omite la hidratación: el contenido depende del token de la URL y, si la ruta se
 * prerenderizó sin él, el HTML del servidor no coincidiría con el del navegador.
 */
@Component({
  selector: 'app-restablecer-contrasena',
  standalone: true,
  host: { ngSkipHydration: 'true' },
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './restablecer-contrasena.component.html',
  styleUrls: ['../shared/formulario-cuenta.css']
})
export class RestablecerContrasenaComponent implements OnInit, OnDestroy {
  readonly longitudMinima = CONTRASENA_LONGITUD_MINIMA;
  readonly bytesMaximos = CONTRASENA_BYTES_MAXIMOS;
  readonly confirmacionMatcher = new ConfirmacionErrorStateMatcher();

  readonly form = this.fb.nonNullable.group(
    {
      nuevaContrasena: ['', [Validators.required, politicaContrasenaValidator()]],
      confirmacion: ['', Validators.required]
    },
    { validators: contrasenasCoinciden }
  );

  ocultarContrasena = true;
  ocultarConfirmacion = true;
  enviando = false;

  /**
   * False hasta leer el token en el navegador. En el servidor (SSR o prerenderizado) la URL puede no
   * traer el token, así que se muestra un estado neutro en lugar de "El enlace está incompleto".
   */
  listo = false;

  /** Si tiene valor, el enlace no sirve y se muestra el aviso en lugar del formulario */
  estadoEnlace: EstadoEnlace | null = null;
  mensajeEnlace = '';
  errorGeneral: string | null = null;
  /** Solo si la redirección al login no se pudo completar */
  mensajeExito: string | null = null;
  /** Hay una sesión abierta en este navegador: se cerrará al restablecer la contraseña */
  sesionAbierta = false;

  /** Token del enlace, tal cual llegó; en memoria y, como mucho, en sessionStorage */
  private token: string | null = null;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private recuperacionService: RecuperacionContrasenaService,
    private authService: AuthService,
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.listo = true;

    this.sesionAbierta = !!this.authService.getToken() && !this.authService.isTokenExpired();

    const parametros = this.route.snapshot.queryParamMap;
    const token = parametros.get('token');
    if (token && token.length > 0) {
      this.token = token;
      this.guardarTokenTemporal(token);
    } else {
      // Recarga de la página: el token ya no está en la URL
      this.token = this.leerTokenTemporal();
    }

    if (!this.token) {
      this.mostrarAvisoEnlace('SIN_TOKEN', null);
    }

    // Quita el token de la barra de direcciones y del historial (recomendación del contrato)
    if (parametros.has('token')) {
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }

  ngOnDestroy(): void {
    // Al salir de la pantalla dentro de la app (recargar no destruye el componente)
    this.borrarTokenTemporal();
  }

  get nuevaContrasena() {
    return this.form.controls.nuevaContrasena;
  }

  get confirmacion() {
    return this.form.controls.confirmacion;
  }

  get politica(): EstadoPoliticaContrasena {
    return evaluarContrasena(this.nuevaContrasena.value);
  }

  get avisoEnlace(): AvisoEnlace | null {
    return this.estadoEnlace ? AVISOS_ENLACE[this.estadoEnlace] : null;
  }

  get mensajeErrorContrasena(): string {
    const control = this.nuevaContrasena;
    if (control.hasError('servidor')) {
      return control.getError('servidor');
    }
    if (control.hasError('required')) {
      return 'La nueva contraseña es obligatoria';
    }
    if (control.hasError('contrasenaDebil')) {
      return `La contraseña debe tener al menos ${this.longitudMinima} caracteres e incluir al menos una letra y un número`;
    }
    if (control.hasError('contrasenaLarga')) {
      return `La contraseña es demasiado larga. Puede tener hasta ${this.bytesMaximos} caracteres sin tildes; las letras con tilde y la ñ cuentan como 2 y los emojis como 4`;
    }
    return '';
  }

  get mensajeErrorConfirmacion(): string {
    if (this.confirmacion.hasError('required')) {
      return 'Confirma tu nueva contraseña';
    }
    if (this.form.hasError('noCoinciden')) {
      return 'Las contraseñas no coinciden';
    }
    return '';
  }

  get mostrarErrorContrasena(): boolean {
    return this.nuevaContrasena.invalid && this.nuevaContrasena.touched;
  }

  get mostrarErrorConfirmacion(): boolean {
    return (
      this.confirmacion.touched &&
      (this.confirmacion.invalid || this.form.hasError('noCoinciden'))
    );
  }

  onSubmit(): void {
    if (this.enviando || !this.token || this.estadoEnlace) {
      return;
    }
    this.errorGeneral = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.enviando = true;
    this.recuperacionService
      .restablecerContrasena(this.token, this.nuevaContrasena.value)
      .subscribe({
        next: (respuesta) => this.alRestablecer(respuesta?.message?.trim() || MENSAJE_EXITO),
        error: (err) => {
          this.enviando = false;
          this.manejarError(err);
        }
      });
  }

  /** Lleva al login con el aviso; el botón queda deshabilitado mientras tanto */
  private alRestablecer(mensaje: string): void {
    this.token = null;
    this.borrarTokenTemporal();
    // El backend ya invalidó los JWT anteriores: la sesión local no sirve
    if (this.authService.getToken()) {
      this.authService.logout();
    }
    this.sesionAbierta = false;
    this.form.reset();
    this.router
      .navigate(['/login'], { replaceUrl: true, state: { aviso: mensaje } })
      .then((navego) => {
        if (!navego) {
          this.mensajeExito = mensaje;
        }
      })
      .catch(() => (this.mensajeExito = mensaje))
      .finally(() => (this.enviando = false));
  }

  private manejarError(err: unknown): void {
    const error = leerErrorApi(err);

    if (error.status === 0 || error.status >= 500) {
      this.errorGeneral = mensajeErrorInesperado(error);
      return;
    }
    if (error.status !== 400) {
      this.errorGeneral = error.message ?? 'No se pudo guardar la contraseña. Inténtalo de nuevo.';
      return;
    }

    switch (error.codigo) {
      case 'TOKEN_INVALIDO':
      case 'TOKEN_VENCIDO':
      case 'TOKEN_USADO':
        this.mostrarAvisoEnlace(error.codigo, error.message);
        return;
      case 'CONTRASENA_DEBIL': {
        // El token no se consume: el usuario corrige la contraseña y reintenta
        const control = this.nuevaContrasena;
        control.setErrors({
          ...(control.errors ?? {}),
          servidor: error.message ?? 'La contraseña no cumple los requisitos de seguridad.'
        });
        control.markAsTouched();
        return;
      }
      case 'DATOS_INVALIDOS':
      default:
        this.errorGeneral = error.message ?? 'Revisa los datos ingresados e inténtalo de nuevo.';
    }
  }

  private mostrarAvisoEnlace(estado: EstadoEnlace, mensajeServidor: string | null): void {
    // Un token inválido, vencido o usado no sirve para reintentar tras recargar
    this.token = null;
    this.borrarTokenTemporal();
    this.estadoEnlace = estado;
    this.mensajeEnlace = mensajeServidor ?? AVISOS_ENLACE[estado].mensaje;
    this.errorGeneral = null;
    this.form.reset();
  }

  private almacen(): Storage | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    try {
      return this.document.defaultView?.sessionStorage ?? null;
    } catch {
      // Navegadores con el almacenamiento bloqueado: el token queda solo en memoria
      return null;
    }
  }

  private guardarTokenTemporal(token: string): void {
    try {
      const guardado: TokenGuardado = { token, guardadoEn: Date.now() };
      this.almacen()?.setItem(CLAVE_TOKEN_RESTABLECER, JSON.stringify(guardado));
    } catch {
      // Sin espacio o bloqueado: no es crítico
    }
  }

  private leerTokenTemporal(): string | null {
    const almacen = this.almacen();
    try {
      const crudo = almacen?.getItem(CLAVE_TOKEN_RESTABLECER);
      if (!crudo) {
        return null;
      }
      const guardado = JSON.parse(crudo) as Partial<TokenGuardado>;
      const edad = Date.now() - Number(guardado?.guardadoEn);
      if (typeof guardado?.token === 'string' && guardado.token && edad >= 0 && edad <= VIGENCIA_TOKEN_MS) {
        return guardado.token;
      }
    } catch {
      // Valor corrupto: se descarta
    }
    this.borrarTokenTemporal();
    return null;
  }

  private borrarTokenTemporal(): void {
    try {
      this.almacen()?.removeItem(CLAVE_TOKEN_RESTABLECER);
    } catch {
      // Nada que limpiar
    }
  }
}

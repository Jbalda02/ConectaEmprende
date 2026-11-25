import { Component, Inject, OnDestroy, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RecuperacionContrasenaService } from '../../../core/services/recuperacion-contrasena.service';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

/** Mismo texto que devuelve el backend; se usa si la respuesta llegara sin `message` */
const MENSAJE_GENERICO =
  'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. El enlace vence en 30 minutos.';

/** Espera antes de permitir otra solicitud: cada enlace nuevo invalida el anterior */
const SEGUNDOS_ENTRE_SOLICITUDES = 60;

/**
 * "¿Olvidaste tu contraseña?" (RF-36). Pide el correo y muestra siempre el mismo mensaje del
 * backend, exista o no la cuenta.
 */
@Component({
  selector: 'app-recuperar-contrasena',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './recuperar-contrasena.component.html',
  styleUrls: ['../shared/formulario-cuenta.css']
})
export class RecuperarContrasenaComponent implements OnDestroy {
  readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(254)]]
  });

  enviando = false;
  /** Mensaje del backend tras una solicitud aceptada; mientras exista se muestra la confirmación */
  mensajeConfirmacion: string | null = null;
  errorGeneral: string | null = null;
  segundosParaReintentar = 0;

  private temporizador: ReturnType<typeof setInterval> | null = null;

  constructor(
    private fb: FormBuilder,
    private recuperacionService: RecuperacionContrasenaService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  get correo() {
    return this.form.controls.correo;
  }

  get mensajeErrorCorreo(): string {
    if (this.correo.hasError('required')) {
      return 'El correo electrónico es obligatorio';
    }
    if (this.correo.hasError('email')) {
      return 'Ingresa un correo válido, por ejemplo nombre@uees.edu.ec';
    }
    if (this.correo.hasError('maxlength')) {
      return 'El correo no puede superar los 254 caracteres';
    }
    return '';
  }

  /** Los teclados móviles suelen agregar un espacio al final al autocompletar */
  normalizarCorreo(): void {
    const valor = this.correo.value;
    const limpio = valor.trim();
    if (limpio !== valor) {
      this.correo.setValue(limpio);
    }
  }

  onSubmit(): void {
    if (this.enviando) {
      return;
    }
    this.normalizarCorreo();
    this.errorGeneral = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.enviando = true;
    this.recuperacionService
      .solicitarEnlace(this.correo.value)
      .pipe(finalize(() => (this.enviando = false)))
      .subscribe({
        next: (respuesta) => {
          this.mensajeConfirmacion = respuesta?.message?.trim() || MENSAJE_GENERICO;
          this.iniciarEspera();
        },
        error: (err) => {
          const error = leerErrorApi(err);
          if (error.status === 0 || error.status >= 500) {
            this.errorGeneral = mensajeErrorInesperado(error);
          } else if (error.status === 400) {
            this.errorGeneral = error.message ?? 'Revisa el correo ingresado e inténtalo de nuevo.';
          } else {
            this.errorGeneral = error.message ?? 'No se pudo enviar la solicitud. Inténtalo de nuevo.';
          }
        }
      });
  }

  /** Vuelve al formulario (con el correo escrito) para corregirlo o pedir otro enlace */
  volverAIntentar(): void {
    if (this.segundosParaReintentar > 0) {
      return;
    }
    this.mensajeConfirmacion = null;
    this.errorGeneral = null;
  }

  ngOnDestroy(): void {
    this.detenerEspera();
  }

  private iniciarEspera(): void {
    this.detenerEspera();
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.segundosParaReintentar = SEGUNDOS_ENTRE_SOLICITUDES;
    this.temporizador = setInterval(() => {
      this.segundosParaReintentar = Math.max(0, this.segundosParaReintentar - 1);
      if (this.segundosParaReintentar === 0) {
        this.detenerEspera();
      }
    }, 1000);
  }

  private detenerEspera(): void {
    if (this.temporizador !== null) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
  }
}

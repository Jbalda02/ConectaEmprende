import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../auth.service';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

/** Mismo texto que el backend para `CREDENCIALES_INVALIDAS`; se usa si la respuesta no trae `message` */
const MENSAJE_CREDENCIALES_INVALIDAS = 'Correo o contraseña incorrectos';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    CommonModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  loginForm: FormGroup;
  hidePassword = true;
  loading = false;
  /** Error del último intento de inicio de sesión, visible sobre el botón */
  errorLogin: string | null = null;
  /** Aviso recibido al llegar desde otra pantalla (p. ej. tras restablecer la contraseña) */
  aviso: string | null = null;
  /** 'advertencia' cuando se llega por sesión expirada (RF-39); 'exito' en los demás casos */
  tipoAviso: 'exito' | 'advertencia' = 'exito';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });

    const estado = this.router.getCurrentNavigation()?.extras.state;
    const aviso = estado?.['aviso'];
    if (typeof aviso === 'string' && aviso.trim()) {
      this.aviso = aviso.trim().slice(0, 300);
      this.tipoAviso = estado?.['tipoAviso'] === 'advertencia' ? 'advertencia' : 'exito';
    }
  }

  get email() {
    return this.loginForm.get('email')!;
  }

  get password() {
    return this.loginForm.get('password')!;
  }

  getEmailErrorMessage() {
    if (this.email.hasError('required')) {
      return 'El correo electrónico es obligatorio';
    }
    return this.email.hasError('email') ? 'Ingresa un correo válido' : '';
  }

  getPasswordErrorMessage() {
    return this.password.hasError('required') ? 'La contraseña es obligatoria' : '';
  }

  onLogin() {
    if (this.loading) {
      return;
    }
    if (this.loginForm.valid) {
      const { email, password } = this.loginForm.value;

      this.loading = true;
      this.errorLogin = null;

      this.authService.login(email, password).subscribe({
        next: (response) => {
          localStorage.setItem('token', response.jwtToken);

          // Obtener perfil desde el backend y redirigir según rol
          this.authService.getPerfil().subscribe({
            next: (perfil) => {
              const rol = perfil?.nombreRol;

              if (rol === 'ADMINISTRADOR') {
                this.router.navigate(['/admin']).finally(() => {
                  this.loading = false;
                });
              } else {
                this.router.navigate(['/inicio']).finally(() => {
                  this.loading = false;
                });
              }
            },
            error: (errPerfil) => {
              console.error('Error al obtener el perfil:', errPerfil);
              // En caso de error al traer el perfil, lo enviamos a inicio por defecto
              this.router.navigate(['/inicio']).finally(() => {
                this.loading = false;
              });
            }
          });
        },
        error: (err) => {
          this.loading = false;
          this.aviso = null;
          const codigo = leerErrorApi(err).codigo;
          if (codigo === 'NO_AUTENTICADO' || codigo === 'SESION_EXPIRADA') {
            localStorage.removeItem('token');
          }
          this.errorLogin = this.mensajeErrorLogin(err);
        }
      });
    } else {
      this.loginForm.markAllAsTouched();
    }
  }

  /**
   * Errores del login según docs/api/errores.md: 401 `CREDENCIALES_INVALIDAS` (correo inexistente,
   * contraseña incorrecta o cuenta inactiva, con el mismo mensaje) y 400 `DATOS_INVALIDOS` muestran el
   * `message` del backend. Sin conexión, 503 y 5xx muestran un mensaje genérico, nunca el texto técnico.
   */
  private mensajeErrorLogin(err: unknown): string {
    const error = leerErrorApi(err);

    if (error.status === 0 || error.status >= 500) {
      return mensajeErrorInesperado(error);
    }

    switch (error.codigo) {
      case 'CREDENCIALES_INVALIDAS':
        return error.message ?? MENSAJE_CREDENCIALES_INVALIDAS;
      case 'NO_AUTENTICADO':
      case 'SESION_EXPIRADA':
        // Un token viejo en el navegador no debe bloquear un login nuevo
        return 'Tu sesión anterior ya no es válida. Vuelve a intentarlo.';
      case 'DATOS_INVALIDOS':
      case 'SOLICITUD_INVALIDA':
        return error.message ?? 'Revisa el correo y la contraseña ingresados.';
    }

    // Respaldo por estado HTTP si el cuerpo no trae `codigo`
    if (error.status === 401) {
      return MENSAJE_CREDENCIALES_INVALIDAS;
    }
    if (error.status === 400) {
      return 'Revisa el correo y la contraseña ingresados.';
    }
    if (error.status > 400 && error.status < 500 && error.message) {
      return error.message;
    }
    return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
  }
}

import { Component, ElementRef, Inject, OnDestroy, OnInit, PLATFORM_ID, ViewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { NavbarComponent } from '../../../layout/navbar/navbar.component';
import { FooterComponent } from '../../../layout/footer/footer.component';
import { AsistenteService } from '../../../core/services/asistente.service';
import { ConsentimientoIaService } from '../../../core/services/consentimiento-ia.service';
import { SolicitudConsentimientoIaService } from '../../../core/services/solicitud-consentimiento-ia.service';
import { AuthService } from '../../auth/auth.service';
import { SesionService } from '../../../core/services/sesion.service';
import {
  CODIGO_LIMITE_ASISTENTE,
  ConversacionResumen,
  MAXIMO_MENSAJE_ASISTENTE,
  MensajeAsistente,
  PreguntaSugerida,
  UsoAsistente
} from '../../../core/types/asistente.types';
import { CODIGO_CONSENTIMIENTO_REQUERIDO } from '../../../core/types/consentimiento-ia.types';
import { ErrorApi } from '../../../core/types/api-error.types';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';
import { rutaInternaSegura } from '../../../core/utils/ruta-segura.util';
import { FormatoMensajePipe } from './formato-mensaje.pipe';

/** Mensaje en pantalla: el del usuario se muestra antes de que responda el servidor */
interface MensajeVista extends MensajeAsistente {
  pendiente?: boolean;
}

interface ConversacionActiva {
  id: number;
  titulo: string;
  idEmprendimiento: number | null;
}

/** "Hola Ana, soy Lucy. Estoy lista para ayudarte." (solo el primer nombre) */
export function saludoDeLucy(nombre: string | null | undefined): string {
  const pila = (nombre ?? '').trim().split(/\s+/)[0];
  return pila ? `Hola ${pila}, soy Lucy. Estoy lista para ayudarte.` : 'Hola, soy Lucy. Estoy lista para ayudarte.';
}

const MENSAJE_DEGRADADO_GENERICO =
  'El servicio de IA no está disponible en este momento. Te damos una respuesta básica con tus datos; intenta de nuevo en unos minutos.';

/**
 * Asistente conversacional del emprendedor (RF-18 a RF-22): conversación en lenguaje natural sobre los
 * datos reales de sus emprendimientos, historial persistente, preguntas sugeridas, límite de uso y aviso
 * de respuestas degradadas. Sin streaming (el contrato no lo ofrece). La asistente se llama Lucy. Sus
 * respuestas admiten negrita, cursiva y listas, dibujadas con interpolación (FormatoMensajePipe); nunca con
 * innerHTML. Contrato: docs/api/asistente.md.
 */
@Component({
  selector: 'app-asistente',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NavbarComponent, FooterComponent, FormatoMensajePipe],
  templateUrl: './asistente.component.html'
})
export class AsistenteComponent implements OnInit, OnDestroy {
  readonly maximo = MAXIMO_MENSAJE_ASISTENTE;
  /** Bienvenida con el nombre de pila del usuario guardado al iniciar sesión */
  saludo = 'Hola, soy Lucy. Estoy lista para ayudarte.';

  conversaciones: ConversacionResumen[] = [];
  activa: ConversacionActiva | null = null;
  mensajes: MensajeVista[] = [];
  preguntas: PreguntaSugerida[] = [];
  uso: UsoAsistente | null = null;
  /** null mientras no se sabe (o si no se pudo consultar: el interceptor lo pide al enviar) */
  consentimientoVigente: boolean | null = null;

  texto = '';
  enviando = false;
  cargandoConversaciones = true;
  cargandoMensajes = false;
  mostrarHistorial = false;

  errorEnvio = '';
  errorHistorial = '';
  /** Aviso de la última respuesta degradada (RF-15) */
  avisoContingencia = '';

  @ViewChild('listaMensajes') listaMensajes?: ElementRef<HTMLElement>;
  @ViewChild('entrada') entrada?: ElementRef<HTMLTextAreaElement>;

  private subs = new Subscription();
  private peticionMensajes?: Subscription;
  private siguienteIdLocal = -1;

  constructor(
    private router: Router,
    private asistente: AsistenteService,
    private consentimiento: ConsentimientoIaService,
    private solicitudConsentimiento: SolicitudConsentimientoIaService,
    private authService: AuthService,
    private sesionService: SesionService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    this.saludo = saludoDeLucy(this.authService.getPerfilLocal()?.nombre);
    this.subs.add(
      this.consentimiento.obtenerEstado().subscribe({
        next: (estado) => (this.consentimientoVigente = estado.vigente),
        error: (err) => this.manejarSesion(leerErrorApi(err))
      })
    );
    this.subs.add(
      this.asistente.preguntasSugeridas().subscribe({
        next: (preguntas) => (this.preguntas = preguntas ?? []),
        error: () => (this.preguntas = [])
      })
    );
    this.cargarUso();
    this.cargarConversaciones(true);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.peticionMensajes?.unsubscribe();
  }

  // ---------- Historial (RF-20) ----------

  cargarConversaciones(abrirLaUltima = false): void {
    this.cargandoConversaciones = true;
    this.errorHistorial = '';
    this.subs.add(
      this.asistente
        .conversaciones()
        .pipe(finalize(() => (this.cargandoConversaciones = false)))
        .subscribe({
          next: (lista) => {
            this.conversaciones = lista ?? [];
            // Continuidad entre sesiones: se retoma la conversación más reciente
            if (abrirLaUltima && !this.activa && !this.mensajes.length && this.conversaciones.length) {
              this.abrirConversacion(this.conversaciones[0]);
            }
          },
          error: (err) => {
            const api = leerErrorApi(err);
            if (!this.manejarSesion(api)) {
              this.errorHistorial = 'No se pudo cargar el historial de conversaciones.';
            }
          }
        })
    );
  }

  abrirConversacion(conversacion: ConversacionResumen): void {
    if (this.enviando) {
      return;
    }
    this.mostrarHistorial = false;
    this.activa = { id: conversacion.id, titulo: conversacion.titulo, idEmprendimiento: conversacion.idEmprendimiento };
    this.mensajes = [];
    this.errorEnvio = '';
    this.avisoContingencia = '';
    this.cargandoMensajes = true;
    this.peticionMensajes?.unsubscribe();
    this.peticionMensajes = this.asistente
      .mensajes(conversacion.id)
      .pipe(finalize(() => (this.cargandoMensajes = false)))
      .subscribe({
        next: (detalle) => {
          this.activa = { id: detalle.id, titulo: detalle.titulo, idEmprendimiento: detalle.idEmprendimiento };
          this.mensajes = detalle.mensajes ?? [];
          this.desplazarAlFinal();
        },
        error: (err) => {
          const api = leerErrorApi(err);
          if (this.manejarSesion(api)) {
            return;
          }
          this.errorEnvio = api.status === 403 || api.status === 404
            ? api.message ?? 'No se pudo abrir la conversación.'
            : mensajeErrorInesperado(api);
        }
      });
  }

  nuevaConversacion(): void {
    if (this.enviando) {
      return;
    }
    this.peticionMensajes?.unsubscribe();
    this.cargandoMensajes = false;
    this.mostrarHistorial = false;
    this.activa = null;
    this.mensajes = [];
    this.errorEnvio = '';
    this.avisoContingencia = '';
    this.enfocarEntrada();
  }

  esActiva(conversacion: ConversacionResumen): boolean {
    return this.activa?.id === conversacion.id;
  }

  // ---------- Uso (RF-21) ----------

  cargarUso(): void {
    this.subs.add(
      this.asistente.uso().subscribe({
        next: (uso) => (this.uso = uso),
        error: () => undefined
      })
    );
  }

  /** Sin mensajes disponibles hasta `reiniciaEn` */
  get limiteAlcanzado(): boolean {
    const uso = this.uso;
    if (!uso || uso.limite === 0 || uso.restantes === null || uso.restantes > 0) {
      return false;
    }
    return !uso.reiniciaEn || Date.parse(uso.reiniciaEn) > Date.now();
  }

  get puedeEscribir(): boolean {
    return this.consentimientoVigente !== false && !this.limiteAlcanzado && !this.cargandoMensajes;
  }

  get puedeEnviar(): boolean {
    const largo = this.texto.trim().length;
    return this.puedeEscribir && !this.enviando && largo > 0 && largo <= this.maximo;
  }

  // ---------- Envío (RF-18, RF-19, RF-22) ----------

  /** Enter envía; Shift+Enter agrega un salto de línea */
  alPresionarEnter(evento: Event): void {
    const teclado = evento as KeyboardEvent;
    if (teclado.shiftKey || teclado.isComposing) {
      return;
    }
    evento.preventDefault();
    this.enviar();
  }

  enviarSugerida(pregunta: PreguntaSugerida): void {
    this.enviar(pregunta.texto);
  }

  enviar(textoSugerido?: string): void {
    const desdeEntrada = textoSugerido === undefined;
    const mensaje = (textoSugerido ?? this.texto).trim();
    if (!mensaje || this.enviando || !this.puedeEscribir) {
      return;
    }
    if (mensaje.length > this.maximo) {
      this.errorEnvio = `El mensaje puede tener como máximo ${this.maximo} caracteres.`;
      return;
    }

    this.errorEnvio = '';
    const idLocal = this.siguienteIdLocal--;
    this.mensajes = [
      ...this.mensajes,
      { id: idLocal, rol: 'USUARIO', contenido: mensaje, fecha: new Date().toISOString(), origen: null, degradado: false, pendiente: true }
    ];
    if (desdeEntrada) {
      this.texto = '';
    }
    this.enviando = true;
    this.desplazarAlFinal();

    const activa = this.activa;
    this.subs.add(
      this.asistente
        .enviarMensaje({
          mensaje,
          idConversacion: activa?.id ?? null,
          idEmprendimiento: activa?.idEmprendimiento ?? null
        })
        .pipe(finalize(() => (this.enviando = false)))
        .subscribe({
          next: (r) => {
            this.consentimientoVigente = true;
            this.mensajes = [...this.mensajes.filter((m) => m.id !== idLocal), r.mensajeUsuario, r.respuesta];
            this.activa = {
              id: r.idConversacion,
              titulo: activa?.titulo ?? mensaje,
              idEmprendimiento: activa?.idEmprendimiento ?? null
            };
            this.uso = r.uso ?? this.uso;
            this.avisoContingencia = r.respuesta.degradado ? r.mensajeContingencia || MENSAJE_DEGRADADO_GENERICO : '';
            this.desplazarAlFinal();
            this.enfocarEntrada();
            // El título y el orden del historial los decide el servidor
            this.cargarConversaciones();
          },
          error: (err) => {
            this.mensajes = this.mensajes.filter((m) => m.id !== idLocal);
            if (desdeEntrada && !this.texto) {
              this.texto = mensaje;
            }
            this.alFallarEnvio(leerErrorApi(err));
          }
        })
    );
  }

  private alFallarEnvio(api: ErrorApi): void {
    if (this.manejarSesion(api)) {
      return;
    }
    if (api.status === 429 && api.codigo === CODIGO_LIMITE_ASISTENTE) {
      this.errorEnvio = api.message ?? 'Alcanzaste el límite de mensajes al asistente. Intenta más tarde.';
      this.cargarUso();
      return;
    }
    if (api.status === 403 && api.codigo === CODIGO_CONSENTIMIENTO_REQUERIDO) {
      // El interceptor ya ofreció el consentimiento y no se aceptó
      this.consentimientoVigente = false;
      this.errorEnvio = api.message ?? 'Para usar el asistente necesitas aceptar el consentimiento de tratamiento de datos.';
      return;
    }
    if (api.status >= 400 && api.status < 500 && api.status !== 0 && api.message) {
      this.errorEnvio = api.message;
      return;
    }
    this.errorEnvio = mensajeErrorInesperado(api);
  }

  // ---------- Consentimiento (RF-38) ----------

  revisarConsentimiento(): void {
    this.subs.add(
      this.solicitudConsentimiento.solicitar().subscribe((estado) => {
        if (estado) {
          this.consentimientoVigente = estado.vigente;
          if (estado.vigente) {
            this.errorEnvio = '';
            this.enfocarEntrada();
          }
        }
      })
    );
  }

  // ---------- Presentación ----------

  textoUso(): string {
    const uso = this.uso;
    if (!uso) {
      return '';
    }
    if (uso.limite === 0 || uso.restantes === null) {
      return 'Sin límite de mensajes.';
    }
    const plural = uso.restantes === 1 ? 'mensaje' : 'mensajes';
    return `Te quedan ${uso.restantes} ${plural} de ${uso.limite} en las últimas ${uso.ventanaHoras} horas.`;
  }

  trackMensaje(_: number, mensaje: MensajeVista): number {
    return mensaje.id;
  }

  trackConversacion(_: number, conversacion: ConversacionResumen): number {
    return conversacion.id;
  }

  private desplazarAlFinal(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    setTimeout(() => {
      const lista = this.listaMensajes?.nativeElement;
      if (lista) {
        lista.scrollTop = lista.scrollHeight;
      }
    });
  }

  private enfocarEntrada(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    setTimeout(() => this.entrada?.nativeElement.focus());
  }

  private manejarSesion(api: ErrorApi): boolean {
    if (api.status !== 401) {
      return false;
    }
    this.authService.logout();
    this.sesionService.irAlLoginPorVencimiento(
      api.codigo === 'SESION_EXPIRADA' && api.message ? api.message : 'Inicia sesión para usar el asistente.',
      rutaInternaSegura(this.router.url)
    );
    return true;
  }
}

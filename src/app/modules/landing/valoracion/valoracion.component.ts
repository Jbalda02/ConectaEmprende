import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { Formulario, Pregunta } from '../../../core/types/formulario.types';
import { FormulariosService } from '../../../core/services/formulario.service';
import { EmprendimientoService } from '../../../core/services/emprendimiento.service';
import { ValoracionService } from '../../../core/services/valoracion.service';
import { OpcionRespuestaRequestDTO } from '../../../core/types/valoracion.types';
import { EmprendimientoQrService, mensajeErrorQrVisitante } from '../../../core/services/emprendimiento-qr.service';
import { leerErrorApi, mensajeErrorInesperado } from '../../../core/utils/api-error.util';

/** 429 al enviar la valoración: el backend limita la frecuencia de la valoración pública */
export const MENSAJE_DEMASIADAS_VALORACIONES =
    'Recibimos muchas valoraciones en poco tiempo; intenta de nuevo en unos minutos.';

@Component({
    selector: 'app-valoracion',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './valoracion.component.html',
})
export class ValoracionComponent implements OnInit, OnDestroy {
    formularioData: Formulario | null = null;
    valoracionForm!: FormGroup;
    cargando = true;
    error = '';
    /** Título del bloque de error: distinto cuando el código QR no se puede usar */
    tituloError = 'Error al cargar';
    enviando = false;
    /** Error al enviar, junto al botón (sin preguntas obligatorias, 429, QR vencido, etc.) */
    errorEnvio = '';
    enviado = false;
    textoCarga = 'Cargando valoración...';

    idEmprendimiento!: number;
    /** Token del QR escaneado (`/valoracion/qr/:token`, RF-07); null en `/valoracion/:id` */
    tokenQr: string | null = null;
    tipoFormulario: 'EVALUACION_SERVICIO' | 'EVALUACION_PRODUCTO' = 'EVALUACION_SERVICIO';
    nombreEmprendimiento = '';

    // Para mostrar satisfacción general
    satisfaccionGeneral: 'insatisfecho' | 'neutral' | 'satisfecho' | null = null;

    private _unsubscribeAll: Subject<any> = new Subject<any>();

    constructor(
        private fb: FormBuilder,
        private formulariosService: FormulariosService,
        private emprendimientoService: EmprendimientoService,
        private valoracionService: ValoracionService,
        private qrService: EmprendimientoQrService,
        private route: ActivatedRoute,
        private router: Router
    ) { }

    ngOnInit(): void {
        // Acceso por código QR (RF-07): el token se resuelve al emprendimiento en el backend
        const token = this.route.snapshot.paramMap.get('token');
        if (token !== null) {
            this.resolverTokenQr(token);
            return;
        }

        const id = this.route.snapshot.paramMap.get('id');
        if (!id || isNaN(+id)) {
            this.error = 'ID de emprendimiento no válido';
            this.cargando = false;
            return;
        }

        this.idEmprendimiento = +id;
        this.cargarEmprendimiento();
    }

    private resolverTokenQr(token: string): void {
        this.tokenQr = token.trim();
        if (!this.tokenQr) {
            this.mostrarErrorQr('Este código QR no es válido.');
            return;
        }
        this.qrService.resolverToken(this.tokenQr)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: ({ idEmprendimiento, tipoFormulario, nombreComercial }) => {
                    const id = Number(idEmprendimiento);
                    if (!Number.isInteger(id) || id <= 0) {
                        this.mostrarErrorQr(mensajeErrorInesperado({ status: 500, codigo: null, message: null, correlationId: null }));
                        return;
                    }
                    this.idEmprendimiento = id;
                    // T4.3: con el tipo de formulario se abre directo, sin pedir la ficha pública (una
                    // petición menos en el móvil y sin sumar una visita a las métricas; docs/api/qr.md, 3)
                    if (tipoFormulario === 'EVALUACION_SERVICIO' || tipoFormulario === 'EVALUACION_PRODUCTO') {
                        this.tipoFormulario = tipoFormulario;
                        this.nombreEmprendimiento = nombreComercial?.trim() || '';
                        this.cargarFormulario();
                        return;
                    }
                    this.cargarEmprendimiento();
                },
                error: (err) => this.mostrarErrorQr(mensajeErrorQrVisitante(err))
            });
    }

    private mostrarErrorQr(mensaje: string): void {
        this.tituloError = 'Código QR no disponible';
        this.error = mensaje;
        this.cargando = false;
    }

    private cargarEmprendimiento(): void {
        this.emprendimientoService.obtenerEmprendimientoPublico(this.idEmprendimiento)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (emprendimiento) => {
                    this.nombreEmprendimiento = emprendimiento.nombreComercial || '';
                    
                    // Determinar el tipo de formulario basado en el tipo de emprendimiento
                    const tipoEmprendimiento = emprendimiento.nombreTipoEmprendimiento?.toLowerCase() || '';
                    
                    if (tipoEmprendimiento.includes('producto')) {
                        this.tipoFormulario = 'EVALUACION_PRODUCTO';
                    } else if (tipoEmprendimiento.includes('servicio')) {
                        this.tipoFormulario = 'EVALUACION_SERVICIO';
                    } else {
                        // Por defecto, si no está claro, usar servicio
                        this.tipoFormulario = 'EVALUACION_SERVICIO';
                    }

                    // Ahora cargar el formulario correspondiente
                    this.cargarFormulario();
                },
                error: () => {
                    this.error = 'No se pudo cargar la información del emprendimiento';
                    this.cargando = false;
                }
            });
    }

    ngOnDestroy(): void {
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
        this.formulariosService.resetFormularioActual();
    }

    cargarFormulario(): void {
        this.cargando = true;
        this.error = '';

        this.formulariosService
            .obtenerFormularioPorTipo(this.tipoFormulario)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (data) => {
                    this.formularioData = data;
                    this.inicializarFormulario();
                    this.cargando = false;
                },
                error: (err) => {
                    this.error = 'Error al cargar el formulario de valoración';
                    this.cargando = false;
                    console.error('Error:', err);
                }
            });
    }

    inicializarFormulario(): void {
        if (!this.formularioData) return;

        const group: any = {};

        this.formularioData.preguntas.forEach(pregunta => {
            const validators = pregunta.obligatoria ? [Validators.required] : [];
            group[`pregunta_${pregunta.idPregunta}`] = [null, validators];
        });

        this.valoracionForm = this.fb.group(group);
    }

    seleccionarRespuesta(idPregunta: number, valor: number): void {
        const controlName = `pregunta_${idPregunta}`;
        this.valoracionForm.get(controlName)?.setValue(valor);
        this.actualizarSatisfaccionGeneral();
    }

    estaSeleccionado(idPregunta: number, valor: number): boolean {
        const controlName = `pregunta_${idPregunta}`;
        return this.valoracionForm.get(controlName)?.value === valor;
    }

    actualizarSatisfaccionGeneral(): void {
        if (!this.formularioData) return;

        const valores = this.formularioData.preguntas
            .map(p => this.valoracionForm.get(`pregunta_${p.idPregunta}`)?.value)
            .filter(v => v !== null);

        if (valores.length === 0) {
            this.satisfaccionGeneral = null;
            return;
        }

        const promedio = valores.reduce((a, b) => a + b, 0) / valores.length;

        if (promedio <= 2.5) {
            this.satisfaccionGeneral = 'insatisfecho';
        } else if (promedio <= 3.5) {
            this.satisfaccionGeneral = 'neutral';
        } else {
            this.satisfaccionGeneral = 'satisfecho';
        }
    }

    enviarValoracion(): void {
        if (this.enviando || !this.formularioData) {
            return;
        }
        this.errorEnvio = '';
        if (this.valoracionForm.invalid) {
            Object.keys(this.valoracionForm.controls).forEach(key => {
                this.valoracionForm.get(key)?.markAsTouched();
            });
            const faltan = this.formularioData.preguntas
                .filter(p => this.valoracionForm.get(`pregunta_${p.idPregunta}`)?.invalid).length;
            this.errorEnvio = faltan === 1
                ? 'Falta responder 1 pregunta obligatoria.'
                : `Faltan responder ${faltan} preguntas obligatorias.`;
            return;
        }

        this.enviando = true;

        // El backend exige todas las preguntas del formulario y cada una una sola vez: se envía una
        // respuesta por idPregunta, en el orden del formulario, aunque el formulario la repitiera
        const preguntas = Array.from(
            new Map(this.formularioData.preguntas.map(p => [p.idPregunta, p] as const)).values()
        );
        const respuestas: OpcionRespuestaRequestDTO[] = preguntas.map(pregunta => {
            const valor = this.valoracionForm.get(`pregunta_${pregunta.idPregunta}`)?.value;
            
            const respuesta: OpcionRespuestaRequestDTO = {
                idEmprendimiento: this.idEmprendimiento,
                idRespuesta: null,
                idRespuestaValoracion: null,
                idsPregunta: pregunta.idPregunta,
                idsOpciones: null, // Para valoraciones de escala no hay opciones
                valorescala: valor,
                tipoFormulario: this.tipoFormulario
            };
            // Valoración por QR: el backend valida que todas las respuestas traigan el mismo token y que
            // este resuelva a este emprendimiento; no lo guarda (docs/api/qr.md, sección 4)
            if (this.tokenQr) {
                respuesta.tokenQr = this.tokenQr;
            }
            return respuesta;
        });

        // Enviar al backend
        this.valoracionService.guardarRespuestas(respuestas)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: () => {
                    this.enviado = true;
                    this.enviando = false;
                    
                    setTimeout(() => {
                        this.router.navigate(['/emprendimientos', this.idEmprendimiento]);
                    }, 2000);
                },
                error: (err) => {
                    this.errorEnvio = this.mensajeErrorEnvio(err);
                    this.enviando = false;
                }
            });
    }

    /** Mensaje al fallar el envío; si el QR dejó de valer entre el escaneo y el envío, lo dice */
    private mensajeErrorEnvio(err: unknown): string {
        const api = leerErrorApi(err);
        // Límite de frecuencia de la valoración pública (docs/api/errores.md, qr.md)
        if (api.status === 429) {
            return MENSAJE_DEMASIADAS_VALORACIONES;
        }
        if (this.tokenQr && (api.status === 410 || api.status === 404)) {
            return mensajeErrorQrVisitante(err);
        }
        if (api.status >= 400 && api.status < 500 && api.message) {
            return api.message;
        }
        if (api.status === 0 || api.status >= 500) {
            return mensajeErrorInesperado(api);
        }
        return 'Error al enviar la valoración. Por favor, intenta nuevamente.';
    }

    obtenerEtiquetaEscala(pregunta: Pregunta, valor: number): string {
        // Para escalas de 5
        if (pregunta.numeroRespuestas === 5) {
            const etiquetas = ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'];
            return etiquetas[valor - 1] || '';
        }

        // Para NPS (escala de 10)
        if (pregunta.numeroRespuestas === 10) {
            if (valor <= 6) return 'Detractor';
            if (valor <= 8) return 'Pasivo';
            return 'Promotor';
        }

        return '';
    }

    /** Texto del botón para lectores de pantalla: "4 de 5, Bueno" */
    etiquetaBoton(pregunta: Pregunta, valor: number): string {
        const etiqueta = this.obtenerEtiquetaEscala(pregunta, valor);
        return `${valor} de ${pregunta.numeroRespuestas}${etiqueta ? ', ' + etiqueta : ''}`;
    }

    getArrayFromNumber(n: number): number[] {
        return Array.from({ length: n }, (_, i) => i + 1);
    }

    tieneEscalaCinco(): boolean {
        return this.formularioData?.preguntas.some(p => p.numeroRespuestas === 5) || false;
    }
}
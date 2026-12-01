import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { PROVEEDORES_PRUEBA } from './proveedores-prueba';
import { perfilDePrueba, IMAGEN_PRUEBA } from './perfil-prueba';
import { DOCUMENTO_PRUEBA, ESTADO_ACEPTADO } from './consentimiento-prueba';
import { EditarPerfilComponent } from '../app/modules/emprendedor/gestion-emprendedor/editar-perfil/editar-perfil.component';
import { SeccionPersonalComponent } from '../app/modules/emprendedor/gestion-emprendedor/seccion-personal/seccion-personal.component';
import { ConsentimientoIaDialogComponent } from '../app/shared/components/consentimiento-ia-dialog/consentimiento-ia-dialog.component';
import { AdminCatalogosComponent } from '../app/modules/admin/admin-catalogos/admin-catalogos.component';
import { EmprendimientoDetailComponent } from '../app/modules/landing/emprendimiento-detail/emprendimiento-detail.component';
import { ValoracionComponent } from '../app/modules/landing/valoracion/valoracion.component';
import { CardsComponent } from '../app/layout/cards/cards.component';
import { ResultadoAutoevaluacionComponent } from '../app/modules/emprendedor/resultado-autoevaluacion/resultado-autoevaluacion.component';
import { AdminUmbralComponent } from '../app/modules/admin/admin-umbral/admin-umbral.component';
import { resultadoPrueba, umbralPrueba } from './autoevaluacion-prueba';
import { MENSAJE_410_ESCANEO, TOKEN_QR, errorApi, esperarHasta, formularioServicioPrueba } from './qr-prueba';
import { RoadmapEmprendedorComponent } from '../app/modules/emprendedor/roadmap-emprendedor/roadmap-emprendedor.component';
import { MisRoadmapsComponent } from '../app/modules/emprendedor/mis-roadmaps/mis-roadmaps.component';
import { AsistenteComponent } from '../app/modules/emprendedor/asistente/asistente.component';
import {
  MENSAJE_CONTINGENCIA_ROADMAP, PREGUNTAS_PRUEBA, conversacionPrueba, conversacionesPrueba, misRoadmapsPrueba,
  roadmapPrueba, usoPrueba
} from './roadmap-prueba';

/**
 * RNF-01 en las vistas nuevas de los Sprints 3 a 5: a 360, 390 y 430 px, sin desplazamiento horizontal y con
 * botones de al menos 44 px de alto. Mide el diseño real en Chrome: las pruebas corren dentro del
 * iframe de Karma, así que se le cambia el ancho y las media queries de Tailwind responden igual que
 * en un teléfono. (Chrome sin interfaz no acepta ventanas de menos de 500 px.)
 */
const marco = window.frameElement as HTMLElement | null;
const ANCHOS = [360, 390, 430];

for (const anchoObjetivo of ANCHOS) describe(`RNF-01: vistas del Sprint 3 a ${anchoObjetivo} px`, () => {
  let http: HttpTestingController;
  let anchoOriginal = '';
  /** La resolución del token del QR responde 410 */
  let qrNoDisponible = false;
  /** El asistente no tiene conversaciones anteriores (muestra las preguntas sugeridas) */
  let sinConversaciones = false;

  beforeEach(() => {
    if (!marco) {
      pending('Las pruebas no corren dentro del iframe de Karma');
      return;
    }
    anchoOriginal = marco.style.width;
    marco.style.width = `${anchoObjetivo}px`;
    // Fuerza el nuevo diseño antes de medir
    marco.getBoundingClientRect();
  });

  function responderTodo(): void {
    for (let i = 0; i < 5; i++) {
      const pendientes: TestRequest[] = http.match(() => true);
      if (pendientes.length === 0) {
        return;
      }
      for (const peticion of pendientes) {
        const url = peticion.request.url;
        if (url.endsWith('/v1/usuarios/perfil')) {
          peticion.flush(perfilDePrueba());
        } else if (url.includes('/v1/roadmap/emprendimiento/')) {
          peticion.flush(roadmapPrueba({ origen: 'PLANTILLA', degradado: true, mensajeContingencia: MENSAJE_CONTINGENCIA_ROADMAP }));
        } else if (url.endsWith('/v1/roadmap/mis-roadmaps')) {
          peticion.flush(misRoadmapsPrueba());
        } else if (url.endsWith('/v1/asistente/preguntas-sugeridas')) {
          peticion.flush(PREGUNTAS_PRUEBA);
        } else if (url.endsWith('/v1/asistente/uso')) {
          peticion.flush(usoPrueba());
        } else if (url.endsWith('/mensajes') && url.includes('/v1/asistente/conversaciones/')) {
          peticion.flush(conversacionPrueba());
        } else if (url.endsWith('/v1/asistente/conversaciones')) {
          peticion.flush(sinConversaciones ? [] : conversacionesPrueba());
        } else if (url.endsWith('/perfil-emprendedor')) {
          peticion.flush({
            sectores: [{ id: 11, nombre: 'Tecnología y software', descripcion: null, orden: 1, activo: true }],
            etapas: [{ id: 2, nombre: 'Validación', descripcion: null, orden: 2, activo: true }],
            objetivos: [{ id: 1, nombre: 'Conseguir mis primeros clientes con un nombre de objetivo bastante largo', descripcion: null, orden: 1, activo: true }]
          });
        } else if (url.endsWith('/v1/provincia')) {
          peticion.flush([{ id: 10, nombre: 'Santo Domingo de los Tsáchilas', activo: true }]);
        } else if (url.includes('/v1/ciudad/provincia/')) {
          peticion.flush([{ id: 33, nombreCiudad: 'Guayaquil', provincia: { id: 10, nombre: 'Guayas', activo: true } }]);
        } else if (url.endsWith('/consentimiento-ia/estado')) {
          peticion.flush(ESTADO_ACEPTADO);
        } else if (url.endsWith('/consentimiento-ia/documento')) {
          peticion.flush(DOCUMENTO_PRUEBA);
        } else if (url.includes('/v1/catalogos/')) {
          peticion.flush([
            { id: 1, nombre: 'Turismo, hotelería y gastronomía', descripcion: 'Una descripción larga para comprobar que el texto se ajusta al ancho del teléfono sin salirse', orden: 12, activo: true },
            { id: 2, nombre: 'Otro', descripcion: null, orden: 15, activo: false }
          ]);
        } else if (url.endsWith('/resultado')) {
          peticion.flush(resultadoPrueba());
        } else if (url.endsWith('/umbral-autoevaluacion')) {
          peticion.flush(umbralPrueba());
        } else if (url.includes('/v1/qr/emprendimiento/')) {
          peticion.flush({ token: TOKEN_QR });
        } else if (url.includes('/v1/qr/')) {
          if (qrNoDisponible) {
            peticion.flush(errorApi(410, 'QR_NO_DISPONIBLE', MENSAJE_410_ESCANEO), { status: 410, statusText: 'Gone' });
          } else {
            peticion.flush({ idEmprendimiento: 1, tipoFormulario: 'EVALUACION_SERVICIO', nombreComercial: 'Cafetería artesanal del puerto' });
          }
        } else if (url.includes('/v1/formularios/tipo/')) {
          peticion.flush(formularioServicioPrueba());
        } else if (url.includes('/publico')) {
          peticion.flush({
            id: 1, nombreComercial: 'Cafetería artesanal del puerto', anioCreacion: '2024', activoEmprendimiento: true,
            aceptaDatosPublicos: true, fechaCreacion: '2024-01-01', fechaActualizacion: '2024-01-01',
            estadoEmprendimiento: 'PUBLICADO', usuarioId: 7, nombreUsuario: 'Ana', ciudadId: 33, nombreCiudad: 'Guayaquil',
            tipoEmprendimientoId: 1, nombreTipoEmprendimiento: 'Emprendimiento', categorias: [], descripciones: [],
            presenciasDigitales: [], multimedia: [], fotoEmprendedorUrl: IMAGEN_PRUEBA, fotoEmprendedorMiniaturaUrl: IMAGEN_PRUEBA
          });
        } else {
          peticion.flush({ fotoUrl: null, fotoMiniaturaUrl: null, fotoActualizada: null, fotoUrlExpiraEn: null });
        }
      }
    }
  }

  async function montar<T>(componente: Type<T>, preparar?: (f: ComponentFixture<T>) => void, extra: unknown[] = []): Promise<HTMLElement> {
    localStorage.setItem('perfil', JSON.stringify({ nombre: 'Ana', apellido: 'Pérez', nombreRol: 'EMPRENDEDOR' }));
    await TestBed.configureTestingModule({
      imports: [componente],
      providers: [
        ...PROVEEDORES_PRUEBA,
        { provide: MatDialogRef, useValue: { close: () => undefined } },
        { provide: MAT_DIALOG_DATA, useValue: { motivo: null } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
        ...(extra as [])
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(componente);
    preparar?.(fixture);
    fixture.detectChanges();
    responderTodo();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function revisar(raiz: HTMLElement, nombre: string): void {
    const ancho = window.innerWidth;
    expect(ancho).withContext('ancho del iframe').toBe(anchoObjetivo);
    expect(raiz.scrollWidth).withContext(`${nombre}: ancho del contenido a ${ancho}px`).toBeLessThanOrEqual(ancho);
    const desbordados = Array.from(raiz.querySelectorAll<HTMLElement>('*')).filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > ancho + 1 && getComputedStyle(e).position !== 'fixed';
    });
    expect(desbordados.map((e) => `${e.tagName}.${e.className}`.slice(0, 80)))
      .withContext(`${nombre}: elementos que se salen a ${ancho}px`)
      .toEqual([]);
    for (const boton of Array.from(raiz.querySelectorAll<HTMLElement>('button, a.min-h-\\[44px\\]'))) {
      const r = boton.getBoundingClientRect();
      if (r.width === 0 || boton.closest('.hidden') || boton.closest('app-navbar-admin, app-navbar, app-footer')) {
        continue;
      }
      expect(Math.round(r.height))
        .withContext(`${nombre}: alto de "${boton.textContent?.trim()}"`)
        .toBeGreaterThanOrEqual(44);
    }
  }

  afterEach(() => {
    http?.verify();
    localStorage.clear();
    qrNoDisponible = false;
    sinConversaciones = false;
    if (marco) {
      marco.style.width = anchoOriginal;
    }
  });

  it('formulario de perfil (foto, datos y atributos)', async () => {
    const raiz = await montar(EditarPerfilComponent, (f) => f.componentRef.setInput('perfil', perfilDePrueba()));
    revisar(raiz, 'EditarPerfil');
  });

  it('pestaña Mi Perfil con consentimiento de IA', async () => {
    revisar(await montar(SeccionPersonalComponent), 'SeccionPersonal');
  });

  it('diálogo de consentimiento de IA', async () => {
    revisar(await montar(ConsentimientoIaDialogComponent), 'ConsentimientoIaDialog');
  });

  it('administración de catálogos', async () => {
    const raiz = await montar(AdminCatalogosComponent);
    revisar(raiz.querySelector('main') as HTMLElement, 'AdminCatalogos');
  });

  it('emprendimiento publicado con la foto de la persona emprendedora', async () => {
    const raiz = await montar(EmprendimientoDetailComponent);
    const contenido = raiz.querySelector('.emprendedor-publico') as HTMLElement;
    expect(contenido).not.toBeNull();
    revisar(contenido, 'EmprendimientoDetail (foto)');
  });

  // Sprint 4: valoración por QR (RF-07) y QR del dueño (RF-06, RF-09). La ruta de prueba devuelve '1'
  // para cualquier parámetro, así que ValoracionComponent la trata como el token del QR
  it('valoración abierta desde el código QR', async () => {
    const raiz = await montar(ValoracionComponent);
    expect(raiz.querySelector('form')).withContext('formulario de valoración').not.toBeNull();
    revisar(raiz, 'Valoracion (QR)');
  });

  it('código QR no disponible (410)', async () => {
    qrNoDisponible = true;
    const raiz = await montar(ValoracionComponent);
    expect(raiz.textContent).toContain(MENSAJE_410_ESCANEO);
    revisar(raiz, 'Valoracion (QR 410)');
  });

  it('enlace "Califica este emprendimiento" del detalle público', async () => {
    const raiz = await montar(EmprendimientoDetailComponent);
    const seccion = raiz.querySelector('.detalle-valorar') as HTMLElement;
    expect(seccion).not.toBeNull();
    revisar(seccion, 'EmprendimientoDetail (valorar)');
    const enlace = seccion.querySelector('a') as HTMLElement;
    expect(Math.round(enlace.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  });

  it('sección del QR en el detalle, vista por el dueño', async () => {
    let fixture: ComponentFixture<EmprendimientoDetailComponent> | undefined;
    const raiz = await montar(EmprendimientoDetailComponent, (f) => {
      fixture = f;
      localStorage.setItem('token', 'jwt-de-prueba');
      localStorage.setItem('perfil', JSON.stringify({ id: 7, nombre: 'Ana', nombreRol: 'EMPRENDEDOR' }));
    });
    responderTodo();
    await esperarHasta(() => !!raiz.querySelector('.qr-imagen') || (fixture!.detectChanges(), false));
    fixture!.detectChanges();
    const seccion = raiz.querySelector('.detalle-qr') as HTMLElement;
    expect(seccion).not.toBeNull();
    revisar(seccion, 'EmprendimientoDetail (QR)');
    (seccion.querySelector('.qr-regenerar') as HTMLButtonElement).click();
    fixture!.detectChanges();
    revisar(seccion, 'EmprendimientoDetail (confirmar regeneración)');
  });

  it('panel del QR en la tarjeta del dueño', async () => {
    let fixture: ComponentFixture<CardsComponent> | undefined;
    const raiz = await montar(CardsComponent, (f) => {
      fixture = f;
      f.componentRef.setInput('items', [{ id: 1, title: 'Cafetería artesanal del puerto', image: IMAGEN_PRUEBA, status: 'Aprobado' }]);
      f.componentRef.setInput('mostrarQr', true);
    });
    (raiz.querySelector('.card-qr') as HTMLButtonElement).click();
    fixture!.detectChanges();
    responderTodo();
    await esperarHasta(() => !!raiz.querySelector('.qr-imagen') || (fixture!.detectChanges(), false));
    fixture!.detectChanges();
    revisar(raiz.querySelector('.card-qr-panel > div') as HTMLElement, 'Cards (panel QR)');
  });

  // Sprint 4: resultado de la autoevaluación (RF-08) y umbral (RF-11b)
  it('resultado de la autoevaluación por dimensión', async () => {
    const raiz = await montar(ResultadoAutoevaluacionComponent);
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelectorAll('[role="progressbar"]').length).toBe(3);
    revisar(main, 'ResultadoAutoevaluacion');
  });

  it('umbral de autoevaluación del administrador', async () => {
    const raiz = await montar(AdminUmbralComponent);
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelector('.umbral-form')).not.toBeNull();
    revisar(main, 'AdminUmbral');
    const input = main.querySelector('.umbral-input') as HTMLElement;
    expect(Math.round(input.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  });
  // Sprint 5: roadmap adaptativo (RF-12 a RF-17) y asistente (RF-18 a RF-22)
  it('roadmap del emprendedor (degradado, con tareas y retroalimentación)', async () => {
    let fixture: ComponentFixture<RoadmapEmprendedorComponent> | undefined;
    const raiz = await montar(RoadmapEmprendedorComponent, (f) => (fixture = f));
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelector('.roadmap-degradado')).not.toBeNull();
    expect(main.querySelectorAll('.roadmap-tarea').length).toBe(4);
    revisar(main, 'RoadmapEmprendedor');
    (main.querySelector('.roadmap-regenerar') as HTMLButtonElement).click();
    fixture!.detectChanges();
    revisar(main, 'RoadmapEmprendedor (confirmar regeneración)');
  });

  it('mis roadmaps (vista consolidada)', async () => {
    const raiz = await montar(MisRoadmapsComponent);
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelectorAll('.mis-roadmaps-item').length).toBe(2);
    revisar(main, 'MisRoadmaps');
  });

  it('asistente con una conversación del historial', async () => {
    let fixture: ComponentFixture<AsistenteComponent> | undefined;
    const raiz = await montar(AsistenteComponent, (f) => (fixture = f));
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelectorAll('.asistente-mensaje').length).toBe(2);
    revisar(main, 'Asistente');
    (main.querySelector('.asistente-ver-historial') as HTMLButtonElement).click();
    fixture!.detectChanges();
    expect(main.querySelector('.asistente-conversacion')).not.toBeNull();
    revisar(main, 'Asistente (historial abierto)');
    const enviar = main.querySelector('.asistente-enviar') as HTMLElement;
    expect(Math.round(enviar.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);
  });

  it('asistente sin conversaciones, con las preguntas sugeridas', async () => {
    sinConversaciones = true;
    const raiz = await montar(AsistenteComponent);
    const main = raiz.querySelector('main') as HTMLElement;
    expect(main.querySelectorAll('.asistente-sugerida').length).toBe(PREGUNTAS_PRUEBA.length);
    revisar(main, 'Asistente (preguntas sugeridas)');
  });
});

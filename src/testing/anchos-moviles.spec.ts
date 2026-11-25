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

/**
 * RNF-01 en las vistas nuevas del Sprint 3: a 360, 390 y 430 px, sin desplazamiento horizontal y con
 * botones de al menos 44 px de alto. Mide el diseño real en Chrome: las pruebas corren dentro del
 * iframe de Karma, así que se le cambia el ancho y las media queries de Tailwind responden igual que
 * en un teléfono. (Chrome sin interfaz no acepta ventanas de menos de 500 px.)
 */
const marco = window.frameElement as HTMLElement | null;
const ANCHOS = [360, 390, 430];

for (const anchoObjetivo of ANCHOS) describe(`RNF-01: vistas del Sprint 3 a ${anchoObjetivo} px`, () => {
  let http: HttpTestingController;
  let anchoOriginal = '';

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
});

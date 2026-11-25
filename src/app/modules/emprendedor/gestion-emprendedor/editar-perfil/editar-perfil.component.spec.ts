import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';

import { EditarPerfilComponent } from './editar-perfil.component';
import { PROVEEDORES_PRUEBA } from '../../../../../testing/proveedores-prueba';
import { perfilDePrueba } from '../../../../../testing/perfil-prueba';
import { environment } from '../../../../../environments/environment';
import { PerfilUsuario } from '../../../../core/types/perfil.types';

const API = environment.api_url;
const API_PERFIL = `${API}/v1/usuarios/perfil`;
const CATALOGOS = {
  sectores: [
    { id: 1, nombre: 'Agroindustria y alimentos', descripcion: null, orden: 1, activo: true },
    { id: 11, nombre: 'Tecnología y software', descripcion: null, orden: 11, activo: true }
  ],
  // La etapa guardada (2) ya no está activa: no viene en el catálogo
  etapas: [{ id: 1, nombre: 'Idea', descripcion: null, orden: 1, activo: true }],
  objetivos: [{ id: 1, nombre: 'Conseguir mis primeros clientes', descripcion: null, orden: 1, activo: true }]
};

describe('EditarPerfilComponent (RF-01, RF-02, RF-03)', () => {
  let fixture: ComponentFixture<EditarPerfilComponent>;
  let component: EditarPerfilComponent;
  let http: HttpTestingController;
  let guardados: PerfilUsuario[];

  async function crear(perfil: PerfilUsuario = perfilDePrueba()): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [EditarPerfilComponent],
      providers: PROVEEDORES_PRUEBA
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EditarPerfilComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('perfil', perfil);
    guardados = [];
    component.guardado.subscribe((p) => guardados.push(p));
    fixture.detectChanges();

    http.expectOne(`${API}/v1/provincia`).flush([{ id: 10, nombre: 'Guayas', activo: true }]);
    if (perfil.nombreRol === 'EMPRENDEDOR') {
      http.expectOne(`${API}/v1/catalogos/perfil-emprendedor`).flush(CATALOGOS);
    }
    const provincia = perfil.perfilEmprendedor?.ubicacion?.provinciaId;
    if (provincia) {
      http
        .expectOne(`${API}/v1/ciudad/provincia/${provincia}`)
        .flush([{ id: 33, nombreCiudad: 'Guayaquil', provincia: { id: 10, nombre: 'Guayas', activo: true } }]);
    }
    fixture.detectChanges();
  }

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function guardar(): TestRequest {
    (html().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    return http.expectOne((r) => r.url === API_PERFIL && r.method === 'PUT');
  }

  function error(peticion: TestRequest, status: number, codigo: string, message: string): void {
    peticion.flush({ status, codigo, message, timestamp: 't' }, { status, statusText: 'Error' });
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('carga el perfil en una sola vista: foto, datos básicos y atributos del emprendedor', async () => {
    await crear();
    const v = component.form.getRawValue();
    expect(v.nombre).toBe('Ana');
    expect(v.fechaNacimiento).toBe('2001-05-10');
    expect(v.sectorId).toBe(11);
    expect(v.fechaInicioActividades).toBe('2024-03');
    expect(v.ciudadId).toBe(33);
    expect(html().querySelector('app-selector-foto-perfil')).not.toBeNull();
    expect(html().querySelector('#perfil-sector')).not.toBeNull();
    expect(html().textContent).toContain('2 años y 8 meses');
  });

  it('los selects usan el catálogo y conservan el valor guardado que ya no se ofrece', async () => {
    await crear();
    const etapas = Array.from(html().querySelectorAll('#perfil-etapa option')).map((o) => o.textContent?.trim());
    expect(etapas).toEqual(['Sin seleccionar', 'Idea', 'Validación (ya no disponible)']);
    expect(component.form.controls.etapaId.value).toBe(2);
  });

  it('envía exactamente los campos del contrato (PUT completo)', async () => {
    await crear();
    component.form.patchValue({ tamanoEquipo: 4, fechaInicioActividades: '2023-07' });
    const peticion = guardar();
    expect(peticion.request.body).toEqual({
      nombre: 'Ana',
      apellido: 'Pérez',
      genero: 'Femenino',
      correo: 'ana.perez@uees.edu.ec',
      fechaNacimiento: '2001-05-10T00:00:00',
      sectorId: 11,
      etapaId: 2,
      objetivoId: 1,
      fechaInicioActividades: '2023-07-01',
      tamanoEquipo: 4,
      ciudadId: 33
    });
    peticion.flush(perfilDePrueba());
    expect(guardados.length).toBe(1);
  });

  it('un administrador no envía atributos de emprendedor', async () => {
    await crear(perfilDePrueba({ nombreRol: 'ADMINISTRADOR', idRol: 1, perfilEmprendedor: null }));
    expect(html().querySelector('#perfil-sector')).toBeNull();
    const peticion = guardar();
    expect(Object.keys(peticion.request.body).sort()).toEqual(['apellido', 'correo', 'fechaNacimiento', 'genero', 'nombre']);
    peticion.flush(perfilDePrueba({ nombreRol: 'ADMINISTRADOR', perfilEmprendedor: null }));
  });

  it('valida en el cliente antes de enviar', async () => {
    await crear();
    component.form.patchValue({ nombre: '   ', tamanoEquipo: 0, fechaInicioActividades: '1899-12' });
    (html().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectNone(API_PERFIL);
    expect(component.mensaje('nombre')).toBe('Este campo es obligatorio');
    expect(component.mensaje('tamanoEquipo')).toContain('entre 1 y 1000');
    expect(component.mensaje('fechaInicioActividades')).toContain('1900');
  });

  it('muestra cada error de validación del servidor junto a su campo', async () => {
    await crear();
    error(
      guardar(),
      400,
      'DATOS_INVALIDOS',
      'El nombre es obligatorio. El tamaño del equipo debe ser como máximo 1000'
    );
    expect(html().querySelector('#perfil-nombre-error')?.textContent).toContain('El nombre es obligatorio');
    expect(html().querySelector('#perfil-equipo-error')?.textContent).toContain('como máximo 1000');
    expect(html().querySelector('#perfil-nombre')?.getAttribute('aria-invalid')).toBe('true');
    expect(guardados.length).toBe(0);

    // Al corregir el campo el error del servidor desaparece
    component.form.controls.nombre.setValue('Ana María');
    fixture.detectChanges();
    expect(html().querySelector('#perfil-nombre-error')).toBeNull();
  });

  it('correo en uso, valor de catálogo desactivado y 404 de ciudad van a su campo', async () => {
    await crear();
    error(guardar(), 400, 'SOLICITUD_INVALIDA', 'El correo ana@uees.edu.ec ya está en uso');
    expect(component.mensaje('correo')).toContain('ya está en uso');

    // Mientras el campo siga con el error del servidor no se reenvía: hay que corregirlo
    (html().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectNone(API_PERFIL);
    component.form.controls.correo.setValue('ana.otra@uees.edu.ec');

    error(guardar(), 400, 'SOLICITUD_INVALIDA', 'El sector seleccionado ya no está disponible');
    expect(component.mensaje('sectorId')).toContain('ya no está disponible');
    component.form.controls.sectorId.setValue(1);

    error(guardar(), 404, 'RECURSO_NO_ENCONTRADO', 'No existe la ciudad con id 99');
    expect(component.mensaje('ciudadId')).toContain('ciudad con id 99');
  });

  it('un 500 muestra el mensaje genérico, no el texto del servidor', async () => {
    await crear();
    error(guardar(), 500, 'ERROR_INTERNO', 'NullPointerException');
    expect(component.errorGeneral).not.toContain('NullPointer');
    expect(html().querySelector('.editar-perfil-error')).not.toBeNull();
  });

  it('después de guardar los datos sube la foto nueva', async () => {
    await crear();
    const archivo = new File([new Uint8Array([1])], 'yo.jpg', { type: 'image/jpeg' });
    component.alCambiarFoto({ tipo: 'nueva', archivo });
    guardar().flush(perfilDePrueba());
    const subida = http.expectOne(`${API_PERFIL}/foto`);
    expect(subida.request.method).toBe('POST');
    subida.flush({ fotoUrl: 'data:,nueva', fotoMiniaturaUrl: 'data:,mini', fotoActualizada: 'x', fotoUrlExpiraEn: '2999-01-01T00:00:00Z' });
    expect(guardados[0].fotoUrl).toBe('data:,nueva');
  });

  it('quitar la foto la elimina al guardar', async () => {
    await crear();
    component.alCambiarFoto({ tipo: 'eliminar' });
    guardar().flush(perfilDePrueba());
    const borrado = http.expectOne(`${API_PERFIL}/foto`);
    expect(borrado.request.method).toBe('DELETE');
    borrado.flush(null, { status: 204, statusText: 'No Content' });
    expect(guardados[0].fotoUrl).toBeNull();
  });

  it('si la foto falla (413) avisa junto a la foto y no cierra el formulario', async () => {
    await crear();
    component.alCambiarFoto({ tipo: 'nueva', archivo: new File([new Uint8Array([1])], 'yo.png', { type: 'image/png' }) });
    guardar().flush(perfilDePrueba());
    const subida = http.expectOne(`${API_PERFIL}/foto`);
    subida.flush(
      { status: 413, codigo: 'ARCHIVO_DEMASIADO_GRANDE', message: 'La foto supera el tamaño máximo de 10 MB', timestamp: 't' },
      { status: 413, statusText: 'Payload Too Large' }
    );
    fixture.detectChanges();
    expect(guardados.length).toBe(0);
    expect(html().querySelector('.selector-foto-error')?.textContent).toContain('10 MB');
    expect(component.errorGeneral).toContain('Tus datos se guardaron');
  });
});

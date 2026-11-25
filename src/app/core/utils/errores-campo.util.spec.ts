import { repartirErroresPorCampo, separarMensajes } from './errores-campo.util';
import { REGLAS_CAMPOS_PERFIL } from '../../modules/emprendedor/gestion-emprendedor/editar-perfil/editar-perfil.component';

describe('errores-campo.util', () => {
  it('separa los errores que llegan juntos con ". "', () => {
    expect(separarMensajes('El nombre es obligatorio. El tamaño del equipo debe ser como máximo 1000')).toEqual([
      'El nombre es obligatorio',
      'El tamaño del equipo debe ser como máximo 1000'
    ]);
    expect(separarMensajes(null)).toEqual([]);
  });

  it('reparte los mensajes del contrato de perfil por campo', () => {
    const { porCampo, generales } = repartirErroresPorCampo(
      'El nombre es obligatorio. La fecha de inicio de actividades no puede ser anterior a 1900-01-01. ' +
        'El correo ana@uees.edu.ec ya está en uso. El sector seleccionado ya no está disponible. ' +
        'No existe la ciudad con id 99. El tamaño del equipo debe ser como máximo 1000. Algo inesperado',
      REGLAS_CAMPOS_PERFIL
    );
    expect(porCampo.nombre).toBe('El nombre es obligatorio');
    expect(porCampo.fechaInicioActividades).toContain('inicio de actividades');
    expect(porCampo.fechaNacimiento).toBeUndefined();
    expect(porCampo.correo).toContain('ya está en uso');
    expect(porCampo.sectorId).toContain('ya no está disponible');
    expect(porCampo.ciudadId).toContain('ciudad con id 99');
    expect(porCampo.tamanoEquipo).toContain('1000');
    expect(generales).toEqual(['Algo inesperado']);
  });
});

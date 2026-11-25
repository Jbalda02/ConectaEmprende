import { PerfilUsuario } from '../app/core/types/perfil.types';

/** Datos de prueba con la forma de docs/api/perfil.md */
/** GIF de 1 x 1 px en línea: las imágenes de las pruebas no salen a la red */
export const IMAGEN_PRUEBA = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export const FOTO_PRUEBA = {
  fotoUrl: `${IMAGEN_PRUEBA}#foto`,
  fotoMiniaturaUrl: `${IMAGEN_PRUEBA}#miniatura`,
  fotoActualizada: '2026-11-24T15:02:11.482Z',
  fotoUrlExpiraEn: '2999-01-01T00:00:00Z'
};

export function perfilDePrueba(extra: Partial<PerfilUsuario> = {}): PerfilUsuario {
  return {
    id: 7,
    nombre: 'Ana',
    apellido: 'Pérez',
    genero: 'Femenino',
    correo: 'ana.perez@uees.edu.ec',
    fechaRegistro: '2025-12-11T00:00:00',
    fechaNacimiento: '2001-05-10T00:00:00',
    activo: true,
    nombreRol: 'EMPRENDEDOR',
    idRol: 2,
    ...FOTO_PRUEBA,
    perfilEmprendedor: {
      sector: { id: 11, nombre: 'Tecnología y software' },
      etapa: { id: 2, nombre: 'Validación' },
      objetivo: { id: 1, nombre: 'Conseguir mis primeros clientes' },
      fechaInicioActividades: '2024-03-01',
      antiguedadMeses: 32,
      tamanoEquipo: 3,
      ubicacion: { ciudadId: 33, ciudad: 'Guayaquil', provinciaId: 10, provincia: 'Guayas' }
    },
    ...extra
  };
}


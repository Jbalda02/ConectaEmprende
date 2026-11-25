/**
 * Perfil propio del usuario y del emprendedor (RF-01, RF-02, RF-03).
 * Contrato: docs/api/perfil.md y docs/api/catalogos.md
 */

/** Valor elegido de un catálogo, tal como llega en el perfil */
export interface ValorCatalogo {
  id: number;
  nombre: string;
}

export interface UbicacionPerfil {
  ciudadId: number;
  ciudad: string;
  provinciaId: number;
  provincia: string;
}

/** Atributos del emprendedor; todos pueden venir en null si nunca los llenó */
export interface PerfilEmprendedor {
  sector: ValorCatalogo | null;
  etapa: ValorCatalogo | null;
  objetivo: ValorCatalogo | null;
  /** AAAA-MM-DD */
  fechaInicioActividades: string | null;
  /** Calculado por el servidor; solo lectura */
  antiguedadMeses: number | null;
  tamanoEquipo: number | null;
  ubicacion: UbicacionPerfil | null;
}

/** URLs firmadas de la foto: vencen a los 15 minutos (RNF-18); no guardarlas en localStorage */
export interface FotoPerfil {
  fotoUrl: string | null;
  fotoMiniaturaUrl: string | null;
  fotoActualizada: string | null;
  fotoUrlExpiraEn: string | null;
}

/** `GET /v1/usuarios/perfil` y respuesta de `PUT /v1/usuarios/perfil` */
export interface PerfilUsuario extends FotoPerfil {
  id: number;
  nombre: string;
  apellido: string;
  genero: string;
  correo: string;
  fechaRegistro: string | null;
  fechaNacimiento: string | null;
  activo: boolean;
  nombreRol: string;
  idRol: number;
  /** null para ADMINISTRADOR */
  perfilEmprendedor: PerfilEmprendedor | null;
  /** Solo si el correo cambió: reemplaza al token guardado */
  jwtToken?: string;
}

/** Cuerpo de `PUT /v1/usuarios/perfil` (PUT completo; los atributos en null se borran) */
export interface ActualizarPerfilRequest {
  nombre: string;
  apellido: string;
  genero: string;
  correo: string;
  /** ISO 8601 con hora */
  fechaNacimiento: string;
  sectorId?: number | null;
  etapaId?: number | null;
  objetivoId?: number | null;
  /** AAAA-MM-DD */
  fechaInicioActividades?: string | null;
  tamanoEquipo?: number | null;
  ciudadId?: number | null;
}

/** Reglas de la foto que valida el cliente (el servidor decide): JPEG o PNG, de 1 byte a 10 MB */
export const FOTO_TIPOS_PERMITIDOS = ['image/jpeg', 'image/png'];
export const FOTO_BYTES_MAXIMOS = 10 * 1024 * 1024;

// ---------------------------------------------------------------------------------------------
// Catálogos

export type TipoCatalogo = 'sectores' | 'etapas' | 'objetivos';

export interface ElementoCatalogo {
  id: number;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
}

/** `GET /v1/catalogos/perfil-emprendedor`: solo activos y ya ordenados */
export interface CatalogosPerfilEmprendedor {
  sectores: ElementoCatalogo[];
  etapas: ElementoCatalogo[];
  objetivos: ElementoCatalogo[];
}

/** Cuerpo de crear y actualizar (PUT completo) */
export interface ElementoCatalogoRequest {
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
}

export const CATALOGO_NOMBRE_MAXIMO = 100;
export const CATALOGO_DESCRIPCION_MAXIMA = 255;
export const CATALOGO_ORDEN_MAXIMO = 9999;

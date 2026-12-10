/**
 * DTOs de los procesos de actualización iniciados por RRHH. Formas serializables (fechas ISO),
 * nunca entidades de dominio (R5).
 */
export type EstadoProceso = "BORRADOR" | "ABIERTO" | "CERRADO" | "ANULADO";

export interface AlcanceDTO {
  todos: boolean;
  direcciones: number[];
  dependencias: number[];
  direcciones_linea: number[];
  coordinaciones: number[];
  cedulas: string[];
  condiciones: ("ACTIVO" | "PASIVO")[];
  solo_incompletos: boolean;
}

export interface ResumenProrrogasDTO {
  total: number;
  vigentes: number;
  hasta: string | null;
}

export interface ProcesoDTO {
  id: string;
  nombre: string;
  descripcion: string;
  estado: EstadoProceso;
  fecha_apertura: string;
  fecha_cierre: string;
  fecha_cierre_real: string | null;
  alcance: AlcanceDTO;
  secciones: string[];
  campos: string[];
  obligatorio: boolean;
  dias_recordatorio: number[];
  notificar_al_abrir: boolean;
  notificar_recordatorios: boolean;
  notificar_prorrogas: boolean;
  notificar_al_cerrar: boolean;
  total_alcance: number;
  creado_por: string;
  abierto_por: string;
  cerrado_por: string;
  anulado_por: string;
  motivo_anulacion: string;
  fecha_anulacion: string | null;
  version: number;
  prorrogas: ResumenProrrogasDTO;
}

export interface PaginaProcesosDTO {
  count: number;
  limit: number;
  offset: number;
  results: ProcesoDTO[];
}

export interface ProrrogaProcesoDTO {
  id: string;
  cedula: string;
  nueva_fecha_limite: string;
  motivo: string;
  concedida_por: string;
  fecha: string | null;
  estado: "VIGENTE" | "VENCIDA" | "REEMPLAZADA";
}

export interface TrabajadorAlcanceDTO {
  cedula: string;
  nombres: string;
  apellidos: string;
}

export interface ParticipanteProcesoDTO {
  cedula: string;
  nombres: string;
  apellidos: string;
  estado: string;
  ventana_fin: string | null;
  prorroga_vigente_hasta: string | null;
}

export interface CoberturaProcesoDTO {
  total: number;
  por_estado: Record<string, number>;
  por_dependencia: { dependencia: string; total: number }[];
}

export interface UnidadDTO {
  id: number;
  nombre: string;
  dependenciaId?: number;
  direccionGeneralId?: number;
  direccionLineaId?: number;
}

export interface CatalogoAlcanceDTO {
  direcciones: UnidadDTO[];
  dependencias: UnidadDTO[];
  direccionesLinea: UnidadDTO[];
  coordinaciones: UnidadDTO[];
}

export interface DatosProcesoDTO {
  nombre: string;
  descripcion: string;
  fecha_apertura: string;
  fecha_cierre: string;
  alcance: AlcanceDTO;
  campos: string[];
  obligatorio: boolean;
  dias_recordatorio: number[];
  notificar_al_abrir: boolean;
  notificar_recordatorios: boolean;
  notificar_prorrogas: boolean;
  notificar_al_cerrar: boolean;
}

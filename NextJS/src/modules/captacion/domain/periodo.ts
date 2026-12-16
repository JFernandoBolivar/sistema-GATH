/** Períodos de captación, cargos y requisitos (A2/A3). Espejo de la API del backend. */

export type EstadoPeriodo = "BORRADOR" | "ABIERTO" | "CERRADO";
export type CategoriaRequisito = "LEGAL" | "INSTITUCIONAL" | "DESEABLE" | "INFORMATIVO";
export type EtapaDocumento = "POSTULACION" | "VERIFICACION" | "ONBOARDING";
export type EstadoBloqueVentana1 = "OCULTO" | "OPCIONAL" | "OBLIGATORIO";
export type BloqueVentana1 = "academico" | "experiencia" | "cv" | "disponibilidad" | "idiomas" | "certificaciones" | "referencias";

export const BLOQUES_VENTANA1: ReadonlyArray<{ id: BloqueVentana1; texto: string; ayuda: string }> = [
  { id: "academico", texto: "Formación académica", ayuda: "Nivel, título, institución y año." },
  { id: "experiencia", texto: "Experiencia laboral", ayuda: "Empresa, cargo, fechas y funciones." },
  { id: "cv", texto: "Currículum (CV)", ayuda: "Enlace al CV del postulante." },
  { id: "disponibilidad", texto: "Disponibilidad", ayuda: "Fecha, modalidad y movilidad." },
  { id: "idiomas", texto: "Idiomas", ayuda: "Idioma y nivel." },
  { id: "certificaciones", texto: "Certificaciones", ayuda: "Nombre, institución y año." },
  { id: "referencias", texto: "Referencias", ayuda: "Nombre, relación y teléfono." },
];

export const ESTADOS_BLOQUE: ReadonlyArray<{ valor: EstadoBloqueVentana1; texto: string }> = [
  { valor: "OCULTO", texto: "Oculto" },
  { valor: "OPCIONAL", texto: "Opcional" },
  { valor: "OBLIGATORIO", texto: "Obligatorio" },
];
export type PrioridadPostulacion = "PRINCIPAL" | "ALTERNATIVA" | "REASIGNADA";
export type EstadoPostulacionCargo = "ACTIVA" | "REASIGNADA";
export type Elegibilidad = "PENDIENTE" | "CUMPLE" | "NO_CUMPLE" | "NO_EVALUABLE";

export interface Periodo {
  id: string;
  nombre: string;
  descripcion: string;
  fechaApertura: string;
  fechaCierre: string;
  estado: EstadoPeriodo;
  permiteAlternativas: boolean;
  permitePostulanteElegir: boolean;
  exigirCargoPrincipal: boolean;
  maxAlternativas: number;
  bloquesVentana1: Record<BloqueVentana1, EstadoBloqueVentana1>;
  puestos: number;
  creadoPor: string;
  abiertoPor: string;
  cerradoPor: string;
  fechaCierreReal: string | null;
}

export interface Puesto {
  id: string;
  periodoId: string;
  titulo: string;
  codigo: string;
  cargoId: number | null;
  cargoEspecificoId: number | null;
  tipoNominaId: number | null;
  direccionGeneralId: number | null;
  direccionLineaId: number | null;
  coordinacionId: number | null;
  dependenciaId: number | null;
  plazas: number;
  ubicacion: string;
  modalidad: string;
  activo: boolean;
  requisitos: number;
  requisitosDetalle?: Requisito[];
}

export interface Requisito {
  id: string;
  puestoId: string;
  categoria: CategoriaRequisito;
  campo: string;
  operador: string;
  valor: string;
  descripcion: string;
  justificacion: string;
  orden: number;
  activo: boolean;
}

export interface DocumentoRequerido {
  id: string;
  periodoId: string;
  puestoId: string | null;
  tipo: string;
  nombre: string;
  obligatorio: boolean;
  etapa: EtapaDocumento;
  formatos: string;
  tamanoMax: number;
  activo: boolean;
  requiereJuridica: boolean;
}

export interface DetallePeriodo extends Periodo {
  puestosDetalle: Puesto[];
  documentos: DocumentoRequerido[];
}

export interface PostulacionCargo {
  id: string;
  expedienteId: string;
  puestoId: string;
  prioridad: PrioridadPostulacion;
  estado: EstadoPostulacionCargo;
  elegibilidad: Elegibilidad;
  resultadoSugerido: ResultadoRequisito;
  observaciones: string;
  motivo: string;
  puestoTitulo: string;
  puestoCodigo: string;
  periodoId: string;
  periodoNombre: string;
  evaluadoPor: string;
  evaluadoEn: string | null;
}

export interface DatosPostulacionCargo {
  puestoId: string;
  prioridad: "PRINCIPAL" | "ALTERNATIVA";
}

export type ResultadoRequisito = "CUMPLE" | "NO_CUMPLE" | "NO_EVALUABLE";

export interface EvaluacionRequisitoDTO {
  id: string;
  categoria: CategoriaRequisito;
  descripcion: string;
  campo: string;
  operador: string;
  valorEsperado: string;
  resultado: ResultadoRequisito;
  valorEncontrado: string;
  detalle: string;
}

export interface EvaluacionCargoDTO {
  postulacionId: string;
  puestoId: string;
  puestoTitulo: string;
  elegibilidadManual: Elegibilidad;
  resultadoSugerido: ResultadoRequisito;
  resumen: { cumple: number; no_cumple: number; no_evaluable: number };
  requisitos: EvaluacionRequisitoDTO[];
}

export type EstadoVerificacion = "PENDIENTE" | "VERIFICADO" | "RECHAZADO" | "NO_APLICA";
export type EstadoTarea = "PENDIENTE" | "EN_PROCESO" | "COMPLETADA";

export interface DocumentoDigitalVinculado {
  codigo: string;
  nombre: string;
  estado: string;
  documentoId: number | null;
  firmado: boolean;
}

export interface VerificacionDocumentoDTO {
  id: string;
  expedienteId: string;
  documentoRequeridoId: string;
  estado: EstadoVerificacion;
  observaciones: string;
  verificadoPor: string;
  verificadoEn: string | null;
  documentoNombre: string;
  documentoTipo: string;
  documentoEtapa: EtapaDocumento;
  documentoObligatorio: boolean;
  documentoRequiereJuridica: boolean;
  documentoDigital: DocumentoDigitalVinculado | null;
}

export interface TareaIncorporacionDTO {
  id: string;
  expedienteId: string;
  titulo: string;
  descripcion: string;
  responsable: string;
  estado: EstadoTarea;
  evidencia: string;
  orden: number;
  fechaLimite: string | null;
  completadaPor: string;
  completadaEn: string | null;
  empleadoCedula: string;
}

export interface DatosTarea {
  titulo: string;
  descripcion: string;
  responsable: string;
  orden: number;
  fechaLimite: string | null;
}

export type EstadoExcepcion = "SOLICITADA" | "VIGENTE" | "RECHAZADA" | "REVOCADA";

export const ESTADO_EXCEPCION: Record<EstadoExcepcion, { texto: string; tono: "neutral" | "info" | "success" | "danger" }> = {
  SOLICITADA: { texto: "Solicitada", tono: "info" },
  VIGENTE: { texto: "Vigente", tono: "success" },
  RECHAZADA: { texto: "Rechazada", tono: "danger" },
  REVOCADA: { texto: "Revocada", tono: "neutral" },
};

export interface ExcepcionDocumental {
  id: string;
  expedienteId: string;
  motivo: string;
  autoridad: string;
  referencia: string;
  documentos: string[];
  estado: EstadoExcepcion;
  solicitadaPor: string;
  solicitadaEn: string | null;
  autorizadaPor: string;
  autorizadaEn: string | null;
  aprobacionJuridica: boolean;
  referenciaJuridica: string;
  revocadaPor: string;
  revocadaEn: string | null;
  motivoRevocacion: string;
}

export interface DatosExcepcion {
  motivo: string;
  autoridad: string;
  referencia: string;
  documentos: string[];
}

export interface MetricasPeriodo {
  expedientes: number;
  porEstado: Record<string, number>;
  postulaciones: number;
  principales: number;
  alternativas: number;
  reasignadas: number;
  elegibilidad: Record<string, number>;
  resultadoSugerido: Record<string, number>;
  puestos: number;
  plazas: number;
}

export const ESTADO_VERIFICACION: Record<EstadoVerificacion, { texto: string; tono: "neutral" | "success" | "danger" | "warning" }> = {
  PENDIENTE: { texto: "Pendiente", tono: "neutral" },
  VERIFICADO: { texto: "Verificado", tono: "success" },
  RECHAZADO: { texto: "Rechazado", tono: "danger" },
  NO_APLICA: { texto: "No aplica", tono: "warning" },
};

export const ESTADO_TAREA: Record<EstadoTarea, { texto: string; tono: "neutral" | "info" | "success" }> = {
  PENDIENTE: { texto: "Pendiente", tono: "neutral" },
  EN_PROCESO: { texto: "En proceso", tono: "info" },
  COMPLETADA: { texto: "Completada", tono: "success" },
};

export interface PaginaPeriodos {
  results: Periodo[];
  total: number;
  limit: number;
  offset: number;
}

export interface DatosPeriodo {
  nombre: string;
  descripcion: string;
  fechaApertura: string;
  fechaCierre: string;
  permiteAlternativas: boolean;
  permitePostulanteElegir: boolean;
  exigirCargoPrincipal: boolean;
  maxAlternativas: number;
  bloquesVentana1: Record<BloqueVentana1, EstadoBloqueVentana1>;
}

export interface DatosPuesto {
  titulo: string;
  codigo: string;
  plazas: number;
  ubicacion: string;
  modalidad: string;
  cargoId: number | null;
  cargoEspecificoId: number | null;
  tipoNominaId: number | null;
  direccionGeneralId: number | null;
  direccionLineaId: number | null;
  coordinacionId: number | null;
  dependenciaId: number | null;
  activo: boolean;
}

export interface DatosRequisito {
  categoria: CategoriaRequisito;
  campo: string;
  operador: string;
  valor: string;
  descripcion: string;
  justificacion: string;
  orden: number;
  activo: boolean;
}

export interface DatosDocumento {
  tipo: string;
  nombre: string;
  puestoId: string | null;
  obligatorio: boolean;
  etapa: EtapaDocumento;
  formatos: string;
  tamanoMax: number;
  activo: boolean;
  requiereJuridica: boolean;
}

export const ESTADO_PERIODO: Record<EstadoPeriodo, { texto: string; tono: "neutral" | "success" | "warning" }> = {
  BORRADOR: { texto: "Borrador", tono: "neutral" },
  ABIERTO: { texto: "Abierto", tono: "success" },
  CERRADO: { texto: "Cerrado", tono: "warning" },
};

export const CATEGORIA_REQUISITO: Record<CategoriaRequisito, { texto: string; tono: "danger" | "warning" | "info" | "neutral" }> = {
  LEGAL: { texto: "Legal", tono: "danger" },
  INSTITUCIONAL: { texto: "Institucional", tono: "warning" },
  DESEABLE: { texto: "Deseable", tono: "info" },
  INFORMATIVO: { texto: "Informativo", tono: "neutral" },
};

export const ETAPA_DOCUMENTO: Record<EtapaDocumento, string> = {
  POSTULACION: "Postulación",
  VERIFICACION: "Verificación",
  ONBOARDING: "Incorporación",
};

export const PRIORIDAD_POSTULACION: Record<PrioridadPostulacion, { texto: string; tono: "success" | "info" | "warning" }> = {
  PRINCIPAL: { texto: "Principal", tono: "success" },
  ALTERNATIVA: { texto: "Alternativa", tono: "info" },
  REASIGNADA: { texto: "Reasignada", tono: "warning" },
};

export const ELEGIBILIDAD_POSTULACION: Record<Elegibilidad, { texto: string; tono: "neutral" | "success" | "danger" | "warning" }> = {
  PENDIENTE: { texto: "Pendiente de evaluar", tono: "neutral" },
  CUMPLE: { texto: "Cumple", tono: "success" },
  NO_CUMPLE: { texto: "No cumple", tono: "danger" },
  NO_EVALUABLE: { texto: "No evaluable", tono: "warning" },
};

export const OPERADORES = [
  ["TIENE", "Tiene"],
  ["NO_TIENE", "No tiene"],
  ["MAYOR_IGUAL", "Mayor o igual que"],
  ["MENOR_IGUAL", "Menor o igual que"],
  ["IGUAL", "Igual a"],
  ["CONTIENE", "Contiene"],
] as const;

/** Campos conocidos del expediente para evaluar requisitos (A6). */
export const CAMPOS_REQUISITO = [
  "academico.nivel",
  "academico.titulo",
  "academico.institucion",
  "academico.anio",
  "experiencia.empresa",
  "experiencia.cargo",
  "experiencia.anios",
  "experiencia.funciones",
  "cv.url",
  "disponibilidad.fecha",
  "disponibilidad.modalidad",
  "disponibilidad.movilidad",
  "idiomas",
  "certificaciones",
  "referencias",
  "estado_civil",
  "nacionalidad",
] as const;

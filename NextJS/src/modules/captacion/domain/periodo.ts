/** Períodos de captación, cargos y requisitos (A2/A3). Espejo de la API del backend. */

export type EstadoPeriodo = "BORRADOR" | "ABIERTO" | "CERRADO";
export type CategoriaRequisito = "LEGAL" | "INSTITUCIONAL" | "DESEABLE" | "INFORMATIVO";
export type EtapaDocumento = "POSTULACION" | "VERIFICACION" | "ONBOARDING";
export type EstadoBloqueVentana1 = "OCULTO" | "OPCIONAL" | "OBLIGATORIO";
export type BloqueVentana1 =
  | "academico"
  | "experiencia"
  | "cv"
  | "disponibilidad"
  | "idiomas"
  | "certificaciones"
  | "referencias";

export const BLOQUES_VENTANA1: ReadonlyArray<{ id: BloqueVentana1; texto: string; ayuda: string }> =
  [
    { id: "academico", texto: "Formación académica", ayuda: "Nivel, título, institución y año." },
    {
      id: "experiencia",
      texto: "Experiencia laboral",
      ayuda: "Empresa, cargo, fechas y funciones.",
    },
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
  /** Nombres resueltos del catálogo para mostrar el cargo y la oficina sin abrir el formulario. */
  nombres?: Record<string, string>;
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

export const ESTADO_EXCEPCION: Record<
  EstadoExcepcion,
  { texto: string; tono: "neutral" | "info" | "success" | "danger" }
> = {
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

export const ESTADO_VERIFICACION: Record<
  EstadoVerificacion,
  { texto: string; tono: "neutral" | "success" | "danger" | "warning" }
> = {
  PENDIENTE: { texto: "Pendiente", tono: "neutral" },
  VERIFICADO: { texto: "Verificado", tono: "success" },
  RECHAZADO: { texto: "Rechazado", tono: "danger" },
  NO_APLICA: { texto: "No aplica", tono: "warning" },
};

export const ESTADO_TAREA: Record<
  EstadoTarea,
  { texto: string; tono: "neutral" | "info" | "success" }
> = {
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

export const ESTADO_PERIODO: Record<
  EstadoPeriodo,
  { texto: string; tono: "neutral" | "success" | "warning" }
> = {
  BORRADOR: { texto: "Borrador", tono: "neutral" },
  ABIERTO: { texto: "Abierto", tono: "success" },
  CERRADO: { texto: "Cerrado", tono: "warning" },
};

export const CATEGORIA_REQUISITO: Record<
  CategoriaRequisito,
  { texto: string; tono: "danger" | "warning" | "info" | "neutral" }
> = {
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

export const PRIORIDAD_POSTULACION: Record<
  PrioridadPostulacion,
  { texto: string; tono: "success" | "info" | "warning" }
> = {
  PRINCIPAL: { texto: "Principal", tono: "success" },
  ALTERNATIVA: { texto: "Alternativa", tono: "info" },
  REASIGNADA: { texto: "Reasignada", tono: "warning" },
};

export const ELEGIBILIDAD_POSTULACION: Record<
  Elegibilidad,
  { texto: string; tono: "neutral" | "success" | "danger" | "warning" }
> = {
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

export interface CampoRequisito {
  valor: string;
  etiqueta: string;
  grupo: string;
  ayuda: string;
  ejemplo: string;
}

/** Campos del expediente que se pueden evaluar, con nombres y ayudas para el usuario. */
export const CAMPOS_REQUISITO: readonly CampoRequisito[] = [
  {
    valor: "academico.nivel",
    etiqueta: "Nivel académico",
    grupo: "Formación académica",
    ayuda: "Nivel de estudios alcanzado por el postulante (técnico, universitario, postgrado...).",
    ejemplo: "Universitario",
  },
  {
    valor: "academico.titulo",
    etiqueta: "Título obtenido",
    grupo: "Formación académica",
    ayuda: "Nombre del título o carrera declarada.",
    ejemplo: "Ingeniero en Telecomunicaciones",
  },
  {
    valor: "academico.institucion",
    etiqueta: "Institución educativa",
    grupo: "Formación académica",
    ayuda: "Universidad, instituto o centro donde estudió.",
    ejemplo: "Universidad Central de Venezuela",
  },
  {
    valor: "academico.anio",
    etiqueta: "Año de graduación",
    grupo: "Formación académica",
    ayuda: "Año en que obtuvo el título.",
    ejemplo: "2020",
  },
  {
    valor: "experiencia.empresa",
    etiqueta: "Empresa u organismo",
    grupo: "Experiencia laboral",
    ayuda: "Dónde ha trabajado el postulante.",
    ejemplo: "CONATEL",
  },
  {
    valor: "experiencia.cargo",
    etiqueta: "Cargo desempeñado",
    grupo: "Experiencia laboral",
    ayuda: "Puesto ocupado en su experiencia.",
    ejemplo: "Analista",
  },
  {
    valor: "experiencia.anios",
    etiqueta: "Años de experiencia",
    grupo: "Experiencia laboral",
    ayuda: "Tiempo total de experiencia; el sistema lo calcula con las fechas declaradas.",
    ejemplo: "3",
  },
  {
    valor: "experiencia.funciones",
    etiqueta: "Funciones realizadas",
    grupo: "Experiencia laboral",
    ayuda: "Descripción de las tareas que desempeñó.",
    ejemplo: "Atención al usuario",
  },
  {
    valor: "cv.url",
    etiqueta: "Currículum adjunto",
    grupo: "Currículum",
    ayuda: "Archivo o enlace del currículum cargado por el postulante.",
    ejemplo: "https://...",
  },
  {
    valor: "disponibilidad.fecha",
    etiqueta: "Fecha de disponibilidad",
    grupo: "Disponibilidad",
    ayuda: "Fecha en que el postulante puede incorporarse.",
    ejemplo: "2027-01-15",
  },
  {
    valor: "disponibilidad.modalidad",
    etiqueta: "Modalidad de trabajo",
    grupo: "Disponibilidad",
    ayuda: "Presencial, híbrida o a distancia.",
    ejemplo: "Presencial",
  },
  {
    valor: "disponibilidad.movilidad",
    etiqueta: "Disponibilidad para viajar",
    grupo: "Disponibilidad",
    ayuda: "Si puede desplazarse o cambiar de residencia.",
    ejemplo: "Nacional",
  },
  {
    valor: "idiomas",
    etiqueta: "Idiomas",
    grupo: "Idiomas y certificaciones",
    ayuda: "Idiomas declarados por el postulante (nombre y nivel).",
    ejemplo: "Inglés B2",
  },
  {
    valor: "certificaciones",
    etiqueta: "Certificaciones o cursos",
    grupo: "Idiomas y certificaciones",
    ayuda: "Cursos y certificaciones declaradas.",
    ejemplo: "ITIL Foundation",
  },
  {
    valor: "referencias",
    etiqueta: "Referencias personales o laborales",
    grupo: "Idiomas y certificaciones",
    ayuda: "Contactos de referencia del postulante.",
    ejemplo: "María Pérez",
  },
  {
    valor: "estado_civil",
    etiqueta: "Estado civil",
    grupo: "Datos personales",
    ayuda: "Estado civil declarado.",
    ejemplo: "Soltero",
  },
  {
    valor: "nacionalidad",
    etiqueta: "Nacionalidad",
    grupo: "Datos personales",
    ayuda: "Nacionalidad declarada (Venezolana o Extranjera).",
    ejemplo: "Venezolana",
  },
];

/** Etiqueta legible de un campo de requisito; conserva los campos personalizados. */
export function etiquetaCampoRequisito(valor: string): string {
  return CAMPOS_REQUISITO.find((c) => c.valor === valor)?.etiqueta ?? "Campo personalizado";
}

/** Texto legible de un operador de requisito. */
export function textoOperadorRequisito(valor: string): string {
  return OPERADORES.find(([v]) => v === valor)?.[1] ?? valor;
}

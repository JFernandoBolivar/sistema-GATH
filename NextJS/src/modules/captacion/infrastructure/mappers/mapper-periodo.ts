import type {
  BloqueVentana1,
  DetallePeriodo,
  DocumentoRequerido,
  EstadoBloqueVentana1,
  EvaluacionCargoDTO,
  ExcepcionDocumental,
  MetricasPeriodo,
  PaginaPeriodos,
  Periodo,
  PostulacionCargo,
  Puesto,
  Requisito,
  TareaIncorporacionDTO,
  VerificacionDocumentoDTO,
} from "../../domain/periodo";

type Crudo = Record<string, unknown>;
const objeto = (v: unknown): Crudo =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Crudo) : {};
const texto = (v: unknown): string => (typeof v === "string" ? v : "");
const numero = (v: unknown): number => (typeof v === "number" ? v : Number(v) || 0);
const nuloNumero = (v: unknown): number | null =>
  typeof v === "number" ? v : v === null || v === undefined || v === "" ? null : Number(v) || null;
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const BLOQUES: BloqueVentana1[] = [
  "academico",
  "experiencia",
  "cv",
  "disponibilidad",
  "idiomas",
  "certificaciones",
  "referencias",
];

function bloquesDesdeApi(v: unknown): Record<BloqueVentana1, EstadoBloqueVentana1> {
  const d = objeto(v);
  return Object.fromEntries(
    BLOQUES.map((b) => {
      const estado = texto(d[b]);
      return [b, estado === "OBLIGATORIO" || estado === "OPCIONAL" ? estado : "OCULTO"];
    }),
  ) as Record<BloqueVentana1, EstadoBloqueVentana1>;
}

export function periodoDesdeApi(v: unknown): Periodo {
  const d = objeto(v);
  return {
    id: texto(d.id),
    nombre: texto(d.nombre),
    descripcion: texto(d.descripcion),
    fechaApertura: texto(d.fecha_apertura),
    fechaCierre: texto(d.fecha_cierre),
    estado: (texto(d.estado) || "BORRADOR") as Periodo["estado"],
    permiteAlternativas: d.permite_alternativas === true,
    permitePostulanteElegir: d.permite_postulante_elegir === true,
    exigirCargoPrincipal: d.exigir_cargo_principal !== false,
    maxAlternativas: numero(d.max_alternativas),
    bloquesVentana1: bloquesDesdeApi(d.bloques_ventana1),
    puestos: numero(d.puestos),
    creadoPor: texto(d.creado_por),
    abiertoPor: texto(d.abierto_por),
    cerradoPor: texto(d.cerrado_por),
    fechaCierreReal: d.fecha_cierre_real ? texto(d.fecha_cierre_real) : null,
  };
}

export function requisitoDesdeApi(v: unknown): Requisito {
  const d = objeto(v);
  return {
    id: texto(d.id),
    puestoId: texto(d.puesto_id),
    categoria: (texto(d.categoria) || "DESEABLE") as Requisito["categoria"],
    campo: texto(d.campo),
    operador: texto(d.operador),
    valor: texto(d.valor),
    descripcion: texto(d.descripcion),
    justificacion: texto(d.justificacion),
    orden: numero(d.orden),
    activo: d.activo !== false,
  };
}

export function puestoDesdeApi(v: unknown): Puesto {
  const d = objeto(v);
  const nombres: Record<string, string> = {};
  for (const [k, val] of Object.entries(objeto(d.nombres)))
    if (typeof val === "string") nombres[k] = val;
  return {
    id: texto(d.id),
    periodoId: texto(d.periodo_id),
    titulo: texto(d.titulo),
    codigo: texto(d.codigo),
    cargoId: nuloNumero(d.cargo_id),
    cargoEspecificoId: nuloNumero(d.cargo_especifico_id),
    tipoNominaId: nuloNumero(d.tipo_nomina_id),
    direccionGeneralId: nuloNumero(d.direccion_general_id),
    direccionLineaId: nuloNumero(d.direccion_linea_id),
    coordinacionId: nuloNumero(d.coordinacion_id),
    dependenciaId: nuloNumero(d.dependencia_id),
    plazas: numero(d.plazas),
    ubicacion: texto(d.ubicacion),
    modalidad: texto(d.modalidad),
    activo: d.activo !== false,
    requisitos: numero(d.requisitos),
    requisitosDetalle: lista(d.requisitos).length
      ? lista(d.requisitos).map(requisitoDesdeApi)
      : undefined,
    nombres,
  };
}

export function documentoDesdeApi(v: unknown): DocumentoRequerido {
  const d = objeto(v);
  return {
    id: texto(d.id),
    periodoId: texto(d.periodo_id),
    puestoId: d.puesto_id ? texto(d.puesto_id) : null,
    tipo: texto(d.tipo),
    nombre: texto(d.nombre),
    obligatorio: d.obligatorio === true,
    etapa: (texto(d.etapa) || "POSTULACION") as DocumentoRequerido["etapa"],
    formatos: texto(d.formatos),
    tamanoMax: numero(d.tamano_max),
    activo: d.activo !== false,
    requiereJuridica: d.requiere_juridica === true,
  };
}

export function detallePeriodoDesdeApi(v: unknown): DetallePeriodo {
  const d = objeto(v);
  return {
    ...periodoDesdeApi(d),
    puestosDetalle: lista(d.puestos_detalle).map(puestoDesdeApi),
    documentos: lista(d.documentos).map(documentoDesdeApi),
  };
}

export function paginaPeriodosDesdeApi(v: unknown): PaginaPeriodos {
  const d = objeto(v);
  return {
    results: lista(d.results).map(periodoDesdeApi),
    total: numero(d.total),
    limit: numero(d.limit),
    offset: numero(d.offset),
  };
}

export function postulacionCargoDesdeApi(v: unknown): PostulacionCargo {
  const d = objeto(v);
  return {
    id: texto(d.id),
    expedienteId: texto(d.expediente_id),
    puestoId: texto(d.puesto_id),
    prioridad: (texto(d.prioridad) || "ALTERNATIVA") as PostulacionCargo["prioridad"],
    estado: (texto(d.estado) || "ACTIVA") as PostulacionCargo["estado"],
    elegibilidad: (texto(d.elegibilidad) || "PENDIENTE") as PostulacionCargo["elegibilidad"],
    resultadoSugerido: (texto(d.resultado_sugerido) ||
      "NO_EVALUABLE") as PostulacionCargo["resultadoSugerido"],
    observaciones: texto(d.observaciones),
    motivo: texto(d.motivo),
    puestoTitulo: texto(d.puesto_titulo),
    puestoCodigo: texto(d.puesto_codigo),
    periodoId: texto(d.periodo_id),
    periodoNombre: texto(d.periodo_nombre),
    evaluadoPor: texto(d.evaluado_por),
    evaluadoEn: d.evaluado_en ? texto(d.evaluado_en) : null,
  };
}

export function evaluacionCargoDesdeApi(v: unknown): EvaluacionCargoDTO {
  const d = objeto(v);
  const resumen = objeto(d.resumen);
  return {
    postulacionId: texto(d.postulacion_id),
    puestoId: texto(d.puesto_id),
    puestoTitulo: texto(d.puesto_titulo),
    elegibilidadManual: (texto(d.elegibilidad_manual) ||
      "PENDIENTE") as EvaluacionCargoDTO["elegibilidadManual"],
    resultadoSugerido: (texto(d.resultado_sugerido) ||
      "NO_EVALUABLE") as EvaluacionCargoDTO["resultadoSugerido"],
    resumen: {
      cumple: numero(resumen.cumple),
      no_cumple: numero(resumen.no_cumple),
      no_evaluable: numero(resumen.no_evaluable),
    },
    requisitos: lista(d.requisitos).map((r) => {
      const o = objeto(r);
      return {
        id: texto(o.id),
        categoria: (texto(o.categoria) ||
          "DESEABLE") as EvaluacionCargoDTO["requisitos"][number]["categoria"],
        descripcion: texto(o.descripcion),
        campo: texto(o.campo),
        operador: texto(o.operador),
        valorEsperado: texto(o.valor_esperado),
        resultado: (texto(o.resultado) ||
          "NO_EVALUABLE") as EvaluacionCargoDTO["requisitos"][number]["resultado"],
        valorEncontrado: texto(o.valor_encontrado),
        detalle: texto(o.detalle),
      };
    }),
  };
}

export function verificacionDocumentoDesdeApi(v: unknown): VerificacionDocumentoDTO {
  const d = objeto(v);
  const digital = objeto(d.documento_digital);
  return {
    id: texto(d.id),
    expedienteId: texto(d.expediente_id),
    documentoRequeridoId: texto(d.documento_requerido_id),
    estado: (texto(d.estado) || "PENDIENTE") as VerificacionDocumentoDTO["estado"],
    observaciones: texto(d.observaciones),
    verificadoPor: texto(d.verificado_por),
    verificadoEn: d.verificado_en ? texto(d.verificado_en) : null,
    documentoNombre: texto(d.documento_nombre),
    documentoTipo: texto(d.documento_tipo),
    documentoEtapa: (texto(d.documento_etapa) ||
      "POSTULACION") as VerificacionDocumentoDTO["documentoEtapa"],
    documentoObligatorio: d.documento_obligatorio === true,
    documentoRequiereJuridica: d.documento_requiere_juridica === true,
    documentoDigital:
      texto(digital.codigo) || texto(digital.nombre)
        ? {
            codigo: texto(digital.codigo),
            nombre: texto(digital.nombre),
            estado: texto(digital.estado),
            documentoId: nuloNumero(digital.documento_id),
            firmado: Boolean(digital.firma),
          }
        : null,
  };
}

export function tareaIncorporacionDesdeApi(v: unknown): TareaIncorporacionDTO {
  const d = objeto(v);
  return {
    id: texto(d.id),
    expedienteId: texto(d.expediente_id),
    titulo: texto(d.titulo),
    descripcion: texto(d.descripcion),
    responsable: texto(d.responsable),
    estado: (texto(d.estado) || "PENDIENTE") as TareaIncorporacionDTO["estado"],
    evidencia: texto(d.evidencia),
    orden: numero(d.orden),
    fechaLimite: d.fecha_limite ? texto(d.fecha_limite) : null,
    completadaPor: texto(d.completada_por),
    completadaEn: d.completada_en ? texto(d.completada_en) : null,
    empleadoCedula: texto(d.empleado_cedula),
  };
}

export function metricasPeriodoDesdeApi(v: unknown): MetricasPeriodo {
  const d = objeto(v);
  const mapa = (x: unknown): Record<string, number> => {
    const o = objeto(x);
    return Object.fromEntries(Object.entries(o).map(([k, n]) => [k, numero(n)]));
  };
  return {
    expedientes: numero(d.expedientes),
    porEstado: mapa(d.por_estado),
    postulaciones: numero(d.postulaciones),
    principales: numero(d.principales),
    alternativas: numero(d.alternativas),
    reasignadas: numero(d.reasignadas),
    elegibilidad: mapa(d.elegibilidad),
    resultadoSugerido: mapa(d.resultado_sugerido),
    puestos: numero(d.puestos),
    plazas: numero(d.plazas),
  };
}

export function excepcionDocumentalDesdeApi(v: unknown): ExcepcionDocumental {
  const d = objeto(v);
  return {
    id: texto(d.id),
    expedienteId: texto(d.expediente_id),
    motivo: texto(d.motivo),
    autoridad: texto(d.autoridad),
    referencia: texto(d.referencia),
    documentos: lista(d.documentos).map((x) => texto(x)),
    estado: (texto(d.estado) || "SOLICITADA") as ExcepcionDocumental["estado"],
    solicitadaPor: texto(d.solicitada_por),
    solicitadaEn: d.solicitada_en ? texto(d.solicitada_en) : null,
    autorizadaPor: texto(d.autorizada_por),
    autorizadaEn: d.autorizada_en ? texto(d.autorizada_en) : null,
    aprobacionJuridica: d.aprobacion_juridica === true,
    referenciaJuridica: texto(d.referencia_juridica),
    revocadaPor: texto(d.revocada_por),
    revocadaEn: d.revocada_en ? texto(d.revocada_en) : null,
    motivoRevocacion: texto(d.motivo_revocacion),
  };
}

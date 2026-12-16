import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type {
  DatosDocumento,
  DatosExcepcion,
  DatosPeriodo,
  DatosPostulacionCargo,
  DatosPuesto,
  DatosRequisito,
  DatosTarea,
  DetallePeriodo,
  DocumentoRequerido,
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
import {
  detallePeriodoDesdeApi,
  documentoDesdeApi,
  evaluacionCargoDesdeApi,
  excepcionDocumentalDesdeApi,
  metricasPeriodoDesdeApi,
  paginaPeriodosDesdeApi,
  periodoDesdeApi,
  postulacionCargoDesdeApi,
  puestoDesdeApi,
  requisitoDesdeApi,
  tareaIncorporacionDesdeApi,
  verificacionDocumentoDesdeApi,
} from "../mappers/mapper-periodo";

const BASE = "/api/v1/postulacion";
type Crudo = Record<string, unknown>;

/** Nombre del archivo que indica el backend en `Content-Disposition`. */
function nombreDeDescarga(disposicion: string | null): string | null {
  const coincidencia = /filename\*?=(?:UTF-8'')?("?)([^";]+)\1/i.exec(disposicion ?? "");
  if (!coincidencia) return null;
  try {
    return decodeURIComponent(coincidencia[2].trim());
  } catch {
    return coincidencia[2].trim();
  }
}

export const periodosApi = {
  listar: async (filtros: { estado?: string; texto?: string; limit?: number; offset?: number }): Promise<PaginaPeriodos> => {
    const sobre = await apiClient.get<ApiResponse<Crudo>>(`${BASE}/periodos/`, { params: filtros });
    return paginaPeriodosDesdeApi(sobre.data);
  },

  detalle: async (id: string): Promise<DetallePeriodo> => {
    const sobre = await apiClient.get<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/`);
    return detallePeriodoDesdeApi(sobre.data);
  },

  exportar: async (id: string): Promise<{ base64: string; nombre: string }> => {
    const { blob, headers } = await apiClient.getBlobConRespuesta(`${BASE}/periodos/${id}/exportar/`);
    const nombre = nombreDeDescarga(headers.get("content-disposition")) ?? `periodo-${id.slice(0, 8)}.xlsx`;
    return { base64: Buffer.from(await blob.arrayBuffer()).toString("base64"), nombre };
  },

  crear: async (datos: DatosPeriodo): Promise<Periodo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/`, {
      nombre: datos.nombre, descripcion: datos.descripcion, fecha_apertura: datos.fechaApertura,
      fecha_cierre: datos.fechaCierre, permite_alternativas: datos.permiteAlternativas,
      permite_postulante_elegir: datos.permitePostulanteElegir,
      exigir_cargo_principal: datos.exigirCargoPrincipal,
      bloques_ventana1: datos.bloquesVentana1,
      max_alternativas: datos.permiteAlternativas ? datos.maxAlternativas : 0,
    });
    return periodoDesdeApi(sobre.data);
  },

  editar: async (id: string, datos: Partial<DatosPeriodo>): Promise<Periodo> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/`, {
      ...(datos.nombre !== undefined ? { nombre: datos.nombre } : {}),
      ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion } : {}),
      ...(datos.fechaApertura ? { fecha_apertura: datos.fechaApertura } : {}),
      ...(datos.fechaCierre ? { fecha_cierre: datos.fechaCierre } : {}),
      ...(datos.permiteAlternativas !== undefined ? { permite_alternativas: datos.permiteAlternativas } : {}),
      ...(datos.permitePostulanteElegir !== undefined ? { permite_postulante_elegir: datos.permitePostulanteElegir } : {}),
      ...(datos.exigirCargoPrincipal !== undefined ? { exigir_cargo_principal: datos.exigirCargoPrincipal } : {}),
      ...(datos.bloquesVentana1 !== undefined ? { bloques_ventana1: datos.bloquesVentana1 } : {}),
      ...(datos.maxAlternativas !== undefined ? { max_alternativas: datos.maxAlternativas } : {}),
    });
    return periodoDesdeApi(sobre.data);
  },

  abrir: async (id: string): Promise<Periodo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/abrir/`, {});
    return periodoDesdeApi(sobre.data);
  },

  cerrar: async (id: string): Promise<Periodo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/cerrar/`, {});
    return periodoDesdeApi(sobre.data);
  },

  copiar: async (id: string, datos: { nombre: string; fechaApertura: string; fechaCierre: string }): Promise<Periodo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/copiar/`, {
      nombre: datos.nombre, fecha_apertura: datos.fechaApertura, fecha_cierre: datos.fechaCierre,
    });
    return periodoDesdeApi(sobre.data);
  },

  crearPuesto: async (periodoId: string, datos: DatosPuesto): Promise<Puesto> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/${periodoId}/puestos/`, {
      titulo: datos.titulo, codigo: datos.codigo, plazas: datos.plazas, ubicacion: datos.ubicacion,
      modalidad: datos.modalidad, cargo_id: datos.cargoId,
      cargo_especifico_id: datos.cargoEspecificoId, tipo_nomina_id: datos.tipoNominaId,
      direccion_general_id: datos.direccionGeneralId, direccion_linea_id: datos.direccionLineaId,
      coordinacion_id: datos.coordinacionId, dependencia_id: datos.dependenciaId, activo: datos.activo,
    });
    return puestoDesdeApi(sobre.data);
  },

  editarPuesto: async (id: string, datos: Partial<DatosPuesto>): Promise<Puesto> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/puestos/${id}/`, {
      ...(datos.titulo !== undefined ? { titulo: datos.titulo } : {}),
      ...(datos.codigo !== undefined ? { codigo: datos.codigo } : {}),
      ...(datos.plazas !== undefined ? { plazas: datos.plazas } : {}),
      ...(datos.ubicacion !== undefined ? { ubicacion: datos.ubicacion } : {}),
      ...(datos.modalidad !== undefined ? { modalidad: datos.modalidad } : {}),
      ...(datos.cargoId !== undefined ? { cargo_id: datos.cargoId } : {}),
      ...(datos.cargoEspecificoId !== undefined ? { cargo_especifico_id: datos.cargoEspecificoId } : {}),
      ...(datos.tipoNominaId !== undefined ? { tipo_nomina_id: datos.tipoNominaId } : {}),
      ...(datos.direccionGeneralId !== undefined ? { direccion_general_id: datos.direccionGeneralId } : {}),
      ...(datos.direccionLineaId !== undefined ? { direccion_linea_id: datos.direccionLineaId } : {}),
      ...(datos.coordinacionId !== undefined ? { coordinacion_id: datos.coordinacionId } : {}),
      ...(datos.dependenciaId !== undefined ? { dependencia_id: datos.dependenciaId } : {}),
      ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
    });
    return puestoDesdeApi(sobre.data);
  },

  eliminarPuesto: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/puestos/${id}/`);
  },

  crearRequisito: async (puestoId: string, datos: DatosRequisito): Promise<Requisito> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/puestos/${puestoId}/requisitos/`, {
      categoria: datos.categoria, campo: datos.campo, operador: datos.operador, valor: datos.valor,
      descripcion: datos.descripcion, justificacion: datos.justificacion, orden: datos.orden, activo: datos.activo,
    });
    return requisitoDesdeApi(sobre.data);
  },

  editarRequisito: async (id: string, datos: Partial<DatosRequisito>): Promise<Requisito> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/requisitos/${id}/`, {
      ...(datos.categoria !== undefined ? { categoria: datos.categoria } : {}),
      ...(datos.campo !== undefined ? { campo: datos.campo } : {}),
      ...(datos.operador !== undefined ? { operador: datos.operador } : {}),
      ...(datos.valor !== undefined ? { valor: datos.valor } : {}),
      ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion } : {}),
      ...(datos.justificacion !== undefined ? { justificacion: datos.justificacion } : {}),
      ...(datos.orden !== undefined ? { orden: datos.orden } : {}),
      ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
    });
    return requisitoDesdeApi(sobre.data);
  },

  eliminarRequisito: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/requisitos/${id}/`);
  },

  crearDocumento: async (periodoId: string, datos: DatosDocumento): Promise<DocumentoRequerido> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/periodos/${periodoId}/documentos/`, {
      tipo: datos.tipo, nombre: datos.nombre, puesto_id: datos.puestoId, obligatorio: datos.obligatorio,
      etapa: datos.etapa, formatos: datos.formatos, tamano_max: datos.tamanoMax, activo: datos.activo,
      requiere_juridica: datos.requiereJuridica,
    });
    return documentoDesdeApi(sobre.data);
  },

  editarDocumento: async (id: string, datos: Partial<DatosDocumento>): Promise<DocumentoRequerido> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/documentos/${id}/`, {
      ...(datos.tipo !== undefined ? { tipo: datos.tipo } : {}),
      ...(datos.nombre !== undefined ? { nombre: datos.nombre } : {}),
      ...(datos.puestoId !== undefined ? { puesto_id: datos.puestoId } : {}),
      ...(datos.obligatorio !== undefined ? { obligatorio: datos.obligatorio } : {}),
      ...(datos.etapa !== undefined ? { etapa: datos.etapa } : {}),
      ...(datos.formatos !== undefined ? { formatos: datos.formatos } : {}),
      ...(datos.tamanoMax !== undefined ? { tamano_max: datos.tamanoMax } : {}),
      ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
      ...(datos.requiereJuridica !== undefined ? { requiere_juridica: datos.requiereJuridica } : {}),
    });
    return documentoDesdeApi(sobre.data);
  },

  eliminarDocumento: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/documentos/${id}/`);
  },

  postulaciones: async (expedienteId: string): Promise<PostulacionCargo[]> => {
    const sobre = await apiClient.get<ApiResponse<Crudo[]>>(`${BASE}/expedientes/${expedienteId}/postulaciones/`);
    return (sobre.data ?? []).map(postulacionCargoDesdeApi);
  },

  agregarPostulacion: async (expedienteId: string, datos: DatosPostulacionCargo): Promise<PostulacionCargo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/expedientes/${expedienteId}/postulaciones/`, {
      puesto_id: datos.puestoId, prioridad: datos.prioridad,
    });
    return postulacionCargoDesdeApi(sobre.data);
  },

  editarPostulacion: async (id: string, datos: { elegibilidad?: string; observaciones?: string }): Promise<PostulacionCargo> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/postulaciones/${id}/`, datos);
    return postulacionCargoDesdeApi(sobre.data);
  },

  reasignarPostulacion: async (id: string, datos: { puestoId: string; motivo: string }): Promise<PostulacionCargo> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/postulaciones/${id}/reasignar/`, {
      puesto_id: datos.puestoId, motivo: datos.motivo,
    });
    return postulacionCargoDesdeApi(sobre.data);
  },

  asignarPeriodo: async (expedienteId: string, periodoId: string): Promise<void> => {
    await apiClient.post<ApiResponse<Crudo>>(`${BASE}/expedientes/${expedienteId}/periodo/`, {
      periodo_id: periodoId,
    });
  },

  evaluacionPostulacion: async (id: string): Promise<EvaluacionCargoDTO> => {
    const sobre = await apiClient.get<ApiResponse<Crudo>>(`${BASE}/postulaciones/${id}/evaluacion/`);
    return evaluacionCargoDesdeApi(sobre.data);
  },

  metricasPeriodo: async (id: string): Promise<MetricasPeriodo> => {
    const sobre = await apiClient.get<ApiResponse<Crudo>>(`${BASE}/periodos/${id}/metricas/`);
    return metricasPeriodoDesdeApi(sobre.data);
  },

  verificacion: async (expedienteId: string): Promise<VerificacionDocumentoDTO[]> => {
    const sobre = await apiClient.get<ApiResponse<Crudo[]>>(`${BASE}/expedientes/${expedienteId}/verificacion/`);
    return (sobre.data ?? []).map(verificacionDocumentoDesdeApi);
  },

  marcarVerificacion: async (
    expedienteId: string, documentoRequeridoId: string, estado: string, observaciones: string,
  ): Promise<VerificacionDocumentoDTO> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/expedientes/${expedienteId}/verificacion/`, {
      documento_requerido_id: documentoRequeridoId, estado, observaciones,
    });
    return verificacionDocumentoDesdeApi(sobre.data);
  },

  tareas: async (expedienteId: string): Promise<TareaIncorporacionDTO[]> => {
    const sobre = await apiClient.get<ApiResponse<Crudo[]>>(`${BASE}/expedientes/${expedienteId}/onboarding/`);
    return (sobre.data ?? []).map(tareaIncorporacionDesdeApi);
  },

  crearTarea: async (expedienteId: string, datos: DatosTarea): Promise<TareaIncorporacionDTO> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/expedientes/${expedienteId}/onboarding/`, {
      titulo: datos.titulo, descripcion: datos.descripcion, responsable: datos.responsable,
      orden: datos.orden, fecha_limite: datos.fechaLimite,
    });
    return tareaIncorporacionDesdeApi(sobre.data);
  },

  checklistEstandar: async (expedienteId: string): Promise<TareaIncorporacionDTO[]> => {
    const sobre = await apiClient.post<ApiResponse<Crudo[]>>(`${BASE}/expedientes/${expedienteId}/onboarding/estandar/`, {});
    return (sobre.data ?? []).map(tareaIncorporacionDesdeApi);
  },

  actualizarTarea: async (
    id: string, datos: { estado?: string; evidencia?: string; responsable?: string },
  ): Promise<TareaIncorporacionDTO> => {
    const sobre = await apiClient.patch<ApiResponse<Crudo>>(`${BASE}/tareas/${id}/`, datos);
    return tareaIncorporacionDesdeApi(sobre.data);
  },

  eliminarTarea: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/tareas/${id}/`);
  },

  tareasEmpleado: async (cedula: string): Promise<TareaIncorporacionDTO[]> => {
    const sobre = await apiClient.get<ApiResponse<Crudo[]>>(`${BASE}/onboarding-empleado/${encodeURIComponent(cedula)}/`);
    return (sobre.data ?? []).map(tareaIncorporacionDesdeApi);
  },

  excepciones: async (expedienteId: string): Promise<ExcepcionDocumental[]> => {
    const sobre = await apiClient.get<ApiResponse<Crudo[]>>(`${BASE}/expedientes/${expedienteId}/excepciones/`);
    return (sobre.data ?? []).map(excepcionDocumentalDesdeApi);
  },

  solicitarExcepcion: async (expedienteId: string, datos: DatosExcepcion): Promise<ExcepcionDocumental> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/expedientes/${expedienteId}/excepciones/`, {
      motivo: datos.motivo, autoridad: datos.autoridad, referencia: datos.referencia, documentos: datos.documentos,
    });
    return excepcionDocumentalDesdeApi(sobre.data);
  },

  autorizarExcepcion: async (
    id: string, datos: { aprobacionJuridica: boolean; referenciaJuridica: string },
  ): Promise<ExcepcionDocumental> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/excepciones/${id}/autorizar/`, {
      aprobacion_juridica: datos.aprobacionJuridica, referencia_juridica: datos.referenciaJuridica,
    });
    return excepcionDocumentalDesdeApi(sobre.data);
  },

  revocarExcepcion: async (id: string, motivo: string): Promise<ExcepcionDocumental> => {
    const sobre = await apiClient.post<ApiResponse<Crudo>>(`${BASE}/excepciones/${id}/revocar/`, { motivo });
    return excepcionDocumentalDesdeApi(sobre.data);
  },
};

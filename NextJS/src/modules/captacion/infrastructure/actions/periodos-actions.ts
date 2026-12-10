"use server";

import { unstable_rethrow } from "next/navigation";
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { ApiHttpError, errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import type { ResultadoAccion } from "../../domain/expediente";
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
import { periodosApi } from "../http/periodos-api";

async function ejecutar<T>(accion: string, porDefecto: string, fn: () => Promise<T>): Promise<ResultadoAccion<T>> {
  const traceId = generateTraceId();
  const inicio = Date.now();
  try {
    const data = await fn();
    await logAudit({ traceId, action: accion, status: "SUCCESS", durationMs: Date.now() - inicio });
    return { ok: true, data };
  } catch (error) {
    unstable_rethrow(error);
    await logAudit({ traceId, action: accion, status: "FAILED", durationMs: Date.now() - inicio });
    handleSessionExpired(error);
    const e = errorDeAccion(error, porDefecto);
    return { ok: false, error: e.error, errores: e.errores, codigo: error instanceof ApiHttpError ? error.codigo : undefined };
  }
}

export async function listarPeriodosAction(filtros: { estado?: string; texto?: string; limit?: number; offset?: number }): Promise<ResultadoAccion<PaginaPeriodos>> {
  return ejecutar("listarPeriodosCaptacionAction", "No fue posible cargar los períodos.", () => periodosApi.listar(filtros));
}

export async function detallePeriodoAction(id: string): Promise<ResultadoAccion<DetallePeriodo>> {
  return ejecutar("detallePeriodoCaptacionAction", "No fue posible cargar el período.", () => periodosApi.detalle(id));
}

export async function exportarPeriodoAction(id: string): Promise<ResultadoAccion<{ base64: string; nombre: string }>> {
  return ejecutar("exportarPeriodoCaptacionAction", "No fue posible exportar el reporte del período.", () => periodosApi.exportar(id));
}

export async function crearPeriodoAction(datos: DatosPeriodo): Promise<ResultadoAccion<Periodo>> {
  return ejecutar("crearPeriodoCaptacionAction", "No fue posible crear el período.", () => periodosApi.crear(datos));
}

export async function editarPeriodoAction(id: string, datos: Partial<DatosPeriodo>): Promise<ResultadoAccion<Periodo>> {
  return ejecutar("editarPeriodoCaptacionAction", "No fue posible actualizar el período.", () => periodosApi.editar(id, datos));
}

export async function abrirPeriodoAction(id: string): Promise<ResultadoAccion<Periodo>> {
  return ejecutar("abrirPeriodoCaptacionAction", "No fue posible abrir el período.", () => periodosApi.abrir(id));
}

export async function cerrarPeriodoAction(id: string): Promise<ResultadoAccion<Periodo>> {
  return ejecutar("cerrarPeriodoCaptacionAction", "No fue posible cerrar el período.", () => periodosApi.cerrar(id));
}

export async function copiarPeriodoAction(id: string, datos: { nombre: string; fechaApertura: string; fechaCierre: string }): Promise<ResultadoAccion<Periodo>> {
  return ejecutar("copiarPeriodoCaptacionAction", "No fue posible copiar el período.", () => periodosApi.copiar(id, datos));
}

export async function crearPuestoAction(periodoId: string, datos: DatosPuesto): Promise<ResultadoAccion<Puesto>> {
  return ejecutar("crearPuestoCaptacionAction", "No fue posible agregar el cargo.", () => periodosApi.crearPuesto(periodoId, datos));
}

export async function editarPuestoAction(id: string, datos: Partial<DatosPuesto>): Promise<ResultadoAccion<Puesto>> {
  return ejecutar("editarPuestoCaptacionAction", "No fue posible actualizar el cargo.", () => periodosApi.editarPuesto(id, datos));
}

export async function eliminarPuestoAction(id: string): Promise<ResultadoAccion<void>> {
  return ejecutar("eliminarPuestoCaptacionAction", "No fue posible eliminar el cargo.", () => periodosApi.eliminarPuesto(id));
}

export async function crearRequisitoAction(puestoId: string, datos: DatosRequisito): Promise<ResultadoAccion<Requisito>> {
  return ejecutar("crearRequisitoCaptacionAction", "No fue posible agregar el requisito.", () => periodosApi.crearRequisito(puestoId, datos));
}

export async function editarRequisitoAction(id: string, datos: Partial<DatosRequisito>): Promise<ResultadoAccion<Requisito>> {
  return ejecutar("editarRequisitoCaptacionAction", "No fue posible actualizar el requisito.", () => periodosApi.editarRequisito(id, datos));
}

export async function eliminarRequisitoAction(id: string): Promise<ResultadoAccion<void>> {
  return ejecutar("eliminarRequisitoCaptacionAction", "No fue posible eliminar el requisito.", () => periodosApi.eliminarRequisito(id));
}

export async function crearDocumentoAction(periodoId: string, datos: DatosDocumento): Promise<ResultadoAccion<DocumentoRequerido>> {
  return ejecutar("crearDocumentoCaptacionAction", "No fue posible agregar el documento.", () => periodosApi.crearDocumento(periodoId, datos));
}

export async function editarDocumentoAction(id: string, datos: Partial<DatosDocumento>): Promise<ResultadoAccion<DocumentoRequerido>> {
  return ejecutar("editarDocumentoCaptacionAction", "No fue posible actualizar el documento.", () => periodosApi.editarDocumento(id, datos));
}

export async function eliminarDocumentoAction(id: string): Promise<ResultadoAccion<void>> {
  return ejecutar("eliminarDocumentoCaptacionAction", "No fue posible eliminar el documento.", () => periodosApi.eliminarDocumento(id));
}

export async function postulacionesExpedienteAction(expedienteId: string): Promise<ResultadoAccion<PostulacionCargo[]>> {
  return ejecutar("postulacionesExpedienteCaptacionAction", "No fue posible cargar los cargos postulados.", () => periodosApi.postulaciones(expedienteId));
}

export async function agregarPostulacionAction(expedienteId: string, datos: DatosPostulacionCargo): Promise<ResultadoAccion<PostulacionCargo>> {
  return ejecutar("agregarPostulacionCaptacionAction", "No fue posible agregar el cargo.", () => periodosApi.agregarPostulacion(expedienteId, datos));
}

export async function editarPostulacionAction(id: string, datos: { elegibilidad?: string; observaciones?: string }): Promise<ResultadoAccion<PostulacionCargo>> {
  return ejecutar("editarPostulacionCaptacionAction", "No fue posible evaluar el cargo.", () => periodosApi.editarPostulacion(id, datos));
}

export async function reasignarPostulacionAction(id: string, datos: { puestoId: string; motivo: string }): Promise<ResultadoAccion<PostulacionCargo>> {
  return ejecutar("reasignarPostulacionCaptacionAction", "No fue posible reasignar el cargo.", () => periodosApi.reasignarPostulacion(id, datos));
}

export async function asignarPeriodoExpedienteAction(expedienteId: string, periodoId: string): Promise<ResultadoAccion<void>> {
  return ejecutar("asignarPeriodoExpedienteCaptacionAction", "No fue posible asignar el período.", () => periodosApi.asignarPeriodo(expedienteId, periodoId));
}

export async function evaluacionPostulacionAction(id: string): Promise<ResultadoAccion<EvaluacionCargoDTO>> {
  return ejecutar("evaluacionPostulacionCaptacionAction", "No fue posible evaluar el cargo.", () => periodosApi.evaluacionPostulacion(id));
}

export async function metricasPeriodoAction(id: string): Promise<ResultadoAccion<MetricasPeriodo>> {
  return ejecutar("metricasPeriodoCaptacionAction", "No fue posible cargar las métricas del período.", () => periodosApi.metricasPeriodo(id));
}

export async function verificacionDocumentalAction(expedienteId: string): Promise<ResultadoAccion<VerificacionDocumentoDTO[]>> {
  return ejecutar("verificacionDocumentalCaptacionAction", "No fue posible cargar la verificación documental.", () => periodosApi.verificacion(expedienteId));
}

export async function marcarVerificacionAction(
  expedienteId: string, documentoRequeridoId: string, estado: string, observaciones: string,
): Promise<ResultadoAccion<VerificacionDocumentoDTO>> {
  return ejecutar("marcarVerificacionCaptacionAction", "No fue posible guardar la verificación.", () =>
    periodosApi.marcarVerificacion(expedienteId, documentoRequeridoId, estado, observaciones));
}

export async function tareasOnboardingAction(expedienteId: string): Promise<ResultadoAccion<TareaIncorporacionDTO[]>> {
  return ejecutar("tareasOnboardingCaptacionAction", "No fue posible cargar las tareas de incorporación.", () => periodosApi.tareas(expedienteId));
}

export async function tareasOnboardingEmpleadoAction(cedula: string): Promise<ResultadoAccion<TareaIncorporacionDTO[]>> {
  return ejecutar("tareasOnboardingEmpleadoAction", "No fue posible cargar el onboarding del trabajador.", () => periodosApi.tareasEmpleado(cedula));
}

export async function excepcionesDocumentalesAction(expedienteId: string): Promise<ResultadoAccion<ExcepcionDocumental[]>> {
  return ejecutar("excepcionesDocumentalesAction", "No fue posible cargar las excepciones documentales.", () => periodosApi.excepciones(expedienteId));
}

export async function solicitarExcepcionAction(
  expedienteId: string, datos: DatosExcepcion,
): Promise<ResultadoAccion<ExcepcionDocumental>> {
  return ejecutar("solicitarExcepcionAction", "No fue posible solicitar la excepción documental.", () =>
    periodosApi.solicitarExcepcion(expedienteId, datos));
}

export async function autorizarExcepcionAction(
  id: string, datos: { aprobacionJuridica: boolean; referenciaJuridica: string },
): Promise<ResultadoAccion<ExcepcionDocumental>> {
  return ejecutar("autorizarExcepcionAction", "No fue posible autorizar la excepción documental.", () =>
    periodosApi.autorizarExcepcion(id, datos));
}

export async function revocarExcepcionAction(id: string, motivo: string): Promise<ResultadoAccion<ExcepcionDocumental>> {
  return ejecutar("revocarExcepcionAction", "No fue posible revocar la excepción documental.", () =>
    periodosApi.revocarExcepcion(id, motivo));
}

export async function crearTareaOnboardingAction(expedienteId: string, datos: DatosTarea): Promise<ResultadoAccion<TareaIncorporacionDTO>> {
  return ejecutar("crearTareaOnboardingCaptacionAction", "No fue posible agregar la tarea.", () => periodosApi.crearTarea(expedienteId, datos));
}

export async function checklistEstandarAction(expedienteId: string): Promise<ResultadoAccion<TareaIncorporacionDTO[]>> {
  return ejecutar("checklistEstandarCaptacionAction", "No fue posible crear el checklist.", () => periodosApi.checklistEstandar(expedienteId));
}

export async function actualizarTareaOnboardingAction(
  id: string, datos: { estado?: string; evidencia?: string; responsable?: string },
): Promise<ResultadoAccion<TareaIncorporacionDTO>> {
  return ejecutar("actualizarTareaOnboardingCaptacionAction", "No fue posible actualizar la tarea.", () => periodosApi.actualizarTarea(id, datos));
}

export async function eliminarTareaOnboardingAction(id: string): Promise<ResultadoAccion<void>> {
  return ejecutar("eliminarTareaOnboardingCaptacionAction", "No fue posible eliminar la tarea.", () => periodosApi.eliminarTarea(id));
}

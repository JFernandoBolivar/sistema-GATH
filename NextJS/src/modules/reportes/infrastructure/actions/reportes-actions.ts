"use server";

/**
 * Server Actions para Reportes (Regla R7).
 * Zero-trust: se revalida la entrada con el schema Zod antes de invocar el
 * caso de uso. Captura errores y llama `handleSessionExpired` (R7) y registra
 * la auditoría en `logs/frontend/audit_frontend.txt` (D-04/C-5).
 */
import { auth } from "#/auth";
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { handleSessionExpired } from "@/shared/infrastructure/http/errors";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { PERMISO_REPORTES } from "../../domain/value-objects/permisos-reportes";
import {
  generarReporteCodigos,
  generarReporteFamiliares,
  generarReporteGrafico,
  generarReportePasivos,
  generarReportePersonal,
  generarReporteVacantes,
  obtenerDistribucionNomina,
  obtenerTendenciasPersonal,
} from "../../application/use-cases/generar-reportes";
import { repoReportesApi } from "../repositories/repo-reportes-api";
import {
  reporteCodigosFilterSchema,
  reporteEgresadosFilterSchema,
  reporteFamiliaresFilterSchema,
  reporteFilterSchema,
  tipoReporteSchema,
} from "../../ui/schema/schema-reporte";
import {
  entradaReporteGraficoSchema,
  type EntradaReporteGraficoTipo,
} from "../../ui/schema/schema-filtros-graficos";

export async function getReportePersonalAction(filtros?: {
  dependenciaId?: number;
  tipoPersonalId?: number;
}) {
  const validation = reporteFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReportePersonal(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReportePersonalAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReportePersonalAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReportePasivosAction(filtros?: { tipoPersonalId?: number }) {
  const validation = reporteFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReportePasivos(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReportePasivosAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReportePasivosAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReporteVacantesAction(filtros?: { dependenciaId?: number }) {
  const validation = reporteFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReporteVacantes(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReporteVacantesAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReporteVacantesAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReporteFamiliaresAction(filtros?: {
  parentescoId?: number;
  sexoId?: number;
}) {
  const validation = reporteFamiliaresFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReporteFamiliares(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReporteFamiliaresAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReporteFamiliaresAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReporteCodigosAction(filtros?: {
  dependenciaId?: number;
  nominaId?: number;
}) {
  const validation = reporteCodigosFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReporteCodigos(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReporteCodigosAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReporteCodigosAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getTendenciasPersonalAction() {
  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await obtenerTendenciasPersonal(repoReportesApi);
    await logAudit({ traceId, action: "getTendenciasPersonalAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getTendenciasPersonalAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReporteEgresadosAction(filtros?: {
  fechaEgresoDesde?: string;
  fechaEgresoHasta?: string;
}) {
  const validation = reporteEgresadosFilterSchema.safeParse(filtros ?? {});
  const validatedFiltros = validation.success ? validation.data : {};

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReportePasivos(repoReportesApi, validatedFiltros);
    await logAudit({ traceId, action: "getReporteEgresadosAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getReporteEgresadosAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getReporteGraficoAction(entrada: EntradaReporteGraficoTipo) {
  const validation = entradaReporteGraficoSchema.safeParse(entrada);
  if (!validation.success) {
    return { error: "Los parámetros del gráfico no son válidos." };
  }

  // Defensa en profundidad: el backend exige `reportes.ver` para el endpoint
  // de conteo; el panel es una vista estadística y exige además
  // `reportes.estadisticas` antes de ejecutar la consulta.
  const session = await auth();
  if (!tienePermiso(session?.user?.permisos, PERMISO_REPORTES.estadisticas)) {
    return {
      error: `No tiene permiso para consultar estadísticas (se requiere ${PERMISO_REPORTES.estadisticas}).`,
    };
  }

  // Se envían solo las claves con valor: el backend filtra por allowlist y un
  // `""` o `undefined` no debe viajar en la query string.
  const filtros: Record<string, string | number | undefined> = {};
  for (const [clave, valor] of Object.entries(validation.data.filtros ?? {})) {
    if (valor !== undefined && valor !== "") filtros[clave] = valor as string | number;
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await generarReporteGrafico(
      repoReportesApi,
      validation.data.condicion,
      validation.data.agruparPor,
      filtros,
    );
    await logAudit({
      traceId,
      action: "getReporteGraficoAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return result;
  } catch (error) {
    await logAudit({
      traceId,
      action: "getReporteGraficoAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    handleSessionExpired(error);
    throw error;
  }
}


export interface EntradaPanelGraficoTipo {
  condicion: "activo" | "pasivo";
  agruparPor: string[];
  filtros?: EntradaReporteGraficoTipo["filtros"];
}

/**
 * Conteo de varias dimensiones en una sola llamada (tablero de gráficos):
 * una validación, un permiso y una entrada de auditoría para todo el panel.
 */
export async function getReportesGraficosPanelAction(entrada: EntradaPanelGraficoTipo) {
  const entradas: EntradaReporteGraficoTipo[] = [];
  for (const dimension of entrada.agruparPor) {
    const validacion = entradaReporteGraficoSchema.safeParse({
      condicion: entrada.condicion,
      agruparPor: dimension,
      filtros: entrada.filtros,
    });
    if (!validacion.success) {
      return { error: "Los parámetros del panel de gráficos no son válidos." };
    }
    entradas.push(validacion.data);
  }

  const session = await auth();
  if (!tienePermiso(session?.user?.permisos, PERMISO_REPORTES.estadisticas)) {
    return {
      error: `No tiene permiso para consultar estadísticas (se requiere ${PERMISO_REPORTES.estadisticas}).`,
    };
  }

  const filtros: Record<string, string | number | undefined> = {};
  for (const [clave, valor] of Object.entries(entradas[0]?.filtros ?? {})) {
    if (valor !== undefined && valor !== "") filtros[clave] = valor as string | number;
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    // Secuencial a propósito: nueve fetch simultáneos al backend provocaban
    // ECONNRESET en el contenedor (keep-alive) al cambiar filtros.
    const resultados: Awaited<ReturnType<typeof generarReporteGrafico>>[] = [];
    for (const item of entradas) {
      resultados.push(
        await generarReporteGrafico(repoReportesApi, item.condicion, item.agruparPor, filtros),
      );
    }
    const datos: Record<string, (typeof resultados)[number]> = {};
    entradas.forEach((item, indice) => {
      datos[item.agruparPor] = resultados[indice];
    });
    await logAudit({
      traceId,
      action: "getReportesGraficosPanelAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return { datos };
  } catch (error) {
    await logAudit({
      traceId,
      action: "getReportesGraficosPanelAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    handleSessionExpired(error);
    throw error;
  }
}

export async function getDistribucionNominaAction() {
  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const result = await obtenerDistribucionNomina(repoReportesApi);
    await logAudit({ traceId, action: "getDistribucionNominaAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    await logAudit({ traceId, action: "getDistribucionNominaAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function descargarReportePdfAction(tipo: string) {
  const validation = tipoReporteSchema.safeParse(tipo);
  if (!validation.success) {
    return { error: "Tipo de reporte inválido." };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const resultado = await repoReportesApi.descargarPdf(validation.data);
    await logAudit({ traceId, action: "descargarReportePdfAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return resultado;
  } catch (error) {
    await logAudit({ traceId, action: "descargarReportePdfAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

export async function descargarReporteExcelAction(tipo: string) {
  const validation = tipoReporteSchema.safeParse(tipo);
  if (!validation.success) {
    return { error: "Tipo de reporte inválido." };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const resultado = await repoReportesApi.descargarExcel(validation.data);
    await logAudit({ traceId, action: "descargarReporteExcelAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return resultado;
  } catch (error) {
    await logAudit({ traceId, action: "descargarReporteExcelAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    throw error;
  }
}

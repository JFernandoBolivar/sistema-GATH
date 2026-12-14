/** Cliente HTTP del panel de jubilaciones (Bienestar Social). */
import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type { FiltrosJubilaciones, JubilacionItem, PaginaJubilaciones } from "../../domain/entities/jubilacion";

const BASE = "/api/v1/personal/jubilaciones";

function parametros(filtros: FiltrosJubilaciones) {
  return {
    q: filtros.q,
    estado: filtros.estado,
    hito: filtros.hito,
    alerta_estado: filtros.alerta_estado,
    dependencia_id: filtros.dependencia_id,
    incluir_lejos: filtros.incluir_lejos ? "true" : undefined,
    incluir_incompletos: filtros.incluir_incompletos ? "true" : undefined,
    page: filtros.page,
    page_size: filtros.page_size,
  };
}

export const jubilacionesApi = {
  listar: (filtros: FiltrosJubilaciones = {}) =>
    apiClient.get<ApiResponse<PaginaJubilaciones>>(`${BASE}/`, { params: parametros(filtros) }),

  accion: (cedula: string, accion: "atender" | "descartar" | "reabrir", motivo = "") =>
    apiClient.post<ApiResponse<JubilacionItem>>(
      `${BASE}/${encodeURIComponent(cedula)}/${accion}/`,
      { motivo },
    ),

  exportar: (filtros: FiltrosJubilaciones = {}) =>
    apiClient.getBlob(`${BASE}/exportar/`, { params: parametros(filtros) }),
};

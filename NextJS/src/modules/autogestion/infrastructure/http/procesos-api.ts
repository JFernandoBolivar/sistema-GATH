/**
 * Cliente HTTP de los procesos de actualización iniciados por RRHH: `/api/v1/autogestion/bienestar/procesos/`.
 */
import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type {
  CatalogoAlcanceDTO,
  CoberturaProcesoDTO,
  DatosProcesoDTO,
  ParticipanteProcesoDTO,
  TrabajadorAlcanceDTO,
  PaginaProcesosDTO,
  ProcesoDTO,
  ProrrogaProcesoDTO,
} from "../../application/dtos/proceso-dto";

const BASE = "/api/v1/autogestion/bienestar/procesos";

export const procesosApi = {
  listar: (params: { estado?: string; q?: string; limit: number; offset: number }) =>
    apiClient.get<ApiResponse<PaginaProcesosDTO>>(`${BASE}/`, { params }),
  obtener: (id: string) => apiClient.get<ApiResponse<ProcesoDTO>>(`${BASE}/${id}/`),
  crear: (datos: DatosProcesoDTO) => apiClient.post<ApiResponse<ProcesoDTO>>(`${BASE}/`, datos as unknown as Record<string, unknown>),
  editar: (id: string, datos: Partial<DatosProcesoDTO>) =>
    apiClient.patch<ApiResponse<ProcesoDTO>>(`${BASE}/${id}/`, datos as unknown as Record<string, unknown>),
  eliminar: (id: string) => apiClient.delete<ApiResponse<{ eliminado: boolean }>>(`${BASE}/${id}/`),
  abrir: (id: string) => apiClient.post<ApiResponse<ProcesoDTO>>(`${BASE}/${id}/abrir/`),
  cerrar: (id: string) => apiClient.post<ApiResponse<ProcesoDTO>>(`${BASE}/${id}/cerrar/`),
  anular: (id: string, motivo: string) =>
    apiClient.post<ApiResponse<ProcesoDTO>>(`${BASE}/${id}/anular/`, { motivo }),
  buscarTrabajadores: (params: {
    q?: string;
    condiciones: string[];
    cedulas?: string[];
    limit?: number;
  }) =>
    apiClient.get<ApiResponse<TrabajadorAlcanceDTO[]>>(`${BASE}/trabajadores/`, {
      params: {
        q: params.q ?? '',
        condiciones: params.condiciones.join(','),
        cedulas: (params.cedulas ?? []).join(','),
        limit: params.limit ?? 20,
      },
    }),
  participantes: (id: string, q = "") =>
    apiClient.get<ApiResponse<ParticipanteProcesoDTO[]>>(`${BASE}/${id}/participantes/`, {
      params: { q },
    }),
  prorrogarLote: (
    id: string,
    datos: { cedulas: string[]; nueva_fecha_limite: string; motivo: string },
  ) =>
    apiClient.post<ApiResponse<ProrrogaProcesoDTO[]>>(`${BASE}/${id}/prorrogas/lote/`, datos),
  cobertura: (id: string) =>
    apiClient.get<ApiResponse<CoberturaProcesoDTO>>(`${BASE}/${id}/cobertura/`),
  exportarCobertura: (id: string) =>
    apiClient.getBlob(`${BASE}/${id}/cobertura/exportar/`),
  catalogoAlcance: () => apiClient.get<ApiResponse<CatalogoAlcanceDTO>>(`${BASE}/catalogo-alcance/`),
  listarProrrogas: (id: string) =>
    apiClient.get<ApiResponse<ProrrogaProcesoDTO[]>>(`${BASE}/${id}/prorrogas/`),
  prorrogar: (
    id: string,
    datos: { nueva_fecha_limite: string; motivo: string; cedula?: string },
  ) => apiClient.post<ApiResponse<ProrrogaProcesoDTO>>(`${BASE}/${id}/prorrogas/`, datos),
  extenderProrroga: (
    id: string,
    prorrogaId: string,
    datos: { nueva_fecha_limite: string; motivo: string },
  ) =>
    apiClient.post<ApiResponse<ProrrogaProcesoDTO>>(
      `${BASE}/${id}/prorrogas/${prorrogaId}/extender/`,
      datos,
    ),
};

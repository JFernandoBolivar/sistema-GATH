/**
 * Cliente HTTP de parámetros del sistema (D9), sobre /api/v1/configuracion/parametros/.
 */
import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type { TrabajadorParametroDTO } from "../../application/dtos/parametro-dto";

export interface ParametroApiItem {
  clave: string;
  etiqueta: string;
  descripcion: string;
  grupo: string;
  tipo: "booleano" | "entero" | "texto";
  valor: string;
  defecto: string;
  minimo: number | null;
  maximo: number | null;
  actualizado_por_id: number | null;
  actualizado_en: string | null;
  opciones?: { valor: number | string; etiqueta: string }[];
  depende_de?: { clave: string; valor: string } | null;
  /** Sección de pantalla propia (p. ej. `proceso_ingreso`); vacía = sin pantalla dedicada. */
  seccion?: string;
  /** Lista cerrada de selección múltiple; el valor guarda las opciones separadas por coma. */
  seleccion_multiple?: boolean;
}

export interface CambioParametroApiItem {
  fecha: string;
  actor_cedula: string;
  valor_previo: string;
  valor_nuevo: string;
  resultado: string;
  agregados?: string[];
  quitados?: string[];
  resumen_cambio?: string | null;
}

export interface PaginaCambiosApi {
  resultados: CambioParametroApiItem[];
  total: number;
  pagina: number;
  tamano: number;
  total_paginas: number;
}

export const parametrosApi = {
  listar: () =>
    apiClient.get<ApiResponse<ParametroApiItem[]>>("/api/v1/configuracion/parametros/"),

  actualizar: (clave: string, valor: string) =>
    apiClient.put<ApiResponse<ParametroApiItem>>(
      `/api/v1/configuracion/parametros/${encodeURIComponent(clave)}/`,
      { valor },
    ),

  historial: (clave: string, pagina: number, tamano: number) =>
    apiClient.get<ApiResponse<PaginaCambiosApi>>(
      `/api/v1/configuracion/parametros/${encodeURIComponent(clave)}/historial/`,
      { params: { pagina, page_size: tamano } },
    ),

  buscarTrabajadores: (query?: string, cedulas?: string[]) =>
    apiClient.get<ApiResponse<TrabajadorParametroDTO[]>>(
      "/api/v1/configuracion/parametros/buscar-trabajadores/",
      {
        params: {
          ...(query ? { q: query } : {}),
          ...(cedulas && cedulas.length > 0 ? { cedulas: cedulas.join(",") } : {}),
        },
      },
    ),

  diasRecordatorioFeDeVida: () =>
    apiClient.get<ApiResponse<{ dias: number[] }>>(
      "/api/v1/configuracion/parametros/recordatorios-fe-de-vida/",
    ),
};

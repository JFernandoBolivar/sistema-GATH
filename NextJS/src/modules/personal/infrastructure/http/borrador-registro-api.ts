import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type {
  BorradorRegistroDTO,
  GuardarBorradorDTO,
  TipoRegistro,
} from "../../application/dtos/borrador-registro-dto";

interface BorradorRegistroApi {
  id: string;
  tipo: TipoRegistro;
  paso: number;
  datos: Record<string, unknown>;
  tipo_nomina_id: number | null;
  motivo_id: number | null;
  fecha_vigencia: string | null;
  version: number;
  actualizado_en: string | null;
  expira_en: string;
  dias_vigencia: number;
}

function mapper(borrador: BorradorRegistroApi): BorradorRegistroDTO {
  return {
    id: borrador.id,
    tipo: borrador.tipo,
    paso: borrador.paso,
    datos: borrador.datos,
    tipoNominaId: borrador.tipo_nomina_id,
    motivoId: borrador.motivo_id,
    fechaVigencia: borrador.fecha_vigencia,
    version: borrador.version,
    actualizadoEn: borrador.actualizado_en,
    expiraEn: borrador.expira_en,
    diasVigencia: borrador.dias_vigencia,
  };
}

const BASE = "/api/v1/registros/borrador";

export const borradorRegistroApi = {
  obtener: async (tipo: TipoRegistro): Promise<ApiResponse<BorradorRegistroDTO | null>> => {
    const res = await apiClient.get<ApiResponse<BorradorRegistroApi | null>>(`${BASE}/${tipo}/`);
    return { ...res, data: res.data ? mapper(res.data) : null };
  },
  guardar: async (
    tipo: TipoRegistro,
    cuerpo: GuardarBorradorDTO,
  ): Promise<ApiResponse<BorradorRegistroDTO>> => {
    const res = await apiClient.put<ApiResponse<BorradorRegistroApi>>(`${BASE}/${tipo}/`, {
      paso: cuerpo.paso,
      datos: cuerpo.datos,
      tipo_nomina_id: cuerpo.tipoNominaId ?? null,
      motivo_id: cuerpo.motivoId ?? null,
      fecha_vigencia: cuerpo.fechaVigencia ?? null,
      version: cuerpo.version ?? 1,
    });
    return { ...res, data: mapper(res.data) };
  },
  descartar: (tipo: TipoRegistro) =>
    apiClient.delete<ApiResponse<{ descartado: boolean }>>(`${BASE}/${tipo}/`),
};

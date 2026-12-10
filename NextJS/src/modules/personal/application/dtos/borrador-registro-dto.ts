export type TipoRegistro = "ACTIVO" | "PASIVO";

export interface BorradorRegistroDTO {
  id: string;
  tipo: TipoRegistro;
  paso: number;
  datos: Record<string, unknown>;
  tipoNominaId: number | null;
  motivoId: number | null;
  fechaVigencia: string | null;
  version: number;
  actualizadoEn: string | null;
  expiraEn: string;
  diasVigencia: number;
}

export interface GuardarBorradorDTO {
  paso: number;
  datos: Record<string, unknown>;
  tipoNominaId?: number | null;
  motivoId?: number | null;
  fechaVigencia?: string | null;
  version?: number;
}

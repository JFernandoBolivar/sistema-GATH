/**
 * Puerto del Repositorio de Reportes (Reglas R1, R4).
 */
import type {
  ConteoReporte,
  DistribucionNomina,
  ReporteItemCodigo,
  ReporteItemFamiliar,
  ReporteItemPasivo,
  ReporteItemPersonal,
  ReporteItemVacante,
  TendenciaPeriodo,
} from "../entities/reporte";
import type { TipoReportePersonal } from "../value-objects/tipo-reporte-vo";

export interface RepoReportes {
  generarReportePersonal(filtros?: { dependenciaId?: number; tipoPersonalId?: number }): Promise<ReporteItemPersonal[]>;
  generarReportePasivos(filtros?: {
    tipoPersonalId?: number;
    fechaEgresoDesde?: string;
    fechaEgresoHasta?: string;
  }): Promise<ReporteItemPasivo[]>;
  generarReporteVacantes(filtros?: { dependenciaId?: number }): Promise<ReporteItemVacante[]>;
  generarReporteFamiliares(filtros?: { parentescoId?: number; sexoId?: number }): Promise<ReporteItemFamiliar[]>;
  generarReporteCodigos(filtros?: { dependenciaId?: number; nominaId?: number }): Promise<ReporteItemCodigo[]>;
  obtenerTendenciasPersonal(): Promise<TendenciaPeriodo[]>;
  obtenerDistribucionNomina(): Promise<DistribucionNomina[]>;
  /**
   * Conteo dinámico de personas por una dimensión del registro de campos.
   * `condicion` decide el universo (activos o pasivos) y `filtros` viaja con
   * las claves permitidas por el backend.
   */
  obtenerConteoReporte(
    condicion: "activo" | "pasivo",
    filtros: Record<string, string | number | undefined>,
    agruparPor: string,
  ): Promise<ConteoReporte>;
  descargarPdf(tipo: TipoReportePersonal): Promise<Blob>;
  descargarExcel(tipo: TipoReportePersonal): Promise<Blob>;
}

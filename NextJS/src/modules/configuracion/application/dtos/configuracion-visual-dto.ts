/**
 * DTOs de Configuración Visual (Regla R5).
 */
export type TipoCintilloDTO = "GENERICO" | "FIJO";

export interface ConfiguracionVisualDTO {
  id: number;
  tipoCintillo: TipoCintilloDTO;
  nombreEmpresa: string | null;
  logoPrincipalClave: string | null;
  logoPrincipalUrl: string | null;
  logoPrincipalPredeterminadoUrl: string | null;
  logoSecundarioClave: string | null;
  logoSecundarioUrl: string | null;
  logoSecundarioPredeterminadoUrl: string | null;
  cintilloPieClave: string | null;
  cintilloPieUrl: string | null;
  cintilloPiePredeterminadoUrl: string | null;
  colorFondo: string | null;
  actualizadoPorId: number | null;
  actualizadoEn: string | null;
  textosWeb: Record<string, string>;
  logoSistemaClave: string | null;
  logoSistemaUrl: string | null;
  logoLoginClave: string | null;
  logoLoginUrl: string | null;
  fondoLoginClave: string | null;
  fondoLoginUrl: string | null;
  fondoDashboardClave: string | null;
  fondoDashboardUrl: string | null;
  faviconClave: string | null;
  faviconUrl: string | null;
  moduloAdminClave: string | null;
  moduloAdminUrl: string | null;
  moduloTrabajadoresClave: string | null;
  moduloTrabajadoresUrl: string | null;
  moduloCarnetizacionClave: string | null;
  moduloCarnetizacionUrl: string | null;
  moduloAutogestionClave: string | null;
  moduloAutogestionUrl: string | null;
}

export interface ActualizarConfiguracionVisualInputDTO {
  tipoCintillo?: TipoCintilloDTO;
  nombreEmpresa?: string | null;
  colorFondo?: string | null;
  textosWeb?: Record<string, string>;
}

export interface VersionImagenCintilloDTO {
  id: string;
  campo: string;
  mime: string;
  tamano: number;
  subidoEn: string;
  subidoPorCedula: string;
  subidoPorNombre: string;
  esVigente: boolean;
  url: string;
}

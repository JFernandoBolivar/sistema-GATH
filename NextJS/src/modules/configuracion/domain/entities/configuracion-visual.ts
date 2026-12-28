/**
 * Entidad de Dominio de Configuración Visual (HU 0009 — Cintillo Editable).
 * GENERICO es de solo lectura (RN-009-01); FIJO es editable (nombre,
 * color, y 3 imágenes posicionadas: logo izquierdo, logo derecho, cintillo
 * de pie de página).
 */
export type TipoCintillo = "GENERICO" | "FIJO";

export interface ConfiguracionVisual {
  id: number;
  tipoCintillo: TipoCintillo;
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

export type CampoImagenConfiguracion =
  | "logo_principal_clave"
  | "logo_secundario_clave"
  | "cintillo_pie_clave"
  | "logo_sistema_clave"
  | "logo_login_clave"
  | "fondo_login_clave"
  | "fondo_dashboard_clave"
  | "favicon_clave"
  | "modulo_admin_clave"
  | "modulo_trabajadores_clave"
  | "modulo_carnetizacion_clave"
  | "modulo_autogestion_clave";

/** Una versión (vigente o anterior) de una imagen del cintillo. */
export interface VersionImagenCintillo {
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

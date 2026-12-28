/**
 * Cliente HTTP de Configuración Visual conectado a /api/v1/configuracion/
 */
import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";

export interface ConfiguracionVisualApiItem {
  id: number;
  tipo_cintillo: "GENERICO" | "FIJO";
  nombre_empresa: string | null;
  logo_principal_clave: string | null;
  logo_principal_url?: string | null;
  logo_principal_predeterminado_url?: string | null;
  logo_secundario_clave: string | null;
  logo_secundario_url?: string | null;
  logo_secundario_predeterminado_url?: string | null;
  cintillo_pie_clave: string | null;
  cintillo_pie_url?: string | null;
  cintillo_pie_predeterminado_url?: string | null;
  color_fondo: string | null;
  actualizado_por_id: number | null;
  actualizado_en: string | null;
  textos_web?: Record<string, string>;
  logo_sistema_clave?: string | null;
  logo_sistema_url?: string | null;
  logo_login_clave?: string | null;
  logo_login_url?: string | null;
  fondo_login_clave?: string | null;
  fondo_login_url?: string | null;
  fondo_dashboard_clave?: string | null;
  fondo_dashboard_url?: string | null;
  favicon_clave?: string | null;
  favicon_url?: string | null;
  modulo_admin_clave?: string | null;
  modulo_admin_url?: string | null;
  modulo_trabajadores_clave?: string | null;
  modulo_trabajadores_url?: string | null;
  modulo_carnetizacion_clave?: string | null;
  modulo_carnetizacion_url?: string | null;
  modulo_autogestion_clave?: string | null;
  modulo_autogestion_url?: string | null;
}

const SLUG_POR_CAMPO = {
  logo_principal_clave: "logo-principal",
  logo_secundario_clave: "logo-secundario",
  cintillo_pie_clave: "cintillo-pie",
  logo_sistema_clave: "logo-sistema",
  logo_login_clave: "logo-login",
  fondo_login_clave: "fondo-login",
  fondo_dashboard_clave: "fondo-dashboard",
  favicon_clave: "favicon",
  modulo_admin_clave: "modulo-admin",
  modulo_trabajadores_clave: "modulo-trabajadores",
  modulo_carnetizacion_clave: "modulo-carnetizacion",
  modulo_autogestion_clave: "modulo-autogestion",
} as const;

export const configuracionApi = {
  obtener: () => apiClient.get<ApiResponse<ConfiguracionVisualApiItem>>("/api/v1/configuracion/visual/"),

  actualizar: (payload: Record<string, unknown>) =>
    apiClient.put<ApiResponse<ConfiguracionVisualApiItem>>("/api/v1/configuracion/visual/", payload),

  subirLogo: (campo: keyof typeof SLUG_POR_CAMPO, formData: FormData) =>
    apiClient.postForm<ApiResponse<ConfiguracionVisualApiItem>>(
      `/api/v1/configuracion/visual/logo/${SLUG_POR_CAMPO[campo]}/`,
      formData,
    ),

  restablecerLogo: (campo: keyof typeof SLUG_POR_CAMPO) =>
    apiClient.post<ApiResponse<ConfiguracionVisualApiItem>>(
      `/api/v1/configuracion/visual/logo/${SLUG_POR_CAMPO[campo]}/restablecer/`,
    ),
};

export interface VersionImagenCintilloApiItem {
  id: string;
  campo: string;
  mime: string;
  tamano: number;
  subido_en: string;
  subido_por_cedula: string;
  subido_por_nombre: string;
  es_vigente: boolean;
  url: string;
}

export const versionesImagenApi = {
  listar: (campo: keyof typeof SLUG_POR_CAMPO) =>
    apiClient.get<ApiResponse<VersionImagenCintilloApiItem[]>>(
      `/api/v1/configuracion/visual/logo/${SLUG_POR_CAMPO[campo]}/versiones/`,
    ),

  restaurar: (campo: keyof typeof SLUG_POR_CAMPO, versionId: string) =>
    apiClient.post<ApiResponse<ConfiguracionVisualApiItem>>(
      `/api/v1/configuracion/visual/logo/${SLUG_POR_CAMPO[campo]}/versiones/${versionId}/restaurar/`,
    ),
};

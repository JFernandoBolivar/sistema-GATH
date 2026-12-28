/**
 * Mapper para convertir datos de Configuración Visual a entidad de dominio.
 */
import type { ConfiguracionVisual, VersionImagenCintillo } from "../../domain/entities/configuracion-visual";
import type { ConfiguracionVisualApiItem, VersionImagenCintilloApiItem } from "../http/configuracion-api";

export function configuracionVisualApiAEntidad(raw: ConfiguracionVisualApiItem): ConfiguracionVisual {
  return {
    id: raw.id,
    tipoCintillo: raw.tipo_cintillo,
    nombreEmpresa: raw.nombre_empresa,
    logoPrincipalClave: raw.logo_principal_clave,
    logoPrincipalUrl: raw.logo_principal_url ?? null,
    logoPrincipalPredeterminadoUrl: raw.logo_principal_predeterminado_url ?? null,
    logoSecundarioClave: raw.logo_secundario_clave,
    logoSecundarioUrl: raw.logo_secundario_url ?? null,
    logoSecundarioPredeterminadoUrl: raw.logo_secundario_predeterminado_url ?? null,
    cintilloPieClave: raw.cintillo_pie_clave,
    cintilloPieUrl: raw.cintillo_pie_url ?? null,
    cintilloPiePredeterminadoUrl: raw.cintillo_pie_predeterminado_url ?? null,
    colorFondo: raw.color_fondo,
    actualizadoPorId: raw.actualizado_por_id,
    actualizadoEn: raw.actualizado_en,
    textosWeb: raw.textos_web ?? {},
    logoSistemaClave: raw.logo_sistema_clave ?? null,
    logoSistemaUrl: raw.logo_sistema_url ?? null,
    logoLoginClave: raw.logo_login_clave ?? null,
    logoLoginUrl: raw.logo_login_url ?? null,
    fondoLoginClave: raw.fondo_login_clave ?? null,
    fondoLoginUrl: raw.fondo_login_url ?? null,
    fondoDashboardClave: raw.fondo_dashboard_clave ?? null,
    fondoDashboardUrl: raw.fondo_dashboard_url ?? null,
    faviconClave: raw.favicon_clave ?? null,
    faviconUrl: raw.favicon_url ?? null,
    moduloAdminClave: raw.modulo_admin_clave ?? null,
    moduloAdminUrl: raw.modulo_admin_url ?? null,
    moduloTrabajadoresClave: raw.modulo_trabajadores_clave ?? null,
    moduloTrabajadoresUrl: raw.modulo_trabajadores_url ?? null,
    moduloCarnetizacionClave: raw.modulo_carnetizacion_clave ?? null,
    moduloCarnetizacionUrl: raw.modulo_carnetizacion_url ?? null,
    moduloAutogestionClave: raw.modulo_autogestion_clave ?? null,
    moduloAutogestionUrl: raw.modulo_autogestion_url ?? null,
  };
}

export function versionImagenApiAEntidad(raw: VersionImagenCintilloApiItem): VersionImagenCintillo {
  return {
    id: raw.id,
    campo: raw.campo,
    mime: raw.mime,
    tamano: raw.tamano,
    subidoEn: raw.subido_en,
    subidoPorCedula: raw.subido_por_cedula,
    subidoPorNombre: raw.subido_por_nombre,
    esVigente: raw.es_vigente,
    url: raw.url,
  };
}

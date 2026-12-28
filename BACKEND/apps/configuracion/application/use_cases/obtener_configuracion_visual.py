"""Caso de uso: obtener la configuración visual activa (Reglas B2, B4)."""
from apps.configuracion.domain.ports.repo_configuracion_visual import RepoConfiguracionVisual
from ..dtos.configuracion_visual_dto import ConfiguracionVisualDTO


def _a_dto(entidad) -> ConfiguracionVisualDTO:
    return ConfiguracionVisualDTO(
        id=entidad.id,
        tipo_cintillo=entidad.tipo_cintillo,
        nombre_empresa=entidad.nombre_empresa,
        logo_principal_clave=entidad.logo_principal_clave,
        logo_secundario_clave=entidad.logo_secundario_clave,
        cintillo_pie_clave=entidad.cintillo_pie_clave,
        color_fondo=entidad.color_fondo,
        actualizado_por_id=entidad.actualizado_por_id,
        actualizado_en=entidad.actualizado_en,
        textos_web=dict(entidad.textos_web or {}),
        logo_sistema_clave=entidad.logo_sistema_clave,
        logo_login_clave=entidad.logo_login_clave,
        fondo_login_clave=entidad.fondo_login_clave,
        fondo_dashboard_clave=entidad.fondo_dashboard_clave,
        favicon_clave=entidad.favicon_clave,
        modulo_admin_clave=entidad.modulo_admin_clave,
        modulo_trabajadores_clave=entidad.modulo_trabajadores_clave,
        modulo_carnetizacion_clave=entidad.modulo_carnetizacion_clave,
        modulo_autogestion_clave=entidad.modulo_autogestion_clave,
    )


def obtener_configuracion_visual(repo: RepoConfiguracionVisual) -> ConfiguracionVisualDTO:
    return _a_dto(repo.obtener())

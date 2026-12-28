"""Mapper ORM <-> Entidad de Configuración Visual."""
from apps.configuracion.domain.entities.configuracion_visual import ConfiguracionVisual
from apps.configuracion.infrastructure.models.configuracion_visual_model import TEXTOS_WEB_DEFECTO


def a_entidad(modelo) -> ConfiguracionVisual:
    return ConfiguracionVisual(
        id=modelo.pk,
        tipo_cintillo=modelo.tipo_cintillo,
        nombre_empresa=modelo.nombre_empresa,
        logo_principal_clave=modelo.logo_principal_clave,
        logo_secundario_clave=modelo.logo_secundario_clave,
        cintillo_pie_clave=modelo.cintillo_pie_clave,
        color_fondo=modelo.color_fondo,
        actualizado_por_id=modelo.actualizado_por_id,
        actualizado_en=modelo.updated_at.isoformat() if modelo.updated_at else None,
        textos_web={**TEXTOS_WEB_DEFECTO, **(modelo.textos_web or {})},
        logo_sistema_clave=modelo.logo_sistema_clave,
        logo_login_clave=modelo.logo_login_clave,
        fondo_login_clave=modelo.fondo_login_clave,
        fondo_dashboard_clave=modelo.fondo_dashboard_clave,
        favicon_clave=modelo.favicon_clave,
        modulo_admin_clave=modelo.modulo_admin_clave,
        modulo_trabajadores_clave=modelo.modulo_trabajadores_clave,
        modulo_carnetizacion_clave=modelo.modulo_carnetizacion_clave,
        modulo_autogestion_clave=modelo.modulo_autogestion_clave,
    )

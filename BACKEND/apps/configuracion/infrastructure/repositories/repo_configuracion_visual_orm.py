"""Implementación ORM del puerto `RepoConfiguracionVisual` (Regla D-09)."""
from django.db import transaction

from apps.configuracion.infrastructure.mappers.mapper_configuracion_visual import a_entidad
from apps.configuracion.infrastructure.models.configuracion_visual_model import ConfiguracionVisualModel

_CAMPOS_EDITABLES = ('tipo_cintillo', 'nombre_empresa', 'color_fondo')
_CAMPOS_WEB = (
    'logo_sistema_clave', 'logo_login_clave', 'fondo_login_clave',
    'fondo_dashboard_clave', 'favicon_clave', 'modulo_admin_clave',
    'modulo_trabajadores_clave', 'modulo_carnetizacion_clave', 'modulo_autogestion_clave',
)


class RepoConfiguracionVisualORM:
    def _obtener_o_crear_fila(self):
        fila = ConfiguracionVisualModel.objects.select_for_update().first()
        if fila is None:
            fila = ConfiguracionVisualModel.objects.create()
        return fila

    def obtener(self):
        fila = ConfiguracionVisualModel.objects.first()
        if fila is None:
            fila = ConfiguracionVisualModel.objects.create()
        return a_entidad(fila)

    @transaction.atomic
    def actualizar(self, datos: dict, usuario_id: int | None = None):
        fila = self._obtener_o_crear_fila()
        for campo in _CAMPOS_EDITABLES:
            if campo in datos and datos[campo] is not None:
                setattr(fila, campo, datos[campo])
        for campo in _CAMPOS_WEB:
            if campo in datos:
                setattr(fila, campo, datos[campo])
        if 'textos_web' in datos and datos['textos_web'] is not None:
            from apps.configuracion.infrastructure.models.configuracion_visual_model import TEXTOS_WEB_DEFECTO
            actuales = {**TEXTOS_WEB_DEFECTO, **(fila.textos_web or {})}
            actuales.update({k: v for k, v in datos['textos_web'].items() if v is not None})
            fila.textos_web = actuales
        fila.actualizado_por_id = usuario_id
        fila.save()
        return a_entidad(fila)

    @transaction.atomic
    def guardar_logo(self, campo: str, clave: str | None, usuario_id: int | None = None):
        fila = self._obtener_o_crear_fila()
        setattr(fila, campo, clave)
        fila.actualizado_por_id = usuario_id
        fila.save()
        return a_entidad(fila)

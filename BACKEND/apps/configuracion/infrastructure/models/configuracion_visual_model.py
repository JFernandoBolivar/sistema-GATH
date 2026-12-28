"""
Modelo ORM de `ConfiguracionVisual` (HU 0009). Tabla propia, `managed=True`,
migración real nueva (no hay esquema legado involucrado). Fila única
(singleton): el repositorio siempre opera sobre la primera fila, creándola
con los valores por defecto (= comportamiento actual hardcodeado) si no
existe aún. Se re-exporta en `apps/configuracion/models.py` (regla B26).
"""
from django.db import models

from core.infrastructure.models.base import BaseModel

NOMBRE_EMPRESA_DEFECTO = 'Comisión Nacional de Telecomunicaciones (CONATEL)'

# Textos y datos de identidad del sistema web. Se guardan en un único JSON para
# que la pantalla de administración y la API pública compartan exactamente la
# misma fuente de verdad. Los valores por defecto reproducen la interfaz actual.
TEXTOS_WEB_DEFECTO = {
    'nombre_aplicacion': 'GATH',
    'nombre_institucion': 'CONATEL',
    'titulo_cabecera': 'Gestión Administrativa de Talento Humano - GATH',
    'subtitulo_cabecera': 'Gestiona y Visualiza la Información de los Trabajadores en Conatel',
    'titulo_bienvenida': 'Bienvenid@ a GATH',
    'texto_bienvenida': 'Gestión y Visualización de la Información de los Trabajadores de CONATEL',
    'titulo_dashboard': 'Sistema de Información Integral',
    'subtitulo_dashboard': 'Seleccione un módulo para acceder a sus funciones',
    'titulo_navegador': 'GATH - Gestión Administrativa de Talento Humano',
    'descripcion_navegador': 'Portal de gestión administrativa de talento humano de CONATEL.',
    'titulo_login': 'Inicia Sesión Con Tus Credenciales',
    'modulo_admin_nombre': 'Administración del sistema',
    'modulo_admin_descripcion': 'Usuarios, roles, permisos y configuración del sistema.',
    'modulo_admin_alt': 'Administración del sistema',
    'modulo_trabajadores_nombre': 'Gestión de Trabajadores',
    'modulo_trabajadores_descripcion': 'Trabajadores, cargos, movimientos, reportes e ingreso de personal.',
    'modulo_trabajadores_alt': 'Gestión de trabajadores',
    'modulo_carnetizacion_nombre': 'Carnetización',
    'modulo_carnetizacion_descripcion': 'Emisión, plantillas y gestión de los carnets del personal.',
    'modulo_carnetizacion_alt': 'Sistema de carnetización',
    'modulo_autogestion_nombre': 'Autogestión',
    'modulo_autogestion_descripcion': 'Tus datos, solicitudes de actualización, carnet y constancias.',
    'modulo_autogestion_alt': 'Autogestión de personal',
}

# Límites de cada texto editable (validados en frontend y backend).
LIMITES_TEXTO_WEB = {
    'nombre_aplicacion': (2, 40),
    'nombre_institucion': (2, 80),
    'titulo_cabecera': (3, 100),
    'subtitulo_cabecera': (3, 180),
    'titulo_bienvenida': (2, 120),
    'texto_bienvenida': (3, 240),
    'titulo_dashboard': (2, 100),
    'subtitulo_dashboard': (3, 180),
    'titulo_navegador': (3, 120),
    'descripcion_navegador': (3, 240),
    'titulo_login': (3, 100),
    'modulo_admin_nombre': (2, 60),
    'modulo_admin_descripcion': (3, 180),
    'modulo_admin_alt': (2, 125),
    'modulo_trabajadores_nombre': (2, 60),
    'modulo_trabajadores_descripcion': (3, 180),
    'modulo_trabajadores_alt': (2, 125),
    'modulo_carnetizacion_nombre': (2, 60),
    'modulo_carnetizacion_descripcion': (3, 180),
    'modulo_carnetizacion_alt': (2, 125),
    'modulo_autogestion_nombre': (2, 60),
    'modulo_autogestion_descripcion': (3, 180),
    'modulo_autogestion_alt': (2, 125),
}

CAMPOS_IMAGEN_WEB = (
    'logo_sistema_clave', 'logo_login_clave', 'fondo_login_clave',
    'fondo_dashboard_clave', 'favicon_clave',
    'modulo_admin_clave', 'modulo_trabajadores_clave',
    'modulo_carnetizacion_clave', 'modulo_autogestion_clave',
)


class ConfiguracionVisualModel(BaseModel):
    class TipoCintillo(models.TextChoices):
        GENERICO = 'GENERICO'
        FIJO = 'FIJO'

    tipo_cintillo = models.CharField(
        max_length=10, choices=TipoCintillo.choices, default=TipoCintillo.FIJO,
    )
    nombre_empresa = models.CharField(max_length=200, null=True, blank=True, default=NOMBRE_EMPRESA_DEFECTO)
    # None en cualquiera de las 3 claves = usar el asset hardcodeado de
    # `core/infrastructure/pdf/assets/` correspondiente (logo01/logo02/cintillo2).
    logo_principal_clave = models.CharField(max_length=255, null=True, blank=True)
    logo_secundario_clave = models.CharField(max_length=255, null=True, blank=True)
    cintillo_pie_clave = models.CharField(max_length=255, null=True, blank=True)
    color_fondo = models.CharField(max_length=9, null=True, blank=True)  # hex, ej. #RRGGBB o #RRGGBBAA
    textos_web = models.JSONField(default=dict, blank=True)
    logo_sistema_clave = models.CharField(max_length=255, null=True, blank=True)
    logo_login_clave = models.CharField(max_length=255, null=True, blank=True)
    fondo_login_clave = models.CharField(max_length=255, null=True, blank=True)
    fondo_dashboard_clave = models.CharField(max_length=255, null=True, blank=True)
    favicon_clave = models.CharField(max_length=255, null=True, blank=True)
    modulo_admin_clave = models.CharField(max_length=255, null=True, blank=True)
    modulo_trabajadores_clave = models.CharField(max_length=255, null=True, blank=True)
    modulo_carnetizacion_clave = models.CharField(max_length=255, null=True, blank=True)
    modulo_autogestion_clave = models.CharField(max_length=255, null=True, blank=True)
    actualizado_por_id = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'configuracion_configuracion_visual'
        verbose_name = 'configuración visual'
        verbose_name_plural = 'configuración visual'

    def __str__(self) -> str:
        return f"ConfiguracionVisual({self.tipo_cintillo})"

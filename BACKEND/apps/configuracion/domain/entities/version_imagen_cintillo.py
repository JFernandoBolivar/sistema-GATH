"""
Entidad `VersionImagenCintillo`: una versión (vigente o anterior) de una de las
3 imágenes del cintillo. Se conservan las últimas `MAX_VERSIONES_IMAGEN` por campo.
"""
from dataclasses import dataclass

MAX_VERSIONES_IMAGEN = 5
CAMPOS_IMAGEN_PDF = ('logo_principal_clave', 'logo_secundario_clave', 'cintillo_pie_clave')
CAMPOS_IMAGEN_WEB = (
    'logo_sistema_clave', 'logo_login_clave', 'fondo_login_clave',
    'fondo_dashboard_clave', 'favicon_clave', 'modulo_admin_clave',
    'modulo_trabajadores_clave', 'modulo_carnetizacion_clave', 'modulo_autogestion_clave',
)
CAMPOS_IMAGEN = CAMPOS_IMAGEN_PDF + CAMPOS_IMAGEN_WEB

ACCION_IMAGEN_SUBIDA = 'configuracion.imagen_cintillo_subida'
ACCION_IMAGEN_RESTAURADA = 'configuracion.imagen_cintillo_restaurada'
ACCION_IMAGEN_RESTABLECIDA = 'configuracion.imagen_cintillo_restablecida'
RECURSO_IMAGEN_CINTILLO = 'imagen_cintillo'


@dataclass(frozen=True)
class VersionImagenCintillo:
    id: str
    campo: str
    clave: str
    mime: str
    tamano: int
    subido_en: str
    subido_por_id: int | None
    subido_por_cedula: str
    subido_por_nombre: str
    es_vigente: bool

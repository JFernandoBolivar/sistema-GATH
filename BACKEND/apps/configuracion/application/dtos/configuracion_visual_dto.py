"""DTOs de Configuración Visual (Regla B2)."""
from dataclasses import dataclass, field


@dataclass(frozen=True)
class ConfiguracionVisualDTO:
    id: int
    tipo_cintillo: str
    nombre_empresa: str | None
    logo_principal_clave: str | None
    logo_secundario_clave: str | None
    cintillo_pie_clave: str | None
    color_fondo: str | None
    actualizado_por_id: int | None
    actualizado_en: str | None
    textos_web: dict = field(default_factory=dict)
    logo_sistema_clave: str | None = None
    logo_login_clave: str | None = None
    fondo_login_clave: str | None = None
    fondo_dashboard_clave: str | None = None
    favicon_clave: str | None = None
    modulo_admin_clave: str | None = None
    modulo_trabajadores_clave: str | None = None
    modulo_carnetizacion_clave: str | None = None
    modulo_autogestion_clave: str | None = None

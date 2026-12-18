"""Composición del lector de configuración para las vistas del módulo (raíz de composición)."""
from core.domain.exceptions import ConflictError
from core.infrastructure.providers import obtener_lector_configuracion


def configuracion():
    lector = obtener_lector_configuracion()
    if lector is None:
        raise ConflictError("Los parámetros del sistema no están disponibles; intente de nuevo en unos minutos.")
    return lector

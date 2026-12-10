"""Entidad pura del borrador de registro de personal (activo o pasivo)."""
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any

TIPOS_REGISTRO = ('ACTIVO', 'PASIVO')
PASO_MAXIMO = 20


@dataclass(frozen=True)
class BorradorRegistro:
    usuario_cedula: str
    tipo: str
    paso: int
    datos: dict[str, Any] = field(default_factory=dict)
    tipo_nomina_id: int | None = None
    motivo_id: int | None = None
    fecha_vigencia: date | None = None
    version: int = 1
    id: str = ''
    actualizado_en: datetime | None = None

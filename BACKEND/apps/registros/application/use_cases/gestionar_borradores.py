"""Casos de uso de los borradores de registro de personal. Sin Django."""
from datetime import date, datetime, timedelta

from apps.registros.domain.entities.borrador_registro import (
    PASO_MAXIMO,
    TIPOS_REGISTRO,
    BorradorRegistro,
)
from apps.registros.domain.ports.repo_borradores import RepoBorradores
from core.domain.exceptions import ValidationError


def _validar_tipo(tipo: str) -> str:
    valor = (tipo or '').strip().upper()
    if valor not in TIPOS_REGISTRO:
        raise ValidationError('El tipo de registro debe ser ACTIVO o PASIVO.')
    return valor


def obtener_borrador(
    repo: RepoBorradores, usuario_cedula: str, tipo: str,
) -> BorradorRegistro | None:
    return repo.obtener(usuario_cedula, _validar_tipo(tipo))


def guardar_borrador(
    repo: RepoBorradores,
    *,
    usuario_cedula: str,
    tipo: str,
    paso: int,
    datos: dict,
    tipo_nomina_id: int | None = None,
    motivo_id: int | None = None,
    fecha_vigencia: date | None = None,
    version: int = 1,
) -> BorradorRegistro:
    if not usuario_cedula:
        raise ValidationError('El usuario autenticado no tiene un expediente asociado.')
    if not isinstance(datos, dict):
        raise ValidationError('Los datos del borrador deben ser un objeto.')
    if not 0 <= paso <= PASO_MAXIMO:
        raise ValidationError('El paso del borrador no es válido.')
    if version < 1:
        raise ValidationError('La versión del borrador no es válida.')

    return repo.guardar(BorradorRegistro(
        usuario_cedula=str(usuario_cedula),
        tipo=_validar_tipo(tipo),
        paso=paso,
        datos=datos,
        tipo_nomina_id=tipo_nomina_id,
        motivo_id=motivo_id,
        fecha_vigencia=fecha_vigencia,
        version=version,
    ))


def descartar_borrador(repo: RepoBorradores, usuario_cedula: str, tipo: str) -> bool:
    return repo.descartar(usuario_cedula, _validar_tipo(tipo))


def limpiar_borradores_vencidos(
    repo: RepoBorradores, *, dias: int, ahora: datetime,
) -> int:
    if dias < 1:
        raise ValidationError('La vigencia del borrador debe ser de al menos un día.')
    return repo.eliminar_vencidos(ahora - timedelta(days=dias))

"""Mapeo entre el modelo ORM y la entidad de dominio del borrador."""
from apps.registros.domain.entities.borrador_registro import BorradorRegistro
from apps.registros.infrastructure.models.borrador_registro_models import BorradorRegistroModel


def borrador_a_entidad(modelo: BorradorRegistroModel) -> BorradorRegistro:
    return BorradorRegistro(
        id=str(modelo.id),
        usuario_cedula=str(modelo.usuario_cedula),
        tipo=modelo.tipo,
        paso=modelo.paso,
        datos=modelo.datos or {},
        tipo_nomina_id=modelo.tipo_nomina_id,
        motivo_id=modelo.motivo_id,
        fecha_vigencia=modelo.fecha_vigencia,
        version=modelo.version,
        actualizado_en=modelo.updated_at,
    )

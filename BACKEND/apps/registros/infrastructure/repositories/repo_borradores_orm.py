"""Repositorio ORM de borradores de registro."""
from datetime import datetime

from apps.registros.domain.entities.borrador_registro import BorradorRegistro
from apps.registros.infrastructure.mappers.mapper_borrador import borrador_a_entidad
from apps.registros.infrastructure.models.borrador_registro_models import BorradorRegistroModel


class RepoBorradoresORM:
    def obtener(self, usuario_cedula: str, tipo: str) -> BorradorRegistro | None:
        modelo = BorradorRegistroModel.objects.filter(
            usuario_cedula=str(usuario_cedula), tipo=tipo,
        ).first()
        return borrador_a_entidad(modelo) if modelo is not None else None

    def guardar(self, borrador: BorradorRegistro) -> BorradorRegistro:
        modelo, _ = BorradorRegistroModel.objects.update_or_create(
            usuario_cedula=borrador.usuario_cedula,
            tipo=borrador.tipo,
            defaults={
                'paso': borrador.paso,
                'datos': borrador.datos,
                'tipo_nomina_id': borrador.tipo_nomina_id,
                'motivo_id': borrador.motivo_id,
                'fecha_vigencia': borrador.fecha_vigencia,
                'version': borrador.version,
            },
        )
        return borrador_a_entidad(modelo)

    def descartar(self, usuario_cedula: str, tipo: str) -> bool:
        borrados, _ = BorradorRegistroModel.objects.filter(
            usuario_cedula=str(usuario_cedula), tipo=tipo,
        ).delete()
        return borrados > 0

    def eliminar_vencidos(self, limite: datetime) -> int:
        borrados, _ = BorradorRegistroModel.objects.filter(updated_at__lt=limite).delete()
        return borrados

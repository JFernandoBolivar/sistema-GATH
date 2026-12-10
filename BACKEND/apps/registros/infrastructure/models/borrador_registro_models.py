"""Modelo ORM del borrador de registro de personal activo o pasivo."""
from django.db import models

from core.infrastructure.models.base import BaseModel


class BorradorRegistroModel(BaseModel):
    class Tipo(models.TextChoices):
        ACTIVO = 'ACTIVO', 'Activo'
        PASIVO = 'PASIVO', 'Pasivo'

    usuario_cedula = models.CharField(max_length=15, db_index=True)
    tipo = models.CharField(max_length=8, choices=Tipo.choices, db_index=True)
    paso = models.PositiveSmallIntegerField(default=0)
    datos = models.JSONField(default=dict)
    tipo_nomina_id = models.IntegerField(null=True, blank=True)
    motivo_id = models.IntegerField(null=True, blank=True)
    fecha_vigencia = models.DateField(null=True, blank=True)
    version = models.PositiveSmallIntegerField(default=1)

    class Meta:
        db_table = 'registros_borrador'
        verbose_name = 'borrador de registro'
        verbose_name_plural = 'borradores de registro'
        constraints = [
            models.UniqueConstraint(
                fields=['usuario_cedula', 'tipo'], name='registros_borrador_usuario_tipo_unique',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.tipo} · {self.usuario_cedula} · paso {self.paso}'

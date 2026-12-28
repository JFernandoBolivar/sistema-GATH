"""Alertas de jubilación para Bienestar Social (gestión propia, `managed=True`).

Una fila por trabajador, hito y fecha de elegibilidad. `clave_unica` evita
duplicados (también cuando `fecha_elegibilidad` es NULL, caso de los datos
incompletos) y `notificada_en` garantiza que el aviso se emita una sola vez.
"""
from django.db import models

from apps.personal.domain.services.jubilacion import (
    ESTADO_ALERTA_ATENDIDA,
    ESTADO_ALERTA_DESCARTADA,
    ESTADO_ALERTA_PENDIENTE,
    construir_clave_alerta,
)
from core.infrastructure.models.base import BaseModel


class AlertaJubilacionModel(BaseModel):
    ESTADO_PENDIENTE = ESTADO_ALERTA_PENDIENTE
    ESTADO_ATENDIDA = ESTADO_ALERTA_ATENDIDA
    ESTADO_DESCARTADA = ESTADO_ALERTA_DESCARTADA
    ESTADOS = (
        (ESTADO_PENDIENTE, 'Pendiente'),
        (ESTADO_ATENDIDA, 'Atendida'),
        (ESTADO_DESCARTADA, 'Descartada'),
    )

    HITO_ELEGIBLE = 'ELEGIBLE'
    HITO_MESES_1 = 'MESES_1'
    HITO_MESES_2 = 'MESES_2'
    HITO_MESES_3 = 'MESES_3'
    HITO_MESES_6 = 'MESES_6'
    HITO_MESES_12 = 'MESES_12'
    HITO_DATOS_INCOMPLETOS = 'DATOS_INCOMPLETOS'
    HITO_ANTECEDENTES_INCOMPLETOS = 'ANTECEDENTES_INCOMPLETOS'

    empleado = models.ForeignKey(
        'personal.EmployeeModel',
        models.PROTECT,
        db_column='empleadoId',
        related_name='alertas_jubilacion',
    )
    clave_unica = models.CharField(max_length=180, unique=True)
    hito = models.CharField(max_length=30)
    estado = models.CharField(max_length=20, choices=ESTADOS, default=ESTADO_PENDIENTE)
    fecha_elegibilidad = models.DateField(null=True, blank=True)
    motivo = models.TextField(blank=True, default='')
    detalle = models.JSONField(default=dict, blank=True)
    notificada_en = models.DateTimeField(null=True, blank=True)
    atendida_por_cedula = models.CharField(max_length=10, blank=True, default='')
    atendida_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'personal_alerta_jubilacion'
        ordering = ['-created_at']
        verbose_name = 'alerta de jubilación'
        verbose_name_plural = 'alertas de jubilación'
        indexes = [
            models.Index(fields=['estado', 'fecha_elegibilidad']),
            models.Index(fields=['empleado', 'hito']),
        ]

    def __str__(self) -> str:
        return f'{self.empleado_id} · {self.hito} · {self.estado}'

    @staticmethod
    def construir_clave(empleado_id, hito: str, fecha_elegibilidad) -> str:
        return construir_clave_alerta(empleado_id, hito, fecha_elegibilidad)

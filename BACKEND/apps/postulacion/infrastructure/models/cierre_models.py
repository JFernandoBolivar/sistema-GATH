"""Modelos ORM de verificación documental y onboarding del expediente (A7)."""
from django.db import models

from core.infrastructure.models.base import BaseModel


class VerificacionDocumentoModel(BaseModel):
    class Estado(models.TextChoices):
        PENDIENTE = 'PENDIENTE'
        VERIFICADO = 'VERIFICADO'
        RECHAZADO = 'RECHAZADO'
        NO_APLICA = 'NO_APLICA'

    expediente = models.ForeignKey(
        'postulacion.ExpedientePostulacionModel', on_delete=models.CASCADE, related_name='verificaciones_documentos',
    )
    documento_requerido = models.ForeignKey(
        'postulacion.DocumentoRequeridoModel', on_delete=models.PROTECT, related_name='verificaciones',
    )
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.PENDIENTE)
    observaciones = models.TextField(blank=True, default='')
    verificado_por = models.CharField(max_length=15, blank=True, default='')
    verificado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'postulacion_verificacion_documento'
        ordering = ['created_at']
        verbose_name = 'verificación de documento'
        verbose_name_plural = 'verificaciones de documentos'
        constraints = [
            models.UniqueConstraint(
                fields=['expediente', 'documento_requerido'], name='postul_verificacion_documento_uniq',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.expediente_id} · {self.documento_requerido_id} ({self.estado})'


class TareaIncorporacionModel(BaseModel):
    class Estado(models.TextChoices):
        PENDIENTE = 'PENDIENTE'
        EN_PROCESO = 'EN_PROCESO'
        COMPLETADA = 'COMPLETADA'

    expediente = models.ForeignKey(
        'postulacion.ExpedientePostulacionModel', on_delete=models.CASCADE, related_name='tareas_incorporacion',
    )
    titulo = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True, default='')
    responsable = models.CharField(max_length=150, blank=True, default='')
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.PENDIENTE, db_index=True)
    evidencia = models.TextField(blank=True, default='')
    orden = models.PositiveSmallIntegerField(default=0)
    fecha_limite = models.DateField(null=True, blank=True)
    completada_por = models.CharField(max_length=15, blank=True, default='')
    completada_en = models.DateTimeField(null=True, blank=True)
    # Cédula del trabajador contratado: permite ver el onboarding desde la ficha del empleado.
    empleado_cedula = models.CharField(max_length=15, blank=True, default='', db_index=True)

    class Meta:
        db_table = 'postulacion_tarea_incorporacion'
        ordering = ['orden', 'created_at']
        verbose_name = 'tarea de incorporación'
        verbose_name_plural = 'tareas de incorporación'

    def __str__(self) -> str:
        return f'{self.titulo} ({self.estado})'


class ExcepcionDocumentalModel(BaseModel):
    """Excepción auditada para contratar con documentos obligatorios pendientes (decisión aprobada A7)."""

    class Estado(models.TextChoices):
        SOLICITADA = 'SOLICITADA'
        VIGENTE = 'VIGENTE'
        RECHAZADA = 'RECHAZADA'
        REVOCADA = 'REVOCADA'

    expediente = models.ForeignKey(
        'postulacion.ExpedientePostulacionModel', on_delete=models.CASCADE, related_name='excepciones_documentales',
    )
    motivo = models.TextField()
    autoridad = models.CharField(max_length=200)
    referencia = models.CharField(max_length=200)
    # Ids (UUID en texto) de los DocumentoRequeridoModel cubiertos por la excepción. Solo esos, nunca todos.
    documentos = models.JSONField(default=list, blank=True)
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.SOLICITADA, db_index=True)
    solicitada_por = models.CharField(max_length=15, blank=True, default='')
    solicitada_en = models.DateTimeField(null=True, blank=True)
    autorizada_por = models.CharField(max_length=15, blank=True, default='')
    autorizada_en = models.DateTimeField(null=True, blank=True)
    aprobacion_juridica = models.BooleanField(default=False)
    referencia_juridica = models.CharField(max_length=200, blank=True, default='')
    revocada_por = models.CharField(max_length=15, blank=True, default='')
    revocada_en = models.DateTimeField(null=True, blank=True)
    motivo_revocacion = models.TextField(blank=True, default='')

    class Meta:
        db_table = 'postulacion_excepcion_documental'
        ordering = ['-solicitada_en', '-created_at']
        verbose_name = 'excepción documental'
        verbose_name_plural = 'excepciones documentales'

    def __str__(self) -> str:
        return f'{self.expediente_id} · {self.estado} ({len(self.documentos or [])} documento(s))'

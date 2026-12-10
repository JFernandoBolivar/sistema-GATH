"""
Modelos ORM de los procesos de actualización iniciados por RRHH (PLAN_PROCESOS_ACTUALIZACION).

Un proceso define el alcance, los campos exigidos, la ventana y las prórrogas. Al abrirse
materializa una `SolicitudActualizacionModel` HABILITADA por trabajador (ver el caso de uso
`abrir_proceso`), de modo que la bandeja y la revisión no cambian.
"""
from django.db import models

from core.infrastructure.models.base import BaseModel


class ProcesoActualizacionModel(BaseModel):
    class Estado(models.TextChoices):
        BORRADOR = 'BORRADOR'
        ABIERTO = 'ABIERTO'
        CERRADO = 'CERRADO'
        ANULADO = 'ANULADO'

    nombre = models.CharField(max_length=160)
    descripcion = models.TextField(blank=True, default='')
    estado = models.CharField(max_length=10, choices=Estado.choices, default=Estado.BORRADOR, db_index=True)
    fecha_apertura = models.DateTimeField()
    fecha_cierre = models.DateTimeField()
    fecha_cierre_real = models.DateTimeField(null=True, blank=True)
    # Criterios del alcance: {todos, direcciones, dependencias, coordinaciones, cedulas, solo_incompletos}.
    alcance = models.JSONField(default=dict)
    secciones = models.JSONField(default=list, blank=True)
    campos = models.JSONField(default=list, blank=True)
    obligatorio = models.BooleanField(default=True)
    # Días antes del cierre en que se recuerda al pendiente (vacío = sin recordatorios).
    dias_recordatorio = models.JSONField(default=list, blank=True)
    # Parametrización de correo por evento. Opt-in: por defecto solo hay aviso interno.
    notificar_al_abrir = models.BooleanField(default=False)
    notificar_recordatorios = models.BooleanField(default=False)
    notificar_prorrogas = models.BooleanField(default=False)
    notificar_al_cerrar = models.BooleanField(default=False)
    total_alcance = models.PositiveIntegerField(default=0)
    creado_por = models.CharField(max_length=15, blank=True, default='')
    abierto_por = models.CharField(max_length=15, blank=True, default='')
    cerrado_por = models.CharField(max_length=15, blank=True, default='')
    anulado_por = models.CharField(max_length=15, blank=True, default='')
    motivo_anulacion = models.TextField(blank=True, default='')
    fecha_anulacion = models.DateTimeField(null=True, blank=True)
    version = models.PositiveIntegerField(default=1)

    class Meta:
        db_table = 'autogestion_proceso_actualizacion'
        ordering = ['-fecha_apertura', '-created_at']
        indexes = [models.Index(fields=['estado', 'fecha_cierre'], name='ag_proc_estado_cierre_idx')]

    def __str__(self) -> str:
        return f'Proceso({self.nombre}, {self.estado})'


class ProrrogaProcesoActualizacionModel(BaseModel):
    """Inmutable. `cedula` vacía = prórroga general (todo el proceso)."""

    proceso = models.ForeignKey(
        ProcesoActualizacionModel, on_delete=models.PROTECT, related_name='prorrogas',
    )
    cedula = models.CharField(max_length=15, blank=True, default='', db_index=True)
    nueva_fecha_limite = models.DateTimeField()
    motivo = models.TextField()
    concedida_por = models.CharField(max_length=15)
    reemplazada_por = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.PROTECT, related_name='reemplaza_a',
    )
    reemplazada_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'autogestion_prorroga_proceso'
        ordering = ['-nueva_fecha_limite', '-created_at']

    def __str__(self) -> str:
        return f'Prórroga({self.cedula or "general"} hasta {self.nueva_fecha_limite:%Y-%m-%d})'

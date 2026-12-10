"""Modelos ORM (managed=True) de períodos de captación, cargos y requisitos (A2/A3)."""
from django.db import models
from django.db.models import Q

from core.infrastructure.models.base import BaseModel


class PeriodoCaptacionModel(BaseModel):
    class Estado(models.TextChoices):
        BORRADOR = 'BORRADOR'
        ABIERTO = 'ABIERTO'
        CERRADO = 'CERRADO'

    nombre = models.CharField(max_length=160)
    descripcion = models.TextField(blank=True, default='')
    fecha_apertura = models.DateTimeField()
    fecha_cierre = models.DateTimeField()
    estado = models.CharField(max_length=10, choices=Estado.choices, default=Estado.BORRADOR, db_index=True)
    permite_alternativas = models.BooleanField(default=False)
    # Si el postulante puede elegir su cargo/alternativas en la Ventana 1. Por defecto, Captación asigna.
    permite_postulante_elegir = models.BooleanField(default=False)
    # Si el postulante elige, se le exige un cargo principal antes de enviar (configurable por período).
    exigir_cargo_principal = models.BooleanField(default=True)
    max_alternativas = models.PositiveSmallIntegerField(default=0)
    # Bloques opcionales de la Ventana 1: OCULTO / OPCIONAL / OBLIGATORIO por bloque.
    bloques_ventana1 = models.JSONField(default=dict, blank=True)
    snapshot = models.JSONField(default=dict, blank=True)
    creado_por = models.CharField(max_length=15, blank=True, default='')
    abierto_por = models.CharField(max_length=15, blank=True, default='')
    cerrado_por = models.CharField(max_length=15, blank=True, default='')
    fecha_cierre_real = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'postulacion_periodo'
        ordering = ['-fecha_apertura', '-created_at']
        verbose_name = 'período de captación'
        verbose_name_plural = 'períodos de captación'
        indexes = [models.Index(fields=['estado', 'fecha_cierre'], name='postul_periodo_estado_idx')]

    def __str__(self) -> str:
        return f'{self.nombre} ({self.estado})'


class PuestoConvocadoModel(BaseModel):
    periodo = models.ForeignKey(PeriodoCaptacionModel, on_delete=models.PROTECT, related_name='puestos')
    titulo = models.CharField(max_length=200)
    codigo = models.CharField(max_length=50, blank=True, default='')
    # Ids de catálogos heredados, SIN FK dura (igual que la propuesta del expediente).
    cargo_id = models.PositiveIntegerField(null=True, blank=True)
    cargo_especifico_id = models.PositiveIntegerField(null=True, blank=True)
    tipo_nomina_id = models.PositiveIntegerField(null=True, blank=True)
    direccion_general_id = models.PositiveIntegerField(null=True, blank=True)
    direccion_linea_id = models.PositiveIntegerField(null=True, blank=True)
    coordinacion_id = models.PositiveIntegerField(null=True, blank=True)
    dependencia_id = models.PositiveIntegerField(null=True, blank=True)
    plazas = models.PositiveSmallIntegerField(default=1)
    ubicacion = models.CharField(max_length=200, blank=True, default='')
    modalidad = models.CharField(max_length=80, blank=True, default='')
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = 'postulacion_puesto_convocado'
        ordering = ['titulo', 'codigo']
        verbose_name = 'puesto convocado'
        verbose_name_plural = 'puestos convocados'

    def __str__(self) -> str:
        return f'{self.titulo} ({self.plazas} plaza(s))'


class RequisitoCargoModel(BaseModel):
    class Categoria(models.TextChoices):
        LEGAL = 'LEGAL'
        INSTITUCIONAL = 'INSTITUCIONAL'
        DESEABLE = 'DESEABLE'
        INFORMATIVO = 'INFORMATIVO'

    puesto = models.ForeignKey(PuestoConvocadoModel, on_delete=models.CASCADE, related_name='requisitos')
    categoria = models.CharField(max_length=15, choices=Categoria.choices, default=Categoria.DESEABLE, db_index=True)
    campo = models.CharField(max_length=80)
    operador = models.CharField(max_length=40, default='TIENE')
    valor = models.CharField(max_length=200, blank=True, default='')
    descripcion = models.CharField(max_length=300)
    justificacion = models.TextField(blank=True, default='')
    orden = models.PositiveSmallIntegerField(default=0)
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = 'postulacion_requisito_cargo'
        ordering = ['orden', 'created_at']
        verbose_name = 'requisito de cargo'
        verbose_name_plural = 'requisitos de cargo'

    def __str__(self) -> str:
        return f'{self.categoria}: {self.descripcion}'


class DocumentoRequeridoModel(BaseModel):
    class Etapa(models.TextChoices):
        POSTULACION = 'POSTULACION'
        VERIFICACION = 'VERIFICACION'
        ONBOARDING = 'ONBOARDING'
    periodo = models.ForeignKey(PeriodoCaptacionModel, on_delete=models.CASCADE, related_name='documentos')
    puesto = models.ForeignKey(
        PuestoConvocadoModel, on_delete=models.CASCADE, null=True, blank=True, related_name='documentos',
    )
    tipo = models.CharField(max_length=60)
    nombre = models.CharField(max_length=160)
    obligatorio = models.BooleanField(default=False)
    etapa = models.CharField(max_length=15, choices=Etapa.choices, default=Etapa.POSTULACION)
    formatos = models.CharField(max_length=120, blank=True, default='PDF')
    tamano_max = models.PositiveIntegerField(default=0)
    activo = models.BooleanField(default=True)
    requiere_juridica = models.BooleanField(default=False)

    class Meta:
        db_table = 'postulacion_documento_requerido'
        ordering = ['etapa', 'nombre']
        verbose_name = 'documento requerido'
        verbose_name_plural = 'documentos requeridos'

    def __str__(self) -> str:
        return self.nombre


class PostulacionCargoModel(BaseModel):
    """Postulación de un expediente a un cargo convocado (A4). Varias por expediente."""

    class Prioridad(models.TextChoices):
        PRINCIPAL = 'PRINCIPAL'
        ALTERNATIVA = 'ALTERNATIVA'
        REASIGNADA = 'REASIGNADA'

    class Estado(models.TextChoices):
        ACTIVA = 'ACTIVA'
        REASIGNADA = 'REASIGNADA'

    class Elegibilidad(models.TextChoices):
        PENDIENTE = 'PENDIENTE'
        CUMPLE = 'CUMPLE'
        NO_CUMPLE = 'NO_CUMPLE'
        NO_EVALUABLE = 'NO_EVALUABLE'

    expediente = models.ForeignKey(
        'postulacion.ExpedientePostulacionModel', on_delete=models.CASCADE, related_name='postulaciones_cargo',
    )
    puesto = models.ForeignKey(PuestoConvocadoModel, on_delete=models.PROTECT, related_name='postulaciones')
    prioridad = models.CharField(max_length=15, choices=Prioridad.choices, default=Prioridad.ALTERNATIVA)
    estado = models.CharField(max_length=15, choices=Estado.choices, default=Estado.ACTIVA, db_index=True)
    elegibilidad = models.CharField(max_length=15, choices=Elegibilidad.choices, default=Elegibilidad.PENDIENTE)
    # A6: resultado del semáforo automático al momento de evaluar (no reemplaza la elegibilidad manual).
    resultado_sugerido = models.CharField(max_length=15, default='NO_EVALUABLE')
    evaluacion = models.JSONField(default=dict, blank=True)
    evaluacion_calculada_en = models.DateTimeField(null=True, blank=True)
    observaciones = models.TextField(blank=True, default='')
    motivo = models.TextField(blank=True, default='')
    puesto_snapshot = models.JSONField(default=dict, blank=True)
    evaluado_por = models.CharField(max_length=15, blank=True, default='')
    evaluado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'postulacion_cargo'
        ordering = ['prioridad', 'created_at']
        verbose_name = 'postulación a cargo'
        verbose_name_plural = 'postulaciones a cargos'
        constraints = [
            models.UniqueConstraint(
                fields=['expediente'], condition=Q(estado='ACTIVA', prioridad='PRINCIPAL'),
                name='postul_un_principal_activo',
            ),
            models.UniqueConstraint(
                fields=['expediente', 'puesto'], condition=Q(estado='ACTIVA'),
                name='postul_un_puesto_activo',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.expediente_id} -> {self.puesto_id} ({self.prioridad})'

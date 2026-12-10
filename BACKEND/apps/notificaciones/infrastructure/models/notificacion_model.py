"""
Notificación en el sistema (campana/bandeja) — tabla NUEVA managed=True (PLAN_PRIORIDAD §2.3).

La cédula se guarda como texto (sin FK dura a la tabla legada), igual que el resto de módulos nuevos.
"""
from django.db import models

from core.infrastructure.models.base import BaseModel


class NotificacionModel(BaseModel):
    destinatario_cedula = models.CharField(max_length=20)
    tipo = models.CharField(max_length=60)
    titulo = models.CharField(max_length=200)
    mensaje = models.TextField()
    enlace = models.CharField(max_length=300, blank=True, default='')  # ruta interna relativa
    ref_tipo = models.CharField(max_length=40, blank=True, default='')
    ref_id = models.CharField(max_length=64, blank=True, default='')
    # Bandeja (módulo) en que se muestra; se fija en el origen. Las filas previas son del trabajador.
    modulo = models.CharField(max_length=30, default='autogestion')
    # Bandeja compartida (H-4): `grupo` agrupa las copias de un aviso enviado por permiso; al actuar
    # alguien sobre el expediente, todas las copias quedan atendidas por esa persona.
    grupo = models.CharField(max_length=32, blank=True, default='')
    # Gestión de la bandeja (marcar como atendida). Columnas presentes en la BD institucional.
    atendida = models.BooleanField(default=False)
    atendida_por_cedula = models.CharField(max_length=20, blank=True, default='')
    atendida_por_nombre = models.CharField(max_length=200, blank=True, default='')
    fecha_atendida = models.DateTimeField(null=True, blank=True)
    leida = models.BooleanField(default=False)
    fecha_lectura = models.DateTimeField(null=True, blank=True)
    # Dedupe por destinatario: el mismo hecho no genera dos avisos (nulo = sin dedupe).
    clave_unica = models.CharField(max_length=160, null=True, blank=True)

    class Meta:
        db_table = 'notificaciones_notificacion'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['destinatario_cedula', 'leida', '-created_at'], name='notif_dest_leida_idx'),
            models.Index(fields=['destinatario_cedula', 'modulo', 'leida', '-created_at'], name='notif_dest_mod_leida_idx'),
            models.Index(fields=['ref_tipo', 'ref_id'], name='notif_ref_idx'),
            models.Index(fields=['ref_tipo', 'ref_id', 'atendida'], name='notif_ref_atendida_idx'),
            models.Index(fields=['grupo'], name='notif_grupo_idx'),
        ]
        constraints = [
            models.UniqueConstraint(fields=['destinatario_cedula', 'clave_unica'], name='notif_dest_clave_unica'),
        ]

    def __str__(self) -> str:
        return f'Notificacion({self.destinatario_cedula}, {self.tipo})'

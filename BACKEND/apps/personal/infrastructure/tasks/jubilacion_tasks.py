"""Tarea diaria de alertas de jubilación para Bienestar Social."""
import logging
from datetime import date

from celery import shared_task
from django.db import transaction

from apps.personal.application.use_cases.gestionar_jubilaciones import (
    alertas_habilitadas,
    avisar_datos_incompletos,
    criterios_desde_configuracion,
    notificar_por_correo,
    sincronizar_alertas,
)
from apps.personal.infrastructure.repositories.repo_jubilacion_orm import RepoJubilacionORM
from core.infrastructure.providers import obtener_lector_configuracion, obtener_notificador

logger = logging.getLogger('gath.tasks')


@shared_task(name='personal.alertar_jubilaciones', acks_late=True)
def alertar_jubilaciones_tarea() -> dict:
    """Evalúa a los activos, guarda las alertas y avisa una sola vez a Bienestar."""
    lector = obtener_lector_configuracion()
    if lector is None:
        logger.warning('personal.alertar_jubilaciones: sin lector de configuración')
        return {'creadas': 0, 'notificadas': 0}
    if not alertas_habilitadas(lector):
        return {'creadas': 0, 'notificadas': 0}
    criterios = criterios_desde_configuracion(lector)
    with transaction.atomic():
        resumen = sincronizar_alertas(
            RepoJubilacionORM(), criterios, corte=date.today(),
            notificador=obtener_notificador(),
            enviar_correo=notificar_por_correo(lector),
            notificar_incompletos=avisar_datos_incompletos(lector),
        )
    logger.info(
        'personal.alertar_jubilaciones: %s alerta(s) creada(s), %s notificada(s)',
        resumen['creadas'], resumen['notificadas'],
    )
    return resumen

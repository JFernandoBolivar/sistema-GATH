"""Tarea periódica que elimina los borradores de registro vencidos."""
import logging

from celery import shared_task
from django.utils import timezone

from apps.registros.application.use_cases.gestionar_borradores import (
    limpiar_borradores_vencidos,
)
from apps.registros.infrastructure.parametros import dias_vigencia
from apps.registros.infrastructure.repositories.repo_borradores_orm import RepoBorradoresORM

logger = logging.getLogger(__name__)


@shared_task(name='registros.limpiar_borradores_vencidos')
def limpiar_borradores_vencidos_tarea():
    dias = dias_vigencia()
    eliminados = limpiar_borradores_vencidos(
        RepoBorradoresORM(), dias=dias, ahora=timezone.now(),
    )
    logger.info('Borradores de registro eliminados: %s (vigencia %s días)', eliminados, dias)
    return {'eliminados': eliminados, 'dias': dias}

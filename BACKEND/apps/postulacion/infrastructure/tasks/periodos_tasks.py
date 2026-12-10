"""Tarea periódica: cierre automático de períodos de captación vencidos (A2). Idempotente."""
import logging
from datetime import datetime, timezone

from celery import shared_task

from apps.postulacion.application.use_cases.periodos import cerrar_periodos_vencidos
from apps.postulacion.infrastructure.repositories.repo_periodos_orm import RepoPeriodosCaptacionORM

logger = logging.getLogger('gath.tasks')


@shared_task(name='postulacion.cerrar_periodos_vencidos', acks_late=True)
def cerrar_periodos_vencidos_tarea() -> dict:
    cerrados = cerrar_periodos_vencidos(RepoPeriodosCaptacionORM(), ahora=datetime.now(timezone.utc))
    logger.info('postulacion.cerrar_periodos_vencidos: %s período(s) cerrado(s)', cerrados)
    return {'cerrados': cerrados}

"""
Tareas periódicas (celery beat) de los procesos de actualización iniciados por RRHH.

- abrir los procesos programados cuya fecha de apertura llegó;
- cerrar los vencidos (expira las solicitudes no enviadas sin prórroga);
- recordar a los pendientes N días antes del cierre.
Idempotentes: abrir/cerrar solo actúa sobre el estado que corresponde y los recordatorios
se deduplican por (proceso, N, cédula) en el notificador.
"""
import logging
from datetime import datetime, timezone

from celery import shared_task
from django.db import transaction

from apps.autogestion.application.use_cases.procesos_actualizacion import (
    abrir_procesos_programados,
    cerrar_procesos_vencidos,
    conciliar_alcance_procesos,
    enviar_recordatorios,
)
from apps.autogestion.infrastructure.repositories.lector_alcance_trabajadores_orm import (
    LectorAlcanceTrabajadoresORM,
)
from apps.autogestion.infrastructure.repositories.repo_procesos_actualizacion_orm import (
    RepoProcesosActualizacionORM,
)
from apps.autogestion.infrastructure.repositories.repo_solicitudes_orm import RepoSolicitudesORM
from apps.autogestion.infrastructure.signals import PublicadorSenales
from core.infrastructure.providers import obtener_notificador

logger = logging.getLogger('gath.tasks')


@shared_task(name='autogestion.abrir_procesos_programados', acks_late=True)
def abrir_procesos_programados_tarea() -> int:
    with transaction.atomic():
        total = abrir_procesos_programados(
            RepoProcesosActualizacionORM(), RepoSolicitudesORM(), LectorAlcanceTrabajadoresORM(),
            PublicadorSenales(), ahora=datetime.now(timezone.utc),
        )
    logger.info('autogestion.abrir_procesos_programados: %s proceso(s) abierto(s)', total)
    return total


@shared_task(name='autogestion.cerrar_procesos_vencidos', acks_late=True)
def cerrar_procesos_vencidos_tarea() -> int:
    with transaction.atomic():
        total = cerrar_procesos_vencidos(
            RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
            ahora=datetime.now(timezone.utc),
        )
    logger.info('autogestion.cerrar_procesos_vencidos: %s proceso(s) cerrado(s)', total)
    return total


@shared_task(name='autogestion.recordar_procesos', acks_late=True)
def recordar_procesos_tarea() -> int:
    with transaction.atomic():
        total = enviar_recordatorios(
            RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
            ahora=datetime.now(timezone.utc),
        )
    logger.info('autogestion.recordar_procesos: %s recordatorio(s) solicitado(s)', total)
    return total


@shared_task(name='autogestion.conciliar_alcance_procesos', acks_late=True)
def conciliar_alcance_procesos_tarea() -> int:
    """Diaria: incorpora a quienes entraron al alcance después de abrir el proceso."""
    with transaction.atomic():
        total = conciliar_alcance_procesos(
            RepoProcesosActualizacionORM(), RepoSolicitudesORM(), LectorAlcanceTrabajadoresORM(),
            PublicadorSenales(), ahora=datetime.now(timezone.utc),
        )
    logger.info('autogestion.conciliar_alcance_procesos: %s trabajador(es) incorporado(s)', total)
    return total


@shared_task(name='autogestion.notificar_evento_proceso')
def notificar_evento_proceso_lote(tipo: str, proceso_id: str, cedulas: list[str], detalle: dict) -> int:
    """Crea las notificaciones internas/correo de un evento masivo de proceso, por lotes."""
    from apps.autogestion.domain.events import EventoAutogestion, TipoEvento
    from apps.autogestion.domain.services.notificaciones_eventos import solicitudes_de_evento

    notificador = obtener_notificador()
    if notificador is None:
        logger.warning('sin Notificador registrado: no se notifica el proceso %s', proceso_id)
        return 0
    total = 0
    for cedula in cedulas:
        evento = EventoAutogestion(
            TipoEvento(tipo), '', cedula, '', detalle, proceso_id=proceso_id,
        )
        for solicitud in solicitudes_de_evento(evento, False):
            notificador.notificar(solicitud)
            total += 1
    return total

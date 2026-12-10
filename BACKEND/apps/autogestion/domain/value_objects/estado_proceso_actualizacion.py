"""
Estado del proceso de actualización iniciado por RRHH (PLAN_PROCESOS_ACTUALIZACION).

    BORRADOR -> ABIERTO -> CERRADO

Un proceso CERRADO o ANULADO no se reabre: para una nueva campaña se crea otro proceso.
«Anulado» es el cierre anticipado con motivo conservando el historial (a diferencia del
borrado, que solo aplica a BORRADOR). Las prórrogas no cambian el estado del proceso;
extienden la ventana efectiva.
"""
from enum import Enum

from core.domain.exceptions import ConflictError


class EstadoProcesoActualizacion(str, Enum):
    BORRADOR = 'BORRADOR'
    ABIERTO = 'ABIERTO'
    CERRADO = 'CERRADO'
    ANULADO = 'ANULADO'


TRANSICIONES: dict[EstadoProcesoActualizacion, frozenset[EstadoProcesoActualizacion]] = {
    EstadoProcesoActualizacion.BORRADOR: frozenset({EstadoProcesoActualizacion.ABIERTO}),
    EstadoProcesoActualizacion.ABIERTO: frozenset({
        EstadoProcesoActualizacion.CERRADO, EstadoProcesoActualizacion.ANULADO,
    }),
    EstadoProcesoActualizacion.CERRADO: frozenset(),
    EstadoProcesoActualizacion.ANULADO: frozenset(),
}


def validar_transicion_proceso(origen: EstadoProcesoActualizacion, destino: EstadoProcesoActualizacion) -> None:
    if destino not in TRANSICIONES[origen]:
        raise ConflictError(
            f"Transición no permitida: el proceso está {origen.value} y no puede pasar a {destino.value}."
        )

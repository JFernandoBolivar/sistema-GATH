"""
Puertos de persistencia de los procesos de actualización iniciados por RRHH.
"""
from datetime import datetime
from typing import Protocol

from apps.autogestion.domain.entities.proceso_actualizacion import (
    ProrrogaProcesoActualizacion,
    ProcesoActualizacion,
)


class RepoProcesosActualizacion(Protocol):
    def crear(self, proceso: ProcesoActualizacion) -> ProcesoActualizacion: ...

    def obtener(self, proceso_id: str, bloquear: bool = False) -> ProcesoActualizacion | None: ...

    def guardar(self, proceso: ProcesoActualizacion, version_esperada: int) -> ProcesoActualizacion:
        """Bloqueo optimista: `ConflictError` si la versión almacenada difiere. Incrementa `version`."""
        ...

    def listar(
        self, estado: str | None, limite: int, desplazamiento: int, texto: str | None = None,
    ) -> tuple[list[ProcesoActualizacion], int]: ...

    def listar_abiertos(self) -> list[ProcesoActualizacion]: ...

    def listar_abiertos_vencidos(self, ahora: datetime) -> list[ProcesoActualizacion]: ...

    def listar_borradores_programados(self, ahora: datetime) -> list[ProcesoActualizacion]:
        """BORRADOR cuya fecha de apertura ya llegó (apertura programada por beat)."""
        ...

    def agregar_prorroga(self, prorroga: ProrrogaProcesoActualizacion) -> ProrrogaProcesoActualizacion: ...

    def obtener_prorroga(self, prorroga_id: str) -> ProrrogaProcesoActualizacion | None: ...

    def marcar_prorroga_reemplazada(
        self, prorroga_id: str, reemplazada_por: str, ahora: datetime,
    ) -> None: ...

    def listar_prorrogas(self, proceso_id: str) -> list[ProrrogaProcesoActualizacion]: ...

    def eliminar(self, proceso_id: str) -> None:
        """Borra un proceso BORRADOR (el caso de uso valida el estado antes de llamar)."""
        ...


class LectorAlcanceTrabajadores(Protocol):
    def cedulas_en_alcance(self, alcance) -> list[str]:
        """Cédulas ACTIVAS que cumplen los criterios, sin duplicados."""
        ...

    def catalogo_unidades(self) -> dict:
        """Dependencias, direcciones generales y coordinaciones para el selector de alcance."""
        ...

    def buscar_trabajadores(
        self, *, texto: str = '', condiciones=(), cedulas=(), limite: int = 20,
    ) -> list[dict]:
        """Trabajadores reales por cédula/nombre, filtrados por condición y cédulas."""
        ...

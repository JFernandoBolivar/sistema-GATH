"""Puerto del repositorio de borradores de registro."""
from datetime import datetime
from typing import Protocol

from apps.registros.domain.entities.borrador_registro import BorradorRegistro


class RepoBorradores(Protocol):
    def obtener(self, usuario_cedula: str, tipo: str) -> BorradorRegistro | None:
        """Borrador vigente del usuario para el tipo indicado, si existe."""

    def guardar(self, borrador: BorradorRegistro) -> BorradorRegistro:
        """Crea o reemplaza el borrador único (usuario, tipo)."""

    def descartar(self, usuario_cedula: str, tipo: str) -> bool:
        """Elimina el borrador; devuelve si existía."""

    def eliminar_vencidos(self, limite: datetime) -> int:
        """Elimina los borradores actualizados antes de `limite`."""

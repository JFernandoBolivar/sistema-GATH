"""Lectura tolerante de la vigencia configurable de los borradores."""
from apps.configuracion.infrastructure.repositories.repo_parametros_orm import RepoParametrosORM
from core.domain.configuracion import CLAVE_REGISTRO_BORRADOR_DIAS

DIAS_POR_DEFECTO = 3
DIAS_MINIMO = 1
DIAS_MAXIMO = 30


def dias_vigencia() -> int:
    parametro = RepoParametrosORM().obtener(CLAVE_REGISTRO_BORRADOR_DIAS)
    crudo = parametro.valor if parametro is not None else str(DIAS_POR_DEFECTO)
    try:
        return max(DIAS_MINIMO, min(DIAS_MAXIMO, int(crudo)))
    except (TypeError, ValueError):
        return DIAS_POR_DEFECTO

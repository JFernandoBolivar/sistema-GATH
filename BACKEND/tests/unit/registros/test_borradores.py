"""Casos de uso de borradores de registro, con repositorio en memoria."""
from datetime import date, datetime, timedelta, timezone

import pytest

from apps.registros.application.use_cases.gestionar_borradores import (
    descartar_borrador,
    guardar_borrador,
    limpiar_borradores_vencidos,
    obtener_borrador,
)
from apps.registros.domain.entities.borrador_registro import BorradorRegistro
from core.domain.exceptions import ValidationError

AHORA = datetime(2026, 12, 8, 10, 0, tzinfo=timezone.utc)


class RepoMem:
    def __init__(self):
        self.items: dict[tuple[str, str], BorradorRegistro] = {}

    def obtener(self, usuario_cedula, tipo):
        return self.items.get((usuario_cedula, tipo))

    def guardar(self, borrador):
        guardado = BorradorRegistro(
            **{**borrador.__dict__, 'actualizado_en': AHORA},
        )
        self.items[(borrador.usuario_cedula, borrador.tipo)] = guardado
        return guardado

    def descartar(self, usuario_cedula, tipo):
        return self.items.pop((usuario_cedula, tipo), None) is not None

    def eliminar_vencidos(self, limite):
        vencidos = [clave for clave, b in self.items.items() if (b.actualizado_en or AHORA) < limite]
        for clave in vencidos:
            self.items.pop(clave)
        return len(vencidos)


def test_guardar_obtener_y_reemplazar_el_borrador():
    repo = RepoMem()
    assert obtener_borrador(repo, '123', 'activo') is None
    creado = guardar_borrador(
        repo, usuario_cedula='123', tipo='activo', paso=1,
        datos={'nombres': 'Ana'}, version=1,
    )
    assert creado.tipo == 'ACTIVO' and creado.paso == 1
    guardar_borrador(
        repo, usuario_cedula='123', tipo='ACTIVO', paso=3,
        datos={'nombres': 'Ana', 'apellidos': 'Pérez'},
        tipo_nomina_id=4, motivo_id=2, fecha_vigencia=date(2026, 12, 1), version=1,
    )
    actual = obtener_borrador(repo, '123', 'ACTIVO')
    assert actual.paso == 3 and actual.datos['apellidos'] == 'Pérez'
    assert actual.tipo_nomina_id == 4 and actual.fecha_vigencia == date(2026, 12, 1)
    assert len(repo.items) == 1


def test_validaciones_de_tipo_paso_y_datos():
    repo = RepoMem()
    with pytest.raises(ValidationError, match='ACTIVO o PASIVO'):
        guardar_borrador(repo, usuario_cedula='123', tipo='OTRO', paso=0, datos={})
    with pytest.raises(ValidationError, match='paso'):
        guardar_borrador(repo, usuario_cedula='123', tipo='ACTIVO', paso=21, datos={})
    with pytest.raises(ValidationError, match='objeto'):
        guardar_borrador(repo, usuario_cedula='123', tipo='ACTIVO', paso=0, datos=[])
    with pytest.raises(ValidationError, match='expediente'):
        guardar_borrador(repo, usuario_cedula='', tipo='ACTIVO', paso=0, datos={})


def test_descartar_y_limpiar_vencidos():
    repo = RepoMem()
    guardar_borrador(repo, usuario_cedula='123', tipo='ACTIVO', paso=0, datos={'a': 1})
    guardar_borrador(repo, usuario_cedula='456', tipo='PASIVO', paso=0, datos={'b': 2})
    assert descartar_borrador(repo, '123', 'ACTIVO') is True
    assert descartar_borrador(repo, '123', 'ACTIVO') is False
    assert limpiar_borradores_vencidos(
        repo, dias=3, ahora=AHORA + timedelta(days=4),
    ) == 1
    assert obtener_borrador(repo, '456', 'PASIVO') is None
    with pytest.raises(ValidationError, match='un día'):
        limpiar_borradores_vencidos(repo, dias=0, ahora=AHORA)

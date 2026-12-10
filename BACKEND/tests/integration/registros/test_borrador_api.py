"""Integración del borrador de registro: permisos, aislamiento y persistencia."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.configuracion.infrastructure.models.parametro_model import ParametroSistemaModel
from apps.registros.infrastructure.models.borrador_registro_models import BorradorRegistroModel

BASE = '/api/v1/registros/borrador'


class Usuario:
    is_authenticated = True
    is_active = True

    def __init__(self, cedula, permisos):
        self.cedula_id = cedula
        self.pk = hash(cedula) % 100000
        self.id = self.pk
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


def cliente(cedula, permisos):
    client = APIClient()
    client.force_authenticate(user=Usuario(cedula, permisos))
    return client


@pytest.fixture
def admin_activos():
    return cliente('10000001', {'personal.crear'})


@pytest.fixture
def admin_pasivos():
    return cliente('10000002', {'pasivos.crear'})


def cuerpo(respuesta):
    return respuesta.json()['data']


@pytest.mark.django_db
def test_guardar_obtener_y_descartar_borrador(admin_activos):
    assert admin_activos.get(f'{BASE}/ACTIVO/').status_code == 200
    assert cuerpo(admin_activos.get(f'{BASE}/ACTIVO/')) is None

    r = admin_activos.put(f'{BASE}/ACTIVO/', {
        'paso': 2,
        'datos': {'nombres': 'Ana', 'fecha_nacimiento': '1990-05-01T00:00:00.000Z'},
        'version': 1,
    }, format='json')
    assert r.status_code == 200, r.content
    guardado = cuerpo(r)
    assert guardado['paso'] == 2 and guardado['datos']['nombres'] == 'Ana'
    assert guardado['dias_vigencia'] == 3 and guardado['expira_en']

    obtenido = cuerpo(admin_activos.get(f'{BASE}/ACTIVO/'))
    assert obtenido['id'] == guardado['id']
    assert BorradorRegistroModel.objects.count() == 1

    borrado = admin_activos.delete(f'{BASE}/ACTIVO/')
    assert borrado.status_code == 200 and cuerpo(borrado)['descartado'] is True
    assert BorradorRegistroModel.objects.count() == 0


@pytest.mark.django_db
def test_borrador_de_pasivo_incluye_datos_de_pension(admin_pasivos):
    r = admin_pasivos.put(f'{BASE}/PASIVO/', {
        'paso': 0,
        'datos': {'nombres': 'Luis'},
        'tipo_nomina_id': 7,
        'motivo_id': 2,
        'fecha_vigencia': '2026-11-30',
    }, format='json')
    assert r.status_code == 200, r.content
    datos = cuerpo(r)
    assert datos['tipo'] == 'PASIVO'
    assert datos['tipo_nomina_id'] == 7 and datos['motivo_id'] == 2
    assert datos['fecha_vigencia'] == '2026-11-30'


@pytest.mark.django_db
def test_permisos_por_tipo_y_tipo_invalido(admin_activos, admin_pasivos):
    assert admin_activos.put(f'{BASE}/PASIVO/', {'paso': 0, 'datos': {}}, format='json').status_code == 403
    assert admin_pasivos.put(f'{BASE}/ACTIVO/', {'paso': 0, 'datos': {}}, format='json').status_code == 403
    assert admin_activos.get(f'{BASE}/OTRO/').status_code == 400
    assert admin_activos.put(f'{BASE}/ACTIVO/', {'paso': 99, 'datos': {}}, format='json').status_code == 400


@pytest.mark.django_db
def test_cada_usuario_solo_ve_su_borrador(admin_activos):
    otro = cliente('10000003', {'personal.crear'})
    admin_activos.put(f'{BASE}/ACTIVO/', {'paso': 1, 'datos': {'nombres': 'Ana'}}, format='json')
    otro.put(f'{BASE}/ACTIVO/', {'paso': 2, 'datos': {'nombres': 'Luis'}}, format='json')
    assert cuerpo(admin_activos.get(f'{BASE}/ACTIVO/'))['datos']['nombres'] == 'Ana'
    assert cuerpo(otro.get(f'{BASE}/ACTIVO/'))['datos']['nombres'] == 'Luis'
    assert BorradorRegistroModel.objects.count() == 2


@pytest.mark.django_db
def test_vigencia_parametrizable_y_limpieza(admin_activos):
    ParametroSistemaModel.objects.update_or_create(
        clave='plazos.registro_borrador_dias',
        defaults={
            'etiqueta': 'Vigencia del borrador de registro',
            'descripcion': 'Prueba',
            'grupo': 'plazos',
            'tipo': 'entero',
            'valor': '1',
            'valor_min': 1,
            'valor_max': 30,
        },
    )
    guardado = cuerpo(admin_activos.put(
        f'{BASE}/ACTIVO/', {'paso': 1, 'datos': {'nombres': 'Ana'}}, format='json',
    ))
    assert guardado['dias_vigencia'] == 1

    modelo = BorradorRegistroModel.objects.get()
    BorradorRegistroModel.objects.filter(pk=modelo.pk).update(
        updated_at=timezone.now() - timedelta(days=2),
    )
    from apps.registros.infrastructure.tasks.limpieza_borradores_tasks import (
        limpiar_borradores_vencidos_tarea,
    )
    assert limpiar_borradores_vencidos_tarea()['eliminados'] == 1
    assert BorradorRegistroModel.objects.count() == 0

"""API de parámetros del sistema (D9) contra la BD de pruebas."""
import concurrent.futures
from unittest.mock import patch

import pytest
from apps.configuracion.domain.parametros import DEFINICIONES
from django.db import connection
from rest_framework.test import APIClient

from apps.catalogos.infrastructure.models.catalogo_models import NacionalidadModel, SexoModel
from apps.configuracion.application.use_cases.gestionar_parametros import listar_parametros
from apps.configuracion.infrastructure.lector_configuracion import LectorConfiguracionORM
from apps.configuracion.infrastructure.models.parametro_model import ParametroSistemaModel
from apps.configuracion.infrastructure.repositories.repo_parametros_orm import RepoParametrosORM
from apps.identidad.infrastructure.models.cuenta_models import CuentaModel, RolModel
from apps.personal.infrastructure.models.empleado_model import EmployeeModel
from core.domain.configuracion import (
    CLAVE_AUTOGESTION_AVISO_DIAS,
    CLAVE_FE_DE_VIDA_RECORDATORIOS,
    CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO,
)
from core.infrastructure.models.auditoria import AuditoriaLog

pytestmark = pytest.mark.django_db

BASE = '/api/v1/configuracion/parametros/'
PERMISO = 'configuracion.editar'


class Usuario:
    is_authenticated = True
    is_active = True

    def __init__(self, permisos, pk=1, cedula='V12345678'):
        self.pk = self.id = pk
        self.cedula_id = cedula
        self.rol = type('Rol', (), {'nombre_rol': 'ADMINISTRADOR'})()
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


def cliente(*permisos):
    api = APIClient()
    api.force_authenticate(user=Usuario(permisos))
    return api


def data(respuesta):
    return respuesta.json()['data']


def test_listado_devuelve_los_parametros_agrupables_con_su_defecto():
    respuesta = cliente(PERMISO).get(BASE)

    assert respuesta.status_code == 200
    parametros = data(respuesta)
    assert len(parametros) == len(DEFINICIONES)  # todas las definiciones del sistema
    assert {p['grupo'] for p in parametros} == {d.grupo for d in DEFINICIONES}
    assert all(p['valor'] == p['defecto'] for p in parametros)


def test_sin_permiso_no_se_puede_consultar_ni_editar():
    api = cliente()
    assert api.get(BASE).status_code == 403
    assert api.put(f'{BASE}{CLAVE_AUTOGESTION_AVISO_DIAS}/', {'valor': '2'}, format='json').status_code == 403


def test_editar_guarda_auditoria_y_el_lector_lo_ve_sin_reiniciar():
    api = cliente(PERMISO)
    url = f'{BASE}{CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO}/'

    respuesta = api.put(url, {'valor': 'true'}, format='json')

    assert respuesta.status_code == 200
    assert data(respuesta)['valor'] == 'true'
    assert ParametroSistemaModel.objects.get(
        clave=CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO
    ).valor == 'true'
    assert LectorConfiguracionORM().obtener_booleano(
        CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO
    ) is True

    auditoria = AuditoriaLog.objects.get(recurso_id=CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO)
    assert auditoria.actor_cedula == 'V12345678'
    assert auditoria.estado_previo == {'valor': 'false'}
    assert auditoria.estado_nuevo == {'valor': 'true'}
    assert auditoria.modulo == 'configuracion'


def test_valor_invalido_da_400_y_no_escribe():
    respuesta = cliente(PERMISO).put(
        f'{BASE}{CLAVE_AUTOGESTION_AVISO_DIAS}/', {'valor': '999'}, format='json'
    )
    assert respuesta.status_code == 400
    assert not ParametroSistemaModel.objects.filter(clave=CLAVE_AUTOGESTION_AVISO_DIAS).exists()


def test_historial_pagina_los_cambios_del_parametro():
    api = cliente(PERMISO)
    url = f'{BASE}{CLAVE_AUTOGESTION_AVISO_DIAS}/'
    api.put(url, {'valor': '2'}, format='json')
    api.put(url, {'valor': '3'}, format='json')

    respuesta = api.get(f'{url}historial/?pagina=1&page_size=10')

    assert respuesta.status_code == 200
    cuerpo = data(respuesta)
    assert cuerpo['total'] == 2
    assert [c['valor_nuevo'] for c in cuerpo['resultados']] == ['3', '2']


def test_el_endpoint_de_recordatorios_refleja_el_parametro():
    api = cliente(PERMISO)
    antes = api.get(f'{BASE}recordatorios-fe-de-vida/')
    assert antes.status_code == 200
    assert data(antes)['dias'] == [30, 15, 7, 3, 1]

    api.put(f'{BASE}{CLAVE_FE_DE_VIDA_RECORDATORIOS}/', {'valor': '10,2'}, format='json')
    despues = api.get(f'{BASE}recordatorios-fe-de-vida/')
    assert data(despues)['dias'] == [10, 2]

def test_el_get_no_crea_filas_y_usa_el_defecto_si_falta_una():
    """B3: el listado es de solo lectura; las filas se siembran en la migración."""
    ParametroSistemaModel.objects.filter(clave=CLAVE_AUTOGESTION_AVISO_DIAS).delete()
    antes = ParametroSistemaModel.objects.count()

    primera = cliente(PERMISO).get(BASE)
    segunda = cliente(PERMISO).get(BASE)

    assert primera.status_code == segunda.status_code == 200
    assert ParametroSistemaModel.objects.count() == antes
    faltante = next(p for p in data(primera) if p['clave'] == CLAVE_AUTOGESTION_AVISO_DIAS)
    assert faltante['valor'] == faltante['defecto'] == '1'


@pytest.mark.django_db(transaction=True)
def test_dos_lecturas_concurrentes_no_fallan():
    """B3: dos lecturas simultáneas del listado no compiten por escribir."""
    def leer(_):
        try:
            return len(listar_parametros(RepoParametrosORM()))
        finally:
            connection.close()

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        resultados = list(pool.map(leer, range(2)))

    assert resultados == [len(DEFINICIONES), len(DEFINICIONES)]


def test_si_la_auditoria_falla_el_parametro_no_queda_cambiado():
    """B4: guardado y auditoría comparten transacción."""
    api = cliente(PERMISO)
    api.raise_request_exception = False
    url = f'{BASE}{CLAVE_AUTOGESTION_AVISO_DIAS}/'
    original = LectorConfiguracionORM().obtener_entero(CLAVE_AUTOGESTION_AVISO_DIAS)

    with patch(
        'apps.configuracion.presentation.views.parametros_views.registrar_auditoria',
        side_effect=RuntimeError('fallo de auditoría'),
    ):
        respuesta = api.put(url, {'valor': '3'}, format='json')

    assert respuesta.status_code == 500
    assert LectorConfiguracionORM().obtener_entero(CLAVE_AUTOGESTION_AVISO_DIAS) == original


def test_recordatorios_usa_el_puerto_y_no_el_orm():
    """B7: la vista de recordatorios lee el valor por el puerto."""
    class LectorFalso:
        def obtener_texto(self, clave):
            assert clave == CLAVE_FE_DE_VIDA_RECORDATORIOS
            return '9,2'

    with patch(
        'apps.configuracion.presentation.views.parametros_views.obtener_lector_configuracion',
        return_value=LectorFalso(),
    ):
        respuesta = cliente().get(f'{BASE}recordatorios-fe-de-vida/')

    assert respuesta.status_code == 200
    assert data(respuesta)['dias'] == [9, 2]


def test_el_listado_expone_las_opciones_de_retencion():
    parametros = data(cliente(PERMISO).get(BASE))
    retencion = [p for p in parametros if p['grupo'] == 'retencion']
    assert len(retencion) == 4
    for p in retencion:
        assert p['opciones'][0] == {'valor': 30, 'etiqueta': '1 mes'}
        assert p['opciones'][-1] == {'valor': 0, 'etiqueta': 'Nunca'}
    assert all(
        p['opciones'] == []
        for p in parametros
        if p['clave'] in ('plazos.password_inicial_dias', 'jubilaciones.edad_mujer')
    )

    # Listas cerradas: el frontend las pinta como botones, no como texto libre.
    for clave in ('fe_de_vida.dias_recordatorio', 'jubilaciones.meses_aviso', 'autogestion.espera_acciones'):
        parametro = next(p for p in parametros if p['clave'] == clave)
        assert parametro['seleccion_multiple'] is True
        assert parametro['opciones']
    dias = next(p for p in parametros if p['clave'] == 'fe_de_vida.dias_recordatorio')
    assert dias['opciones'][0] == {'valor': 90, 'etiqueta': '90 días antes'}

    # O44 (E1): opciones de alcance de carnetizacion
    carnet_alcance = next(p for p in parametros if p['clave'] == 'carnetizacion.mi_carnet_alcance')
    assert len(carnet_alcance['opciones']) == 5
    assert carnet_alcance['opciones'][0] == {'valor': 'nadie', 'etiqueta': 'Nadie (apagado)'}


def test_parametro_mi_carnet_alcance_y_usuarios():
    api = cliente(PERMISO)
    url_alcance = f'{BASE}carnetizacion.mi_carnet_alcance/'
    url_usuarios = f'{BASE}carnetizacion.mi_carnet_usuarios/'

    # Valor inválido en alcance
    assert api.put(url_alcance, {'valor': 'invalido'}, format='json').status_code == 400

    # FIX-PARAM1: no se activa «usuarios específicos» sin trabajadores con cuenta activa.
    sin_usuarios = api.put(url_alcance, {'valor': 'usuarios_especificos'}, format='json')
    assert sin_usuarios.status_code == 400
    assert 'al menos un trabajador' in sin_usuarios.json()['message']

    NacionalidadModel.objects.get_or_create(
        pk=1, defaults={'codigo': 'V', 'nombre': 'VENEZOLANO'},
    )
    sexo, _ = SexoModel.objects.get_or_create(sexo='FEMENINO')
    empleado = EmployeeModel.objects.create(
        cedulaidentidad='12345678', nombres='ANA', apellidos='PEREZ',
        sexoid=sexo, nacionalidad_id=1,
    )
    rol, _ = RolModel.objects.get_or_create(
        nombre_rol='TRABAJADOR', defaults={'nombre_visible': 'Trabajador'},
    )
    CuentaModel.objects.create(cedula=empleado, rol=rol, is_active=True, password='!')

    # Guardar primero la lista válida y luego activar el alcance.
    resp_u = api.put(url_usuarios, {'valor': '12345678'}, format='json')
    assert resp_u.status_code == 200
    assert data(resp_u)['valor'] == '12345678'

    resp = api.put(url_alcance, {'valor': 'usuarios_especificos'}, format='json')
    assert resp.status_code == 200
    assert data(resp)['valor'] == 'usuarios_especificos'


def test_retencion_rechaza_un_valor_fuera_de_la_lista_y_acepta_nunca():
    api = cliente(PERMISO)
    url = f'{BASE}retencion.evidencias_dias/'
    assert api.put(url, {'valor': '45'}, format='json').status_code == 400
    respuesta = api.put(url, {'valor': '0'}, format='json')
    assert respuesta.status_code == 200
    assert data(respuesta)['valor'] == '0'

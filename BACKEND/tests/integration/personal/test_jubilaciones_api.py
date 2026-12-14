"""API y tarea de alertas de jubilación de Bienestar Social."""
from datetime import date

import pytest
from rest_framework.test import APIClient

from apps.cargos.infrastructure.models.cargo_models import (
    AsigTrabajoModel,
    DenominacionCargoEspecificoModel,
    DenominacionCargoModel,
)
from apps.catalogos.infrastructure.models.catalogo_models import (
    EstatusModel,
    NacionalidadModel,
    SexoModel,
    TipoNominaModel,
)
from apps.organizacion.infrastructure.models.organizacion_models import DependenciaModel
from apps.personal.application.use_cases.gestionar_jubilaciones import (
    CriteriosJubilacion,
    sincronizar_alertas,
)
from apps.personal.infrastructure.models.expediente_models import AntecedenteServicioModel
from apps.personal.infrastructure.models.jubilacion_models import AlertaJubilacionModel
from apps.personal.infrastructure.models.personal_models import EmployeeModel
from apps.personal.infrastructure.repositories.repo_jubilacion_orm import RepoJubilacionORM

pytestmark = pytest.mark.django_db

URL = '/api/v1/personal/jubilaciones/'
HOY = date(2026, 12, 14)


class Usuario:
    is_authenticated = True
    is_active = True

    def __init__(self, permisos=()):
        self.pk = self.id = 1
        self.cedula_id = 'V-1'
        self.rol = None
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


def cliente(*permisos):
    api = APIClient()
    api.force_authenticate(user=Usuario(permisos))
    return api


class NotificadorFalso:
    def __init__(self):
        self.solicitudes = []

    def notificar(self, solicitud):
        self.solicitudes.append(solicitud)
        return 1


@pytest.fixture
def catalogos():
    NacionalidadModel.objects.get_or_create(
        pk=1, defaults={'codigo': 'V', 'nombre': 'Venezolana'}
    )
    return {
        'femenino': SexoModel.objects.create(sexo='F'),
        'masculino': SexoModel.objects.create(sexo='M'),
        'estatus': EstatusModel.objects.create(estatus='ACTIVO'),
        'nomina': TipoNominaModel.objects.create(nomina='CONTRATADO', es_activo=True),
        'cargo': DenominacionCargoModel.objects.create(cargo='ANALISTA'),
        'especifico': DenominacionCargoEspecificoModel.objects.create(cargo='ANALISTA I'),
        'dependencia': DependenciaModel.objects.create(Codigo='DEP-J', dependencia='BIENESTAR SOCIAL'),
    }


def crear_activo(catalogos, cedula, *, nacimiento, sexo, inicio, fin=None, nombres='ANA', codigo='CJ'):
    empleado = EmployeeModel.objects.create(
        cedulaidentidad=cedula, nombres=nombres, apellidos='JUBILACION',
        sexoid=catalogos[sexo], nacionalidad_id=1, fecha_nacimiento=nacimiento,
    )
    AsigTrabajoModel.objects.create(
        codigo=codigo,
        employee_id=cedula,
        denominacioncargoid=catalogos['cargo'],
        denominacioncargoespecificoid=catalogos['especifico'],
        tiponominaid=catalogos['nomina'],
        estatusid=catalogos['estatus'],
        Dependencia=catalogos['dependencia'],
    )
    AntecedenteServicioModel.objects.create(
        empleado=empleado, fecha_ingreso=inicio, fecha_egreso=fin,
    )
    return empleado


@pytest.fixture
def proxima(catalogos):
    return crear_activo(
        catalogos, '88000001', nacimiento=date(1971, 6, 15), sexo='femenino',
        inicio=date(2002, 1, 15),
    )


def data(respuesta):
    return respuesta.json()['data']


def test_sin_permiso_no_se_ve_el_panel(proxima):
    assert cliente().get(URL).status_code == 403


def test_lista_evalua_al_activo_y_resume(proxima):
    r = cliente('bienestar.ver_jubilaciones').get(URL)
    assert r.status_code == 200, r.content
    cuerpo = data(r)
    assert cuerpo['total'] == 1
    fila = cuerpo['results'][0]
    assert fila['cedula'] == '88000001'
    assert fila['estado_elegibilidad'] == 'PROXIMO'
    assert fila['fecha_elegibilidad'] == '2027-01-15'
    assert fila['anios_servicio'] > 24
    assert fila['dependencia_nombre'] == 'BIENESTAR SOCIAL'
    assert cuerpo['resumen']['proximos'] == 1


def test_los_lejanos_se_ocultan_salvo_que_se_pidan(catalogos, proxima):
    crear_activo(
        catalogos, '88000002', nacimiento=date(1990, 1, 1), sexo='masculino',
        inicio=date(2020, 1, 1), codigo='CJ2',
    )
    api = cliente('bienestar.ver_jubilaciones')
    assert data(api.get(URL))['total'] == 1
    assert data(api.get(f'{URL}?incluir_lejos=true'))['total'] == 2


def test_la_tarea_crea_la_alerta_y_no_duplica_el_aviso(proxima):
    notificador = NotificadorFalso()
    repo = RepoJubilacionORM()
    primero = sincronizar_alertas(
        repo, CriteriosJubilacion(), corte=HOY, notificador=notificador,
    )
    assert primero == {'creadas': 1, 'notificadas': 1}
    alerta = AlertaJubilacionModel.objects.get()
    assert alerta.estado == AlertaJubilacionModel.ESTADO_PENDIENTE
    assert alerta.notificada_en is not None
    assert notificador.solicitudes[0].permiso_destino == 'bienestar.ver_jubilaciones'
    assert notificador.solicitudes[0].tipo == 'JUBILACION_PROXIMA'

    segundo = sincronizar_alertas(
        repo, CriteriosJubilacion(), corte=HOY, notificador=notificador,
    )
    assert segundo == {'creadas': 0, 'notificadas': 0}
    assert len(notificador.solicitudes) == 1
    assert AlertaJubilacionModel.objects.count() == 1


def test_atender_cambia_el_estado_y_queda_auditable(proxima):
    assert cliente('bienestar.gestionar_jubilaciones').post(
        f'{URL}88000001/atender/', {'motivo': 'Se inició el trámite'}, format='json',
    ).status_code == 200
    fila = data(cliente('bienestar.ver_jubilaciones').get(URL))['results'][0]
    assert fila['alerta_estado'] == 'ATENDIDA'
    assert fila['motivo_alerta'] == 'Se inició el trámite'
    assert fila['atendida_por_cedula'] == 'V-1'

    assert cliente('bienestar.gestionar_jubilaciones').post(
        f'{URL}88000001/reabrir/', {}, format='json',
    ).status_code == 200
    assert data(cliente('bienestar.ver_jubilaciones').get(URL))['results'][0]['alerta_estado'] == 'PENDIENTE'


def test_accion_invalida_no_cambia_nada(proxima):
    r = cliente('bienestar.gestionar_jubilaciones').post(
        f'{URL}88000001/borrar/', {}, format='json',
    )
    assert r.status_code == 400
    assert not AlertaJubilacionModel.objects.exists()


def test_exportar_respeta_los_filtros(proxima):
    r = cliente('bienestar.ver_jubilaciones').get(f'{URL}exportar/?estado=PROXIMO')
    assert r.status_code == 200, r.content
    assert r['Content-Type'] == (
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    assert len(r.content) > 1000


def crear_sin_datos(catalogos, cedula):
    empleado = EmployeeModel.objects.create(
        cedulaidentidad=cedula, nombres='SIN', apellidos='DATOS',
        sexoid=catalogos['femenino'], nacionalidad_id=1, fecha_nacimiento=None,
    )
    AsigTrabajoModel.objects.create(
        codigo='SD1', employee_id=cedula.replace('88000001', '88000099'),
        denominacioncargoid=catalogos['cargo'],
        denominacioncargoespecificoid=catalogos['especifico'],
        tiponominaid=catalogos['nomina'],
        estatusid=catalogos['estatus'],
    )
    return empleado


def test_los_datos_incompletos_no_ensucian_el_listado_por_defecto(catalogos, proxima):
    crear_sin_datos(catalogos, '88000003')
    api = cliente('bienestar.ver_jubilaciones')
    assert data(api.get(URL))['total'] == 1
    assert data(api.get(f'{URL}?incluir_incompletos=true'))['total'] == 2
    assert data(api.get(f'{URL}?estado=DATOS_INCOMPLETOS'))['total'] == 1


def test_la_tarea_no_avisa_por_datos_incompletos_salvo_que_se_active(catalogos):
    crear_sin_datos(catalogos, '88000004')
    notificador = NotificadorFalso()
    resumen = sincronizar_alertas(
        RepoJubilacionORM(), CriteriosJubilacion(), corte=HOY, notificador=notificador,
    )
    assert resumen == {'creadas': 0, 'notificadas': 0}
    assert not notificador.solicitudes

    resumen = sincronizar_alertas(
        RepoJubilacionORM(), CriteriosJubilacion(), corte=HOY,
        notificador=notificador, notificar_incompletos=True,
    )
    assert resumen == {'creadas': 1, 'notificadas': 1}
    assert notificador.solicitudes[0].tipo == 'JUBILACION_DATOS_INCOMPLETOS'

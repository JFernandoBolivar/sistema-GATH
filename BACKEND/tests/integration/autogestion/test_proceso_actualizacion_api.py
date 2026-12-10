"""API de procesos de actualización iniciados por RRHH: crear, abrir, prorrogar, cobertura y cerrar."""
from datetime import datetime, timedelta, timezone

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.autogestion.infrastructure.models.actualizacion_models import SolicitudActualizacionModel
from apps.autogestion.presentation.views.proceso_actualizacion_views import (
    AbrirProcesoView,
    AnularProcesoView,
    CerrarProcesoView,
    CoberturaExportView,
    CoberturaView,
    ParticipantesProcesoView,
    ProcesoView,
    ProcesosView,
    ProrrogasLoteView,
    ProrrogasView,
    TrabajadoresAlcanceView,
)
from apps.autogestion.infrastructure.repositories.lector_alcance_trabajadores_orm import (
    LectorAlcanceTrabajadoresORM,
)

PERMISOS = {
    'bienestar.gestionar_procesos_actualizacion',
    'bienestar.prorrogar_proceso_actualizacion',
    'bienestar.ver_cobertura_proceso',
}


class UsuarioFake:
    def __init__(self):
        self.is_authenticated = True
        self.cedula = '1001'
        self.cedula_id = '1001'
        self.permisos = PERMISOS
        self.pk = 9999
        self.rol_id = 1
        self.permisos_version = 1

    def tiene_permiso(self, codigo: str) -> bool:
        return codigo in self.permisos


@pytest.fixture
def usuario():
    return UsuarioFake()


def _peticion(metodo, ruta, datos=None):
    factory = APIRequestFactory()
    peticion = getattr(factory, metodo)(ruta, datos, format='json')
    force_authenticate(peticion, user=UsuarioFake())
    return peticion


def _cuerpo(respuesta):
    return respuesta.data


@pytest.mark.django_db
def test_flujo_completo_de_proceso(monkeypatch, usuario):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1', '2'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Actualización 2026',
        'descripcion': 'Campaña anual',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=10)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'dias_recordatorio': [3, 1],
        'notificar_al_abrir': False,
    })
    respuesta = ProcesosView.as_view()(creacion)
    assert respuesta.status_code == 201, respuesta.data
    proceso_id = _cuerpo(respuesta)['data']['id']
    assert _cuerpo(respuesta)['data']['estado'] == 'BORRADOR'

    apertura = _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/')
    respuesta = AbrirProcesoView.as_view()(apertura, proceso_id=proceso_id)
    assert respuesta.status_code == 200, respuesta.data
    assert _cuerpo(respuesta)['data']['estado'] == 'ABIERTO'
    assert SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id).count() == 2

    cobertura = CoberturaView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/cobertura/'),
        proceso_id=proceso_id,
    )
    assert cobertura.status_code == 200
    assert _cuerpo(cobertura)['data']['total'] == 2

    prorroga = _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/', {
        'nueva_fecha_limite': (ahora + timedelta(days=20)).isoformat(),
        'motivo': 'Ampliación aprobada por RRHH',
    })
    respuesta = ProrrogasView.as_view()(prorroga, proceso_id=proceso_id)
    assert respuesta.status_code == 201, respuesta.data
    assert SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id).first().ventana_fin > ahora + timedelta(days=15)

    cierre = _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/cerrar/')
    respuesta = CerrarProcesoView.as_view()(cierre, proceso_id=proceso_id)
    assert respuesta.status_code == 200, respuesta.data
    assert _cuerpo(respuesta)['data']['estado'] == 'CERRADO'
    # Con prórroga vigente no se expiran.
    assert SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id, estado='EXPIRADA').count() == 0


@pytest.mark.django_db
def test_no_permite_prorroga_duplicada(monkeypatch, usuario):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso corto',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=5)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    def crear_prorroga(dias):
        return ProrrogasView.as_view()(
            _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/', {
                'nueva_fecha_limite': (ahora + timedelta(days=dias)).isoformat(),
                'motivo': 'Motivo válido de prueba',
            }),
            proceso_id=proceso_id,
        )

    assert crear_prorroga(12).status_code == 201
    assert crear_prorroga(15).status_code == 409


@pytest.mark.django_db
def test_detalle_y_listado(usuario):
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso de prueba',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=7)).isoformat(),
        'alcance': {'solo_incompletos': True},
        'campos': ['employee.telefono_movil'],
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']

    detalle = ProcesoView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/'),
        proceso_id=proceso_id,
    )
    assert detalle.status_code == 200
    assert _cuerpo(detalle)['data']['nombre'] == 'Proceso de prueba'

    lista = ProcesosView.as_view()(_peticion('get', '/api/v1/autogestion/bienestar/procesos/'))
    assert lista.status_code == 200
    assert _cuerpo(lista)['data']['count'] == 1

    filtrada = ProcesosView.as_view()(
        _peticion('get', '/api/v1/autogestion/bienestar/procesos/?q=prueba')
    )
    assert _cuerpo(filtrada)['data']['count'] == 1
    sin_resultados = ProcesosView.as_view()(
        _peticion('get', '/api/v1/autogestion/bienestar/procesos/?q=no-existe')
    )
    assert _cuerpo(sin_resultados)['data']['count'] == 0


@pytest.mark.django_db
def test_elimina_solo_borradores(usuario):
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Borrador a eliminar',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=5)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']

    borrado = ProcesoView.as_view()(
        _peticion('delete', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/'),
        proceso_id=proceso_id,
    )
    assert borrado.status_code == 200
    despues = ProcesoView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/'),
        proceso_id=proceso_id,
    )
    assert despues.status_code == 404


@pytest.mark.django_db
def test_no_elimina_un_proceso_abierto(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso abierto',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=5)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    respuesta = ProcesoView.as_view()(
        _peticion('delete', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/'),
        proceso_id=proceso_id,
    )
    assert respuesta.status_code == 409


@pytest.mark.django_db
def test_exporta_cobertura_en_xlsx(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso exportable',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=5)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    respuesta = CoberturaExportView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/cobertura/exportar/'),
        proceso_id=proceso_id,
    )
    assert respuesta.status_code == 200
    assert respuesta['Content-Type'] == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    assert 'attachment; filename=' in respuesta['Content-Disposition']
    assert respuesta.content[:2] == b'PK'


@pytest.mark.django_db
def test_anular_conserva_historial_y_bloquea_prorrogas(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1', '2'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso a anular',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=10)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    respuesta = AnularProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/anular/', {
            'motivo': 'Campaña sustituida por una nueva resolución',
        }),
        proceso_id=proceso_id,
    )
    assert respuesta.status_code == 200, respuesta.data
    assert _cuerpo(respuesta)['data']['estado'] == 'ANULADO'
    assert SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id, estado='EXPIRADA').count() == 2

    prorroga = ProrrogasView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/', {
            'nueva_fecha_limite': (ahora + timedelta(days=20)).isoformat(),
            'motivo': 'No debe permitirse',
        }),
        proceso_id=proceso_id,
    )
    assert prorroga.status_code == 409

    borrado = ProcesoView.as_view()(
        _peticion('delete', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/'),
        proceso_id=proceso_id,
    )
    assert borrado.status_code == 409


@pytest.mark.django_db
def test_alcance_incluye_personal_pasivo(usuario):
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso para pasivos',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=7)).isoformat(),
        'alcance': {'todos': True, 'condiciones': ['PASIVO']},
        'campos': ['employee.telefono_movil'],
    })
    respuesta = ProcesosView.as_view()(creacion)
    assert respuesta.status_code == 201, respuesta.data
    assert _cuerpo(respuesta)['data']['alcance']['condiciones'] == ['PASIVO']


@pytest.mark.django_db
def test_prorroga_individual_a_varios_y_participantes(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1', '2', '3'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso con prórroga múltiple',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=10)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    participantes = ParticipantesProcesoView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/participantes/'),
        proceso_id=proceso_id,
    )
    assert participantes.status_code == 200
    assert [p['cedula'] for p in _cuerpo(participantes)['data']] == ['1', '2', '3']
    assert all(p['prorroga_vigente_hasta'] is None for p in _cuerpo(participantes)['data'])

    lote = _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/lote/', {
        'cedulas': ['1', '2'],
        'nueva_fecha_limite': (ahora + timedelta(days=20)).isoformat(),
        'motivo': 'Ampliación individual autorizada',
    })
    respuesta = ProrrogasLoteView.as_view()(lote, proceso_id=proceso_id)
    assert respuesta.status_code == 201, respuesta.data
    assert len(_cuerpo(respuesta)['data']) == 2

    despues = _cuerpo(ParticipantesProcesoView.as_view()(
        _peticion('get', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/participantes/'),
        proceso_id=proceso_id,
    ))['data']
    con_prorroga = {p['cedula'] for p in despues if p['prorroga_vigente_hasta']}
    assert con_prorroga == {'1', '2'}

    repetida = ProrrogasLoteView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/lote/', {
            'cedulas': ['1'],
            'nueva_fecha_limite': (ahora + timedelta(days=25)).isoformat(),
            'motivo': 'No debe permitirse',
        }),
        proceso_id=proceso_id,
    )
    assert repetida.status_code == 409


@pytest.mark.django_db
def test_prorroga_lote_rechaza_cedulas_ajenas(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso con cédulas ajenas',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=10)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    respuesta = ProrrogasLoteView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/lote/', {
            'cedulas': ['99999999'],
            'nueva_fecha_limite': (ahora + timedelta(days=20)).isoformat(),
            'motivo': 'Cédula que no pertenece al proceso',
        }),
        proceso_id=proceso_id,
    )
    assert respuesta.status_code == 400


@pytest.mark.django_db
def test_prorroga_individual_rechaza_cedula_ajena(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'cedulas_en_alcance', lambda self, alcance: ['1'],
    )
    ahora = datetime.now(timezone.utc)
    creacion = _peticion('post', '/api/v1/autogestion/bienestar/procesos/', {
        'nombre': 'Proceso cédula ajena',
        'fecha_apertura': (ahora - timedelta(minutes=1)).isoformat(),
        'fecha_cierre': (ahora + timedelta(days=10)).isoformat(),
        'alcance': {'todos': True},
        'campos': ['employee.telefono_movil'],
        'notificar_al_abrir': False,
    })
    proceso_id = _cuerpo(ProcesosView.as_view()(creacion))['data']['id']
    AbrirProcesoView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/abrir/'),
        proceso_id=proceso_id,
    )

    respuesta = ProrrogasView.as_view()(
        _peticion('post', f'/api/v1/autogestion/bienestar/procesos/{proceso_id}/prorrogas/', {
            'cedula': '99999999',
            'nueva_fecha_limite': (ahora + timedelta(days=20)).isoformat(),
            'motivo': 'No pertenece al proceso',
        }),
        proceso_id=proceso_id,
    )
    assert respuesta.status_code == 400


@pytest.mark.django_db
def test_tarea_de_notificacion_masiva_por_lote(monkeypatch):
    from apps.autogestion.infrastructure.tasks import procesos_actualizacion_tasks as tareas

    destinos = []

    class NotificadorFake:
        def notificar(self, solicitud):
            destinos.append(solicitud.cedula_destino)
            return 1

    monkeypatch.setattr(tareas, 'obtener_notificador', lambda: NotificadorFake())

    total = tareas.notificar_evento_proceso_lote.run(
        'autogestion.proceso_abierto', 'p1', ['1', '2', '3'],
        {'nombre': 'Campaña', 'cierre': '2026-12-31T00:00:00+00:00', 'correo': False},
    )

    assert total == 3
    assert destinos == ['1', '2', '3']


@pytest.mark.django_db
def test_buscar_trabajadores_para_el_alcance(monkeypatch):
    monkeypatch.setattr(
        LectorAlcanceTrabajadoresORM, 'buscar_trabajadores',
        lambda self, **kwargs: [
            {'cedula': '14526452', 'nombres': 'AIMEE', 'apellidos': 'GONZALEZ'},
        ],
    )
    respuesta = TrabajadoresAlcanceView.as_view()(
        _peticion('get', '/api/v1/autogestion/bienestar/procesos/trabajadores/?q=AIMEE&condiciones=ACTIVO')
    )
    assert respuesta.status_code == 200
    assert _cuerpo(respuesta)['data'][0]['cedula'] == '14526452'

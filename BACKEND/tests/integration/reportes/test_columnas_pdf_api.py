"""
API de columnas configurables en PDFs: validación previa al encolado y
parámetro de control separado de `filtros`, además del origen de egresados.
"""
from unittest.mock import patch

import pytest
from rest_framework.test import APIClient

from apps.exportaciones.infrastructure.models.trabajo_exportacion_model import (
    TrabajoExportacionModel,
)
from apps.reportes.application.dtos.reportes_dtos import ResultadoReporteDTO
from apps.reportes.domain.value_objects.permisos_reportes import PERMISO_GENERAR_PDF
from apps.reportes.presentation.views import reportes_views

pytestmark = pytest.mark.django_db


class Usuario:
    is_authenticated = True
    is_active = True

    def __init__(self, permisos, pk=1):
        self.pk = self.id = pk
        self.cedula_id = f'V{pk}'
        self.rol = None
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


class ColaFalsa:
    def encolar(self, nombre, **kwargs):
        return 'task-1'


def _cliente(permisos=(PERMISO_GENERAR_PDF,)):
    api = APIClient()
    api.force_authenticate(user=Usuario(permisos))
    return api


@pytest.fixture
def cola(monkeypatch):
    monkeypatch.setattr(
        'apps.exportaciones.presentation.solicitud.CeleryTaskQueue',
        lambda: ColaFalsa(),
    )


def test_pdf_personal_encola_columnas_fuera_de_filtros(cola):
    respuesta = _cliente().get(
        '/api/v1/reportes/personal-activo/pdf/',
        {'columnas': 'cedula,nombres,apellidos,fecha_nacimiento,direccion_exacta'},
    )
    assert respuesta.status_code == 202
    trabajo = TrabajoExportacionModel.objects.get(pk=respuesta.json()['data']['id'])
    assert trabajo.parametros['columnas'] == (
        'cedula,nombres,apellidos,fecha_nacimiento,direccion_exacta'
    )
    assert 'columnas' not in trabajo.parametros['filtros']


@pytest.mark.parametrize('columnas', [
    'nombres,apellidos',  # falta cédula
    'cedula,cedula,nombres,apellidos',  # duplicada
    'cedula,nombres,apellidos,desconocida',  # desconocida
    'cedula,nombres,apellidos,codigo,fecha_ingreso,sexo,tipo_nomina,cargo,organismo_adscrito,total_anos_apn,tipo_personal,cargo_especifico',  # > 11
    'cedula,nombres,apellidos,direccion_exacta,cargo,cargo_especifico,organismo_adscrito,direccion_general,direccion_linea,dependencia,municipio_residencia',  # no cabe
])
def test_pdf_personal_rechaza_columnas_invalidas_antes_de_encolar(cola, columnas):
    respuesta = _cliente().get(
        '/api/v1/reportes/personal-activo/pdf/', {'columnas': columnas},
    )
    assert respuesta.status_code == 400
    assert TrabajoExportacionModel.objects.count() == 0


def test_pdf_personal_sin_columnas_usa_defaults(cola):
    respuesta = _cliente().get('/api/v1/reportes/personal-activo/pdf/')
    assert respuesta.status_code == 202
    trabajo = TrabajoExportacionModel.objects.get(pk=respuesta.json()['data']['id'])
    assert 'columnas' not in trabajo.parametros


def test_pdf_egresados_marca_origen_y_lo_saca_de_filtros(cola):
    respuesta = _cliente().get(
        '/api/v1/reportes/pasivos/pdf/',
        {
            'origen': 'egresados',
            'columnas': 'cedula,nombres,apellidos,motivo_egreso',
        },
    )
    assert respuesta.status_code == 202
    trabajo = TrabajoExportacionModel.objects.get(pk=respuesta.json()['data']['id'])
    assert trabajo.parametros['origen'] == 'egresados'
    assert 'origen' not in trabajo.parametros['filtros']
    assert 'columnas' not in trabajo.parametros['filtros']


def test_pdf_codigos_sincrono_usa_columnas_y_rechaza_invalidas(monkeypatch):
    capturado = {}

    def _generar(repo, filtros, limite, columnas=None):
        capturado['columnas'] = columnas
        capturado['filtros'] = filtros
        return ResultadoReporteDTO(
            titulo='Reporte de Cargos',
            columnas=['#'],
            filas=[{'#': '1', 'cedula': 'V1', 'empleado': 'Ana Pérez'}],
            total_registros=1,
            metadatos={},
        )

    monkeypatch.setattr(reportes_views, 'generar_reporte_codigos', _generar)
    claves = ['cedula', 'empleado', 'dependencia', 'fecha_nacimiento']
    respuesta = _cliente().get(
        '/api/v1/reportes/codigos/pdf/', {'columnas': ','.join(claves)},
    )
    assert respuesta.status_code == 200
    assert respuesta['Content-Type'] == 'application/pdf'
    assert respuesta.content.startswith(b'%PDF')
    assert capturado['columnas'] == set(claves)
    assert 'columnas' not in capturado['filtros']

    capturado.clear()
    invalida = _cliente().get(
        '/api/v1/reportes/codigos/pdf/', {'columnas': 'cedula'},
    )
    assert invalida.status_code == 400
    assert capturado == {}


def test_pdf_egresados_titula_como_egresados_solo_si_se_pide(monkeypatch):
    from apps.reportes.infrastructure import exportacion

    dto = ResultadoReporteDTO(
        titulo='Reporte de Personal Pasivo',
        columnas=['cedula', 'nombres', 'apellidos'],
        filas=[{'cedula': 'V1', 'nombres': 'Ana', 'apellidos': 'Pérez'}],
        total_registros=1,
        metadatos={},
    )
    capturado = {}

    def _generar_pasivos(*args, **kwargs):
        return dto

    def _generar_pdf(titulo, columnas, filas, **kwargs):
        capturado['titulo'] = titulo
        capturado['columnas'] = columnas
        return b'%PDF-1.4'

    monkeypatch.setattr(exportacion, 'generar_reporte_pasivos_actuales', _generar_pasivos)
    monkeypatch.setattr(exportacion, 'generar_reporte_pdf', _generar_pdf)
    monkeypatch.setattr(exportacion, 'limite_de_reporte', lambda **kwargs: 10)

    contenido, _ = exportacion.generar_archivo_reporte(
        'pasivos',
        'pdf',
        {
            'filtros': {},
            'puede_filtrar_estructura': True,
            'origen': 'egresados',
            'columnas': 'cedula,nombres,apellidos',
        },
        lambda _: None,
    )
    assert contenido.startswith(b'%PDF')
    assert capturado['titulo'] == 'Reporte de Egresados'
    assert capturado['columnas'] == ['cedula', 'nombres', 'apellidos']

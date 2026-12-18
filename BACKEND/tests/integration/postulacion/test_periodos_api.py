"""Períodos de captación, cargos, requisitos y documentos (A2/A3) por la API, contra la BD."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.postulacion.infrastructure.models.expediente_models import (
    ExpedientePostulacionModel,
    PostulanteModel,
)

pytestmark = pytest.mark.django_db

BASE = '/api/v1/postulacion'
VER = 'postulacion.ver_periodos'
GESTIONAR = 'postulacion.gestionar_periodos'
VER_BANDEJA = 'postulacion.ver_bandeja'
VERIFICAR = 'postulacion.verificar'


class Personal:
    is_authenticated = True
    is_active = True
    rol_id = None

    def __init__(self, permisos, cedula='20000001'):
        self.pk = 1
        self.cedula_id = cedula
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


def cliente(*permisos):
    c = APIClient()
    c.force_authenticate(user=Personal(permisos))
    return c


def fechas():
    ahora = timezone.now()
    return (ahora + timedelta(days=1)).isoformat(), (ahora + timedelta(days=30)).isoformat()


def crear_periodo(c) -> str:
    apertura, cierre = fechas()
    r = c.post(f'{BASE}/periodos/', {
        'nombre': 'Convocatoria de prueba', 'descripcion': 'Cargos de telecomunicaciones',
        'fecha_apertura': apertura, 'fecha_cierre': cierre,
        'permite_alternativas': True, 'max_alternativas': 2,
    }, format='json')
    assert r.status_code == 201, r.content
    return r.json()['data']['id']


def crear_puesto(c, periodo_id, titulo='Analista') -> str:
    r = c.post(f'{BASE}/periodos/{periodo_id}/puestos/', {'titulo': titulo, 'plazas': 1}, format='json')
    assert r.status_code == 201, r.content
    return r.json()['data']['id']


def abrir(c, periodo_id) -> None:
    assert c.post(f'{BASE}/periodos/{periodo_id}/abrir/', {}, format='json').status_code == 200


def crear_expediente(cedula='12345678', estado='ENVIADO_CAPTACION') -> str:
    postulante = PostulanteModel.objects.create(cedula=cedula, nombres='Ana', apellidos='Pérez')
    exp = ExpedientePostulacionModel.objects.create(
        numero=f'EXP-A8-{cedula}', postulante=postulante, estado=estado, creado_por='20000001',
    )
    return str(exp.pk)


def test_periodos_exigen_permiso_y_crean_borrador():
    assert APIClient().get(f'{BASE}/periodos/').status_code in (401, 403)
    assert cliente(VER).get(f'{BASE}/periodos/').status_code == 200
    assert cliente(VER).post(f'{BASE}/periodos/', {}, format='json').status_code == 403

    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)
    detalle = c.get(f'{BASE}/periodos/{pid}/').json()['data']
    assert detalle['estado'] == 'BORRADOR' and detalle['nombre'] == 'Convocatoria de prueba'
    assert detalle['permite_alternativas'] is True and detalle['max_alternativas'] == 2


def test_cargo_requisito_documento_y_apertura_congelan_la_configuracion():
    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)

    r = c.post(f'{BASE}/periodos/{pid}/puestos/', {
        'titulo': 'Analista de redes', 'codigo': 'AN-01', 'plazas': 2,
        'ubicacion': 'Caracas', 'modalidad': 'Híbrida',
    }, format='json')
    assert r.status_code == 201, r.content
    puesto_id = r.json()['data']['id']

    # Un requisito legal sin justificación no se acepta; con justificación, sí.
    assert c.post(f'{BASE}/puestos/{puesto_id}/requisitos/', {
        'categoria': 'LEGAL', 'campo': 'titulo', 'operador': 'TIENE',
        'descripcion': 'Título universitario',
    }, format='json').status_code == 400
    r = c.post(f'{BASE}/puestos/{puesto_id}/requisitos/', {
        'categoria': 'LEGAL', 'campo': 'titulo', 'operador': 'TIENE',
        'descripcion': 'Título universitario', 'justificacion': 'Ley de telecomunicaciones',
    }, format='json')
    assert r.status_code == 201, r.content

    r = c.post(f'{BASE}/periodos/{pid}/documentos/', {
        'tipo': 'CV', 'nombre': 'Currículum', 'obligatorio': True, 'etapa': 'POSTULACION',
        'requiere_juridica': True,
    }, format='json')
    assert r.status_code == 201, r.content
    documento_id = r.json()['data']['id']
    assert r.json()['data']['requiere_juridica'] is True
    # El campo legal es editable mientras el período está en borrador.
    r = c.patch(f'{BASE}/documentos/{documento_id}/', {'requiere_juridica': False}, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['requiere_juridica'] is False
    assert c.patch(f'{BASE}/documentos/{documento_id}/', {'requiere_juridica': True}, format='json').status_code == 200

    detalle = c.get(f'{BASE}/periodos/{pid}/').json()['data']
    assert len(detalle['puestos_detalle']) == 1
    assert len(detalle['puestos_detalle'][0]['requisitos']) == 1
    assert len(detalle['documentos']) == 1
    assert detalle['documentos'][0]['requiere_juridica'] is True

    r = c.post(f'{BASE}/periodos/{pid}/abrir/', {}, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['estado'] == 'ABIERTO'

    # Abierto: la configuración queda congelada.
    assert c.patch(f'{BASE}/puestos/{puesto_id}/', {'plazas': 5}, format='json').status_code == 409
    assert c.patch(f'{BASE}/periodos/{pid}/', {'nombre': 'Otro'}, format='json').status_code == 409
    detalle = c.get(f'{BASE}/periodos/{pid}/').json()['data']
    assert detalle['snapshot']['puestos'][0]['titulo'] == 'Analista de redes'
    assert detalle['snapshot']['puestos'][0]['requisitos'][0]['categoria'] == 'LEGAL'


def test_copiar_periodo_clona_cargos_y_requisitos():
    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)
    puesto = c.post(f'{BASE}/periodos/{pid}/puestos/', {'titulo': 'Analista', 'plazas': 1}, format='json').json()['data']
    c.post(f'{BASE}/puestos/{puesto["id"]}/requisitos/', {
        'categoria': 'DESEABLE', 'campo': 'experiencia', 'operador': 'MAYOR_IGUAL', 'valor': '2',
        'descripcion': 'Dos años de experiencia',
    }, format='json')

    apertura, cierre = fechas()
    r = c.post(f'{BASE}/periodos/{pid}/copiar/', {
        'nombre': 'Copia 2027', 'fecha_apertura': apertura, 'fecha_cierre': cierre,
    }, format='json')
    assert r.status_code == 201, r.content
    nuevo = r.json()['data']['id']
    detalle = c.get(f'{BASE}/periodos/{nuevo}/').json()['data']
    assert detalle['estado'] == 'BORRADOR' and detalle['nombre'] == 'Copia 2027'
    assert len(detalle['puestos_detalle']) == 1
    assert detalle['puestos_detalle'][0]['requisitos'][0]['campo'] == 'experiencia'


def test_abrir_sin_cargos_falla_y_cerrar_requiere_abierto():
    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)
    r = c.post(f'{BASE}/periodos/{pid}/abrir/', {}, format='json')
    assert r.status_code == 400
    assert c.post(f'{BASE}/periodos/{pid}/cerrar/', {}, format='json').status_code == 409


def test_cierre_automatico_cierra_periodos_vencidos():
    from datetime import datetime, timezone

    from apps.postulacion.application.use_cases.periodos import cerrar_periodos_vencidos
    from apps.postulacion.infrastructure.repositories.repo_periodos_orm import (
        RepoPeriodosCaptacionORM,
    )

    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)
    c.post(f'{BASE}/periodos/{pid}/puestos/', {'titulo': 'Analista', 'plazas': 1}, format='json')
    assert c.post(f'{BASE}/periodos/{pid}/abrir/', {}, format='json').status_code == 200
    # Se fuerza el vencimiento y se ejecuta la tarea como el beat.
    from apps.postulacion.infrastructure.models.periodo_models import (
        PeriodoCaptacionModel,
    )
    PeriodoCaptacionModel.objects.filter(pk=pid).update(fecha_cierre=datetime(2020, 1, 1, tzinfo=timezone.utc))
    assert cerrar_periodos_vencidos(RepoPeriodosCaptacionORM(), ahora=datetime.now(timezone.utc)) == 1
    assert c.get(f'{BASE}/periodos/{pid}/').json()['data']['estado'] == 'CERRADO'


def test_exportar_periodo_genera_xlsx_con_resumen_postulaciones_y_reasignaciones():
    from io import BytesIO

    from openpyxl import load_workbook

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid, 'Analista de redes')
    p2 = crear_puesto(c, pid, 'Analista de datos')
    abrir(c, pid)
    exp = crear_expediente('33334444')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(periodo_id=pid)
    r = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json')
    assert r.status_code == 201, r.content
    postulacion = r.json()['data']['id']
    r = c.post(f'{BASE}/postulaciones/{postulacion}/reasignar/', {
        'puesto_id': p2, 'motivo': 'Se reasignó al cargo con mayor afinidad',
    }, format='json')
    assert r.status_code == 201, r.content

    r = c.get(f'{BASE}/periodos/{pid}/exportar/')
    assert r.status_code == 200, r.content
    assert r['Content-Type'] == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    assert 'attachment; filename=' in r['Content-Disposition']

    libro = load_workbook(BytesIO(r.content))
    assert libro.sheetnames == ['Resumen', 'Por cargo', 'Postulaciones', 'Reasignaciones']
    postulaciones = [[celda.value for celda in fila] for fila in libro['Postulaciones'].iter_rows(min_row=2)]
    assert any(fila[1] == '33334444' and fila[5] == 'Analista de datos' for fila in postulaciones)
    reasignaciones = [[celda.value for celda in fila] for fila in libro['Reasignaciones'].iter_rows(min_row=2)]
    assert reasignaciones and reasignaciones[0][4] == 'Analista de redes'
    assert reasignaciones[0][5] == 'Analista de datos'
    por_cargo = {fila[0]: fila for fila in libro['Por cargo'].iter_rows(min_row=2, values_only=True)}
    assert por_cargo['Analista de datos'][4] == 1

    # Sin el permiso de períodos no se exporta.
    assert cliente(VER_BANDEJA).get(f'{BASE}/periodos/{pid}/exportar/').status_code == 403

def test_copiar_periodo_conserva_documento_legal_activo_y_snapshot_congelado():
    c = cliente(VER, GESTIONAR)
    pid = crear_periodo(c)
    puesto_id = crear_puesto(c, pid, 'Analista legal')
    r = c.post(f'{BASE}/periodos/{pid}/documentos/', {
        'tipo': 'Constancia', 'nombre': 'Constancia legal', 'puesto_id': puesto_id,
        'obligatorio': True, 'etapa': 'VERIFICACION', 'requiere_juridica': True,
    }, format='json')
    assert r.status_code == 201, r.content
    abrir(c, pid)
    r = c.post(f'{BASE}/periodos/{pid}/copiar/', {
        'nombre': 'Copia legal', 'fecha_apertura': '2027-01-01T09:00:00Z',
        'fecha_cierre': '2027-02-01T09:00:00Z',
    }, format='json')
    assert r.status_code == 201, r.content
    detalle = c.get(f"{BASE}/periodos/{r.json()['data']['id']}/").json()['data']
    assert len(detalle['documentos']) == 1
    assert detalle['documentos'][0]['requiere_juridica'] is True
    assert detalle['documentos'][0]['activo'] is True
    # El snapshot del período abierto conserva la clasificación legal y el estado activo del cargo.
    from apps.postulacion.infrastructure.models.periodo_models import PeriodoCaptacionModel
    snap = PeriodoCaptacionModel.objects.get(pk=pid).snapshot
    assert snap['documentos'][0]['requiere_juridica'] is True
    assert snap['puestos'][0]['activo'] is True

def test_detalle_y_listado_de_puestos_no_agregan_consultas_por_puesto():
    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    c = cliente(VER, GESTIONAR)
    con_muchos = crear_periodo(c)
    for i in range(5):
        puesto_id = crear_puesto(c, con_muchos, f'Cargo {i}')
        c.post(f'{BASE}/puestos/{puesto_id}/requisitos/', {
            'categoria': 'DESEABLE', 'campo': 'estudios', 'operador': 'TIENE',
            'descripcion': f'Requisito {i}',
        }, format='json')
    con_uno = crear_periodo(c)
    crear_puesto(c, con_uno, 'Cargo único')

    def contar(url):
        with CaptureQueriesContext(connection) as consultas:
            r = c.get(url)
        assert r.status_code == 200, r.content
        return len(consultas)

    assert contar(f'{BASE}/periodos/{con_muchos}/') == contar(f'{BASE}/periodos/{con_uno}/')
    assert contar(f'{BASE}/periodos/{con_muchos}/puestos/') == contar(f'{BASE}/periodos/{con_uno}/puestos/')


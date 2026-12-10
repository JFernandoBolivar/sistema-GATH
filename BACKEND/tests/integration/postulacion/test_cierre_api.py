"""Verificación documental y onboarding del expediente (A7) por la API, contra la BD."""
import pytest

from apps.postulacion.infrastructure.models.expediente_models import ExpedientePostulacionModel
from tests.integration.postulacion import test_postulaciones_cargo_api as h

pytestmark = pytest.mark.django_db
BASE = h.BASE


def test_verificacion_documental_y_onboarding():
    c = h.cliente(h.VER, h.GESTIONAR, h.VER_BANDEJA, h.VERIFICAR)
    pid = h.crear_periodo(c)
    h.crear_puesto(c, pid)
    doc = c.post(f'{BASE}/periodos/{pid}/documentos/', {
        'tipo': 'TITULO', 'nombre': 'Título universitario', 'obligatorio': True, 'etapa': 'VERIFICACION',
    }, format='json')
    assert doc.status_code == 201, doc.content
    doc_id = doc.json()['data']['id']
    h.abrir(c, pid)
    exp = h.crear_expediente('11111111', estado='EN_CAPTURA')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(periodo_id=pid)

    lista = c.get(f'{BASE}/expedientes/{exp}/verificacion/')
    assert lista.status_code == 200, lista.content
    assert lista.json()['data'][0]['documento_nombre'] == 'Título universitario'
    assert lista.json()['data'][0]['estado'] == 'PENDIENTE'

    r = c.post(f'{BASE}/expedientes/{exp}/verificacion/', {
        'documento_requerido_id': doc_id, 'estado': 'VERIFICADO', 'observaciones': 'Título cotejado',
    }, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['estado'] == 'VERIFICADO'
    assert c.get(f'{BASE}/expedientes/{exp}/verificacion/').json()['data'][0]['estado'] == 'VERIFICADO'

    assert c.get(f'{BASE}/expedientes/{exp}/onboarding/').json()['data'] == []
    r = c.post(f'{BASE}/expedientes/{exp}/onboarding/estandar/', {}, format='json')
    assert r.status_code == 200, r.content
    tareas = r.json()['data']
    assert len(tareas) == 5
    tarea_id = tareas[0]['id']

    r = c.patch(f'{BASE}/tareas/{tarea_id}/', {'estado': 'COMPLETADA', 'evidencia': 'Contrato firmado'}, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['estado'] == 'COMPLETADA'
    assert r.json()['data']['completada_en'] is not None

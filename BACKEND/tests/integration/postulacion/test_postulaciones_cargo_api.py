"""Postulaciones por cargo (A4): principal, alternativas y reasignación por API, contra la BD."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.postulacion.infrastructure.models.expediente_models import (
    ExpedientePostulacionModel,
    PostulanteModel,
)
from apps.postulacion.infrastructure.models.periodo_models import PostulacionCargoModel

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


def cliente(*permisos, cedula='20000001'):
    c = APIClient()
    c.force_authenticate(user=Personal(permisos, cedula=cedula))
    return c


def fechas():
    ahora = timezone.now()
    return (ahora + timedelta(days=1)).isoformat(), (ahora + timedelta(days=30)).isoformat()


def crear_periodo(c, nombre='Convocatoria A4') -> str:
    apertura, cierre = fechas()
    r = c.post(f'{BASE}/periodos/', {
        'nombre': nombre, 'fecha_apertura': apertura, 'fecha_cierre': cierre,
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
        numero=f'EXP-A4-{cedula}', postulante=postulante, estado=estado, creado_por='20000001',
    )
    return str(exp.pk)


def test_principal_alternativas_y_reasignacion():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid, 'Analista de redes')
    p2 = crear_puesto(c, pid, 'Analista de sistemas')
    p3 = crear_puesto(c, pid, 'Analista de datos')
    p4 = crear_puesto(c, pid, 'Analista de soporte')
    abrir(c, pid)
    exp = crear_expediente()

    r = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json')
    assert r.status_code == 201, r.content
    principal = r.json()['data']
    assert principal['prioridad'] == 'PRINCIPAL' and principal['puesto_titulo'] == 'Analista de redes'
    assert ExpedientePostulacionModel.objects.get(pk=exp).cargo_propuesto_texto == 'Analista de redes'

    assert c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p2}, format='json').status_code == 201
    assert c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p3}, format='json').status_code == 201
    # Tercera alternativa: el período admite 2.
    assert c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p4}, format='json').status_code == 409

    r = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p2}, format='json')
    assert r.status_code == 409  # ya está postulado a ese cargo

    r = c.patch(f'{BASE}/postulaciones/{principal["id"]}/', {
        'elegibilidad': 'CUMPLE', 'observaciones': 'Cumple los requisitos',
    }, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['elegibilidad'] == 'CUMPLE'

    r = c.post(f'{BASE}/postulaciones/{principal["id"]}/reasignar/', {
        'puesto_id': p4, 'motivo': 'El cargo original ya no está disponible',
    }, format='json')
    assert r.status_code == 201, r.content
    nueva = r.json()['data']
    assert nueva['prioridad'] == 'REASIGNADA' and nueva['puesto_titulo'] == 'Analista de soporte'
    anterior = PostulacionCargoModel.objects.get(pk=principal['id'])
    assert anterior.estado == 'REASIGNADA' and 'no está disponible' in anterior.motivo
    assert ExpedientePostulacionModel.objects.get(pk=exp).cargo_propuesto_texto == 'Analista de soporte'


def test_reasignacion_fusiona_con_alternativa_existente():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid, 'Analista de redes')
    p2 = crear_puesto(c, pid, 'Analista de sistemas')
    abrir(c, pid)
    exp = crear_expediente('11112222')
    principal = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json').json()['data']
    alternativa = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p2}, format='json').json()['data']
    assert c.patch(f'{BASE}/postulaciones/{alternativa["id"]}/', {
        'elegibilidad': 'CUMPLE', 'observaciones': 'Evaluación previa conservada',
    }, format='json').status_code == 200

    r = c.post(f'{BASE}/postulaciones/{principal["id"]}/reasignar/', {
        'puesto_id': p2, 'motivo': 'Se prioriza el otro cargo',
    }, format='json')
    assert r.status_code == 201, r.content
    fusionada = r.json()['data']
    assert fusionada['id'] == alternativa['id']
    assert fusionada['prioridad'] == 'PRINCIPAL' and fusionada['estado'] == 'ACTIVA'
    assert fusionada['elegibilidad'] == 'CUMPLE' and fusionada['observaciones'] == 'Evaluación previa conservada'
    assert PostulacionCargoModel.objects.get(pk=principal['id']).estado == 'REASIGNADA'
    assert PostulacionCargoModel.objects.filter(expediente_id=exp, puesto_id=p2, estado='ACTIVA').count() == 1


def test_onboarding_vinculado_al_trabajador_por_cedula():
    from apps.postulacion.infrastructure.repositories.repo_periodos_orm import (
        RepoPeriodosCaptacionORM,
    )

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    exp = crear_expediente('33334444')
    r = c.post(f'{BASE}/expedientes/{exp}/onboarding/', {'titulo': 'Firma del contrato'}, format='json')
    assert r.status_code == 201, r.content

    repo = RepoPeriodosCaptacionORM()
    assert repo.vincular_empleado(exp, '33334444') == 1
    r = c.get(f'{BASE}/onboarding-empleado/33334444/')
    assert r.status_code == 200, r.content
    tareas = r.json()['data']
    assert len(tareas) == 1 and tareas[0]['empleado_cedula'] == '33334444'


def test_excepcion_documental_solicitar_autorizar_y_cubrir_pendientes():
    from apps.postulacion.infrastructure.repositories.repo_periodos_orm import (
        RepoPeriodosCaptacionORM,
    )

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR, 'postulacion.solicitar_excepcion_documental')
    pid = crear_periodo(c)
    r = c.post(f'{BASE}/periodos/{pid}/documentos/', {
        'tipo': 'TITULO', 'nombre': 'Título universitario', 'obligatorio': True, 'etapa': 'VERIFICACION',
    }, format='json')
    assert r.status_code == 201, r.content
    documento = r.json()['data']['id']
    crear_puesto(c, pid, 'Analista')
    abrir(c, pid)
    exp = crear_expediente('55556666')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(periodo_id=pid)
    assert RepoPeriodosCaptacionORM().pendientes_para_contratar(exp)

    r = c.post(f'{BASE}/expedientes/{exp}/excepciones/', {
        'motivo': 'Orden superior para iniciar funciones', 'autoridad': 'Dirección General',
        'referencia': 'MEM-2026-001', 'documentos': [documento],
    }, format='json')
    assert r.status_code == 201, r.content
    excepcion = r.json()['data']
    assert excepcion['estado'] == 'SOLICITADA' and excepcion['documentos'] == [documento]

    # Captación no puede autorizar: el permiso es de Dirección/Administración.
    assert c.post(f'{BASE}/excepciones/{excepcion["id"]}/autorizar/', {}, format='json').status_code == 403
    autorizador = cliente(
        'postulacion.ver_bandeja', 'postulacion.autorizar_excepcion_documental', cedula='20000002',
    )
    r = autorizador.post(f'{BASE}/excepciones/{excepcion["id"]}/autorizar/', {}, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['estado'] == 'VIGENTE'
    assert RepoPeriodosCaptacionORM().pendientes_para_contratar(exp) == []


def test_excepcion_legal_exige_aprobacion_juridica():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR, 'postulacion.solicitar_excepcion_documental')
    pid = crear_periodo(c)
    r = c.post(f'{BASE}/periodos/{pid}/documentos/', {
        'tipo': 'ANTECEDENTES', 'nombre': 'Antecedentes penales', 'obligatorio': True,
        'etapa': 'VERIFICACION', 'requiere_juridica': True,
    }, format='json')
    documento = r.json()['data']['id']
    crear_puesto(c, pid, 'Analista')
    abrir(c, pid)
    exp = crear_expediente('77778888')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(periodo_id=pid)
    r = c.post(f'{BASE}/expedientes/{exp}/excepciones/', {
        'motivo': 'Caso excepcional', 'autoridad': 'Dirección General', 'referencia': 'MEM-2',
        'documentos': [documento],
    }, format='json')
    excepcion = r.json()['data']
    autorizador = cliente(
        'postulacion.ver_bandeja', 'postulacion.autorizar_excepcion_documental', cedula='20000002',
    )
    assert autorizador.post(f'{BASE}/excepciones/{excepcion["id"]}/autorizar/', {}, format='json').status_code == 400
    r = autorizador.post(f'{BASE}/excepciones/{excepcion["id"]}/autorizar/', {
        'aprobacion_juridica': True, 'referencia_juridica': 'OPINION-JUR-2026-04',
    }, format='json')
    assert r.status_code == 200, r.content
    assert r.json()['data']['aprobacion_juridica'] is True


def test_reasignacion_a_otro_periodo_falla_y_permisos():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid)
    otro = crear_periodo(c, 'Otro período')
    p_otro = crear_puesto(c, otro, 'Cargo ajeno')
    abrir(c, pid)
    abrir(c, otro)
    exp = crear_expediente('87654321')
    r = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json')
    post = r.json()['data']['id']

    r = c.post(f'{BASE}/postulaciones/{post}/reasignar/', {'puesto_id': p_otro, 'motivo': 'Cambio'}, format='json')
    assert r.status_code == 400

    solo_ver = cliente(VER_BANDEJA)
    assert solo_ver.get(f'{BASE}/expedientes/{exp}/postulaciones/').status_code == 200
    assert solo_ver.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1}, format='json').status_code == 403


def test_el_postulante_elige_solo_si_el_periodo_lo_permite():
    from apps.postulacion.application.use_cases.postulaciones_cargo import (
        cargos_disponibles_postulante,
        elegir_cargos_postulante,
    )
    from apps.postulacion.infrastructure.models.periodo_models import (
        PeriodoCaptacionModel,
    )
    from apps.postulacion.infrastructure.repositories.repo_periodos_orm import (
        RepoPeriodosCaptacionORM,
    )
    from apps.postulacion.infrastructure.repositories.repo_postulacion_orm import (
        RepoPostulacionORM,
    )

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid, 'Analista de redes')
    p2 = crear_puesto(c, pid, 'Analista de sistemas')
    PeriodoCaptacionModel.objects.filter(pk=pid).update(permite_postulante_elegir=True)
    abrir(c, pid)
    exp = crear_expediente('55555555', estado='EN_CAPTURA')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(periodo_id=pid)

    repo, repo_exp = RepoPeriodosCaptacionORM(), RepoPostulacionORM()
    disponibles = cargos_disponibles_postulante(repo, repo_exp, expediente_id=exp)
    assert disponibles.puede_elegir is True and len(disponibles.puestos) == 2

    elegidas = elegir_cargos_postulante(
        repo, repo_exp, expediente_id=exp, principal_id=p1, alternativas_ids=[p2], actor_cedula='55555555',
    )
    assert {p.prioridad.value for p in elegidas} == {'PRINCIPAL', 'ALTERNATIVA'}
    assert ExpedientePostulacionModel.objects.get(pk=exp).cargo_propuesto_texto == 'Analista de redes'

    PeriodoCaptacionModel.objects.filter(pk=pid).update(permite_postulante_elegir=False)
    assert cargos_disponibles_postulante(repo, repo_exp, expediente_id=exp).puede_elegir is False


def test_captacion_puede_asignar_periodo_sin_cargo():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    crear_puesto(c, pid)
    abrir(c, pid)
    exp = crear_expediente('44444444', estado='EN_CAPTURA')
    r = c.post(f'{BASE}/expedientes/{exp}/periodo/', {'periodo_id': pid}, format='json')
    assert r.status_code == 200, r.content
    assert str(ExpedientePostulacionModel.objects.get(pk=exp).periodo_id) == pid


def test_los_bloques_ventana1_del_periodo_se_copian_al_expediente():
    from apps.postulacion.infrastructure.models.periodo_models import (
        PeriodoCaptacionModel,
    )

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    crear_puesto(c, pid)
    PeriodoCaptacionModel.objects.filter(pk=pid).update(bloques_ventana1={
        'academico': 'OBLIGATORIO', 'experiencia': 'OPCIONAL', 'cv': 'OCULTO',
    })
    abrir(c, pid)
    exp = crear_expediente('33333333', estado='EN_CAPTURA')
    assert c.post(f'{BASE}/expedientes/{exp}/periodo/', {'periodo_id': pid}, format='json').status_code == 200
    assert ExpedientePostulacionModel.objects.get(pk=exp).bloques_ventana1['academico'] == 'OBLIGATORIO'


def test_evaluacion_automatica_de_requisitos():
    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid, 'Analista de redes')
    c.post(f'{BASE}/puestos/{p1}/requisitos/', {
        'categoria': 'LEGAL', 'campo': 'academico.nivel', 'operador': 'IGUAL', 'valor': 'Universitario',
        'descripcion': 'Título universitario', 'justificacion': 'Ley de telecomunicaciones',
    }, format='json')
    abrir(c, pid)
    exp = crear_expediente('22222222')
    ExpedientePostulacionModel.objects.filter(pk=exp).update(
        periodo_id=pid, datos_ventana1={'academico': {'nivel': 'Universitario', 'titulo': 'Ingeniería'}},
    )
    r = c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json')
    post = r.json()['data']['id']
    ev = c.get(f'{BASE}/postulaciones/{post}/evaluacion/').json()['data']
    assert ev['resultado_sugerido'] == 'CUMPLE'
    assert ev['requisitos'][0]['resultado'] == 'CUMPLE'
    assert ev['resumen'] == {'cumple': 1, 'no_cumple': 0, 'no_evaluable': 0}
    post_row = ExpedientePostulacionModel.objects.get(pk=exp)
    assert post_row is not None
    from apps.postulacion.infrastructure.models.periodo_models import (
        PostulacionCargoModel,
    )
    assert PostulacionCargoModel.objects.get(pk=post).resultado_sugerido == 'CUMPLE'


def test_metricas_y_auditoria_del_periodo():
    from core.infrastructure.models.auditoria import AuditoriaLog

    c = cliente(VER, GESTIONAR, VER_BANDEJA, VERIFICAR)
    pid = crear_periodo(c)
    p1 = crear_puesto(c, pid)
    abrir(c, pid)
    exp = crear_expediente('99999999')
    c.post(f'{BASE}/expedientes/{exp}/postulaciones/', {'puesto_id': p1, 'prioridad': 'PRINCIPAL'}, format='json')

    m = c.get(f'{BASE}/periodos/{pid}/metricas/').json()['data']
    assert m['puestos'] == 1 and m['plazas'] == 1
    assert m['expedientes'] == 1 and m['postulaciones'] == 1 and m['principales'] == 1
    assert AuditoriaLog.objects.filter(accion='PERIODO_CREADO', recurso_id=pid).exists()
    assert AuditoriaLog.objects.filter(accion='PERIODO_ABIERTO', recurso_id=pid).exists()

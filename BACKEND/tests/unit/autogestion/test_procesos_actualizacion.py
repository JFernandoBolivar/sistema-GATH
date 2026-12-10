"""Procesos de actualización iniciados por RRHH: reglas de dominio y apertura/cierre/prórroga."""
from dataclasses import replace
from datetime import datetime, timedelta, timezone

import pytest

from apps.autogestion.application.use_cases.procesos_actualizacion import (
    abrir_proceso,
    abrir_procesos_programados,
    anular_proceso,
    cerrar_proceso,
    conciliar_alcance_procesos,
    crear_proceso,
    enviar_recordatorios,
    prorrogar_proceso,
)
from apps.autogestion.domain.entities.proceso_actualizacion import (
    AlcanceProceso,
    ProcesoActualizacion,
)
from apps.autogestion.domain.entities.solicitud_actualizacion import SolicitudActualizacion
from apps.autogestion.domain.value_objects.estado_proceso_actualizacion import EstadoProcesoActualizacion
from apps.autogestion.domain.value_objects.estado_solicitud import EstadoSolicitud
from core.domain.exceptions import ConflictError, ValidationError

AHORA = datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc)
CIERRE = AHORA + timedelta(days=10)


class FakeRepoProcesos:
    def __init__(self):
        self.items: dict[str, ProcesoActualizacion] = {}
        self.prorrogas = []

    def crear(self, proceso):
        proceso = replace(proceso, id=f'p{len(self.items) + 1}')
        self.items[proceso.id] = proceso
        return proceso

    def obtener(self, proceso_id, bloquear=False):
        return self.items.get(proceso_id)

    def guardar(self, proceso, version_esperada):
        proceso = replace(proceso, version=version_esperada + 1)
        self.items[proceso.id] = proceso
        return proceso

    def listar(self, estado, limite, desplazamiento):
        items = [p for p in self.items.values() if not estado or p.estado.value == estado]
        return items, len(items)

    def listar_abiertos(self):
        return [p for p in self.items.values() if p.estado is EstadoProcesoActualizacion.ABIERTO]

    def listar_abiertos_vencidos(self, ahora):
        return [p for p in self.listar_abiertos() if p.fecha_cierre < ahora]

    def listar_borradores_programados(self, ahora):
        return [
            p for p in self.items.values()
            if p.estado is EstadoProcesoActualizacion.BORRADOR and p.fecha_apertura <= ahora
        ]

    def agregar_prorroga(self, prorroga):
        prorroga = replace(prorroga, id=f'pr{len(self.prorrogas) + 1}')
        self.prorrogas.append(prorroga)
        return prorroga

    def obtener_prorroga(self, prorroga_id):
        return next((p for p in self.prorrogas if p.id == prorroga_id), None)

    def marcar_prorroga_reemplazada(self, prorroga_id, reemplazada_por, ahora):
        for i, p in enumerate(self.prorrogas):
            if p.id == prorroga_id:
                self.prorrogas[i] = replace(p, reemplazada_por=reemplazada_por, reemplazada_en=ahora)

    def listar_prorrogas(self, proceso_id):
        return [p for p in self.prorrogas if p.proceso_id == proceso_id]


class FakeRepoSolicitudes:
    def __init__(self):
        self.items: dict[str, SolicitudActualizacion] = {}
        self._n = 0

    def _nuevo_id(self):
        self._n += 1
        return f's{self._n}'

    def guardar(self, solicitud, version_esperada):
        self.items[solicitud.id] = replace(solicitud, version=version_esperada + 1)
        return self.items[solicitud.id]

    def crear_muchas(self, solicitudes):
        for s in solicitudes:
            nuevo_id = self._nuevo_id()
            self.items[nuevo_id] = replace(s, id=nuevo_id)
        return len(solicitudes)

    def mapa_abiertas(self, cedulas):
        abiertos = {'SOLICITADA', 'HABILITADA', 'DEVUELTA', 'ENVIADA'}
        mapa: dict[str, list[SolicitudActualizacion]] = {}
        for s in self.items.values():
            if s.cedula in cedulas and s.estado.value in abiertos:
                mapa.setdefault(s.cedula, []).append(s)
        return mapa

    def guardar_bloque(self, solicitudes):
        for s in solicitudes:
            self.items[s.id] = s

    def extender_ventana_de_proceso(self, proceso_id, nueva_fin, cedula=None):
        total = 0
        for i, s in self.items.items():
            if s.proceso_id == proceso_id and s.estado in (
                EstadoSolicitud.HABILITADA, EstadoSolicitud.DEVUELTA,
            ) and (not cedula or s.cedula == cedula):
                self.items[i] = replace(s, ventana_fin=nueva_fin)
                total += 1
        return total

    def revivir_vencidas_de_proceso(self, proceso_id, nueva_fin, ahora, cedula=None):
        total = 0
        for i, s in self.items.items():
            if s.proceso_id == proceso_id and s.estado is EstadoSolicitud.EXPIRADA and (
                not cedula or s.cedula == cedula
            ):
                self.items[i] = replace(s, estado=EstadoSolicitud.HABILITADA, ventana_fin=nueva_fin)
                total += 1
        return total

    def listar_de_proceso(self, proceso_id, estados=None):
        return [
            s for s in self.items.values()
            if s.proceso_id == proceso_id and (not estados or s.estado.value in estados)
        ]

    def cobertura_de_proceso(self, proceso_id):
        return {'por_estado': {}, 'por_dependencia': []}

    def cedulas_participantes(self, proceso_id):
        return {
            s.cedula for s in self.items.values()
            if s.proceso_id == proceso_id
        }


class FakeLector:
    def __init__(self, cedulas):
        self.cedulas = cedulas
        self.alcances = []

    def cedulas_en_alcance(self, alcance):
        self.alcances.append(alcance)
        return list(self.cedulas)

    def catalogo_unidades(self):
        return {}


class FakePublicador:
    def __init__(self):
        self.eventos = []

    def publicar(self, evento):
        self.eventos.append(evento)


def _proceso(repo, **cambios):
    datos = {
        'nombre': 'Actualización 2026',
        'fecha_apertura': AHORA,
        'fecha_cierre': CIERRE,
        'campos': ('employee.telefono_movil',),
        'actor': '1001',
        'alcance': AlcanceProceso(todos=True),
        'dias_recordatorio': (3,),
    }
    datos.update(cambios)
    return crear_proceso(repo, None, **datos)


def test_alcance_exige_algun_criterio():
    with pytest.raises(ValidationError, match='alcance'):
        AlcanceProceso()


def test_alcance_es_activo_por_defecto_y_permite_pasivos_o_ambos():
    with pytest.raises(ValidationError, match='condición'):
        AlcanceProceso(todos=True, condiciones=())
    with pytest.raises(ValidationError, match='condición'):
        AlcanceProceso(todos=True, condiciones=('PASIVO', 'PASIVO', 'INVENTADO'))
    pasivos = AlcanceProceso(todos=True, condiciones=('PASIVO',))
    assert pasivos.a_dict()['condiciones'] == ['PASIVO']
    por_defecto = AlcanceProceso.desde_dict({'todos': True})
    assert por_defecto.condiciones == ('ACTIVO',)
    ambos = AlcanceProceso(todos=True, condiciones=('ACTIVO', 'PASIVO'))
    assert ambos.condiciones == ('ACTIVO', 'PASIVO')


def test_proceso_valida_fechas_y_campos():
    with pytest.raises(ValidationError, match='cierre'):
        ProcesoActualizacion(
            id='', nombre='X', fecha_apertura=CIERRE, fecha_cierre=AHORA,
            campos=('employee.telefono_movil',), alcance=AlcanceProceso(todos=True),
        )
    with pytest.raises(ValidationError, match='no autogestionables'):
        ProcesoActualizacion(
            id='', nombre='X', fecha_apertura=AHORA, fecha_cierre=CIERRE,
            campos=('inventado.campo',), alcance=AlcanceProceso(todos=True),
        )


def test_abrir_materializa_una_solicitud_por_trabajador():
    repo, sol, lector, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakeLector(['1', '2']), FakePublicador()
    proceso = _proceso(repo)

    abierto, creadas, fusionadas = abrir_proceso(repo, sol, lector, pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)

    assert abierto.estado is EstadoProcesoActualizacion.ABIERTO
    assert abierto.total_alcance == 2
    assert (creadas, fusionadas) == (2, 0)
    assert {s.cedula for s in sol.items.values()} == {'1', '2'}
    assert all(s.estado is EstadoSolicitud.HABILITADA for s in sol.items.values())
    assert all(s.proceso_id == proceso.id and s.origen == 'PROCESO' for s in sol.items.values())
    assert len(pub.eventos) == 1
    assert pub.eventos[0].detalle['cedulas'] == ['1', '2']


def test_abrir_fusiona_la_solicitud_abierta_y_omite_la_enviada():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    lector = FakeLector(['1', '2'])
    abierta = SolicitudActualizacion(
        id='s-existente', cedula='1', estado=EstadoSolicitud.HABILITADA, secciones_solicitadas=('contacto',),
        motivo='propia', campos_solicitados=('employee.correo',), campos_habilitados=('employee.correo',),
        ventana_fin=AHORA + timedelta(days=2),
    )
    enviada = SolicitudActualizacion(
        id='s-enviada', cedula='2', estado=EstadoSolicitud.ENVIADA, secciones_solicitadas=('contacto',),
        motivo='propia',
    )
    sol.items = {'s-existente': abierta, 's-enviada': enviada}
    proceso = _proceso(repo)

    _, creadas, fusionadas = abrir_proceso(repo, sol, lector, pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)

    assert (creadas, fusionadas) == (0, 1)
    fusionada = sol.items['s-existente']
    assert fusionada.ventana_fin == CIERRE
    assert 'employee.telefono_movil' in fusionada.campos_habilitados
    assert sol.items['s-enviada'].estado is EstadoSolicitud.ENVIADA


def test_dos_procesos_simultaneos_fusionan_campos_sin_duplicar_filas():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    lector = FakeLector(['1'])
    primero = _proceso(repo, campos=('employee.telefono_movil',))
    segundo = _proceso(repo, nombre='Segundo proceso', campos=('employee.telefono_habitacion',))

    abrir_proceso(repo, sol, lector, pub, proceso_id=primero.id, actor='1001', ahora=AHORA)
    _, creadas, fusionadas = abrir_proceso(
        repo, sol, lector, pub, proceso_id=segundo.id, actor='1001', ahora=AHORA,
    )

    assert (creadas, fusionadas) == (0, 1)
    assert len(sol.items) == 1
    fusionada = next(iter(sol.items.values()))
    assert fusionada.campos_habilitados == (
        'employee.telefono_movil', 'employee.telefono_habitacion',
    )
    assert fusionada.ventana_fin == CIERRE


def test_apertura_programada_abre_al_llegar_la_fecha():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    lector = FakeLector(['1'])
    proceso = _proceso(repo, fecha_apertura=AHORA + timedelta(hours=2))

    assert abrir_procesos_programados(repo, sol, lector, pub, ahora=AHORA) == 0
    assert repo.items[proceso.id].estado is EstadoProcesoActualizacion.BORRADOR

    assert abrir_procesos_programados(repo, sol, lector, pub, ahora=AHORA + timedelta(hours=3)) == 1
    assert repo.items[proceso.id].estado is EstadoProcesoActualizacion.ABIERTO


def test_cerrar_expira_las_no_enviadas():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1', '2']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    sol.items['s1'] = replace(sol.items['s1'], estado=EstadoSolicitud.ENVIADA)

    cerrado, expiradas = cerrar_proceso(repo, sol, pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)

    assert cerrado.estado is EstadoProcesoActualizacion.CERRADO
    assert expiradas == 1
    estados = sorted(s.estado.value for s in sol.items.values())
    assert estados == ['ENVIADA', 'EXPIRADA']


def test_prorroga_general_extiende_y_reabre():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1', '2']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    sol.items['s1'] = replace(sol.items['s1'], estado=EstadoSolicitud.EXPIRADA)
    nueva = CIERRE + timedelta(days=5)

    prorroga = prorrogar_proceso(
        repo, sol, pub, proceso_id=proceso.id, nueva_fecha_limite=nueva, motivo='Ampliación autorizada',
        actor='1001', ahora=AHORA,
    )

    assert prorroga.general
    assert any(s.estado is EstadoSolicitud.HABILITADA for s in sol.items.values())
    assert all(s.ventana_fin == nueva for s in sol.items.values())


def test_prorroga_individual_no_toca_a_los_demas():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1', '2']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    nueva = CIERRE + timedelta(days=3)

    prorrogar_proceso(
        repo, sol, pub, proceso_id=proceso.id, nueva_fecha_limite=nueva, motivo='Caso puntual',
        actor='1001', ahora=AHORA, cedula='1',
    )

    ventanas = {s.cedula: s.ventana_fin for s in sol.items.values()}
    assert ventanas['1'] == nueva
    assert ventanas['2'] == CIERRE


def test_no_se_prorroga_dos_veces_el_mismo_alcance():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    prorrogar_proceso(
        repo, sol, pub, proceso_id=proceso.id, nueva_fecha_limite=CIERRE + timedelta(days=2),
        motivo='Primera prórroga', actor='1001', ahora=AHORA,
    )

    with pytest.raises(ConflictError, match='vigente'):
        prorrogar_proceso(
            repo, sol, pub, proceso_id=proceso.id, nueva_fecha_limite=CIERRE + timedelta(days=4),
            motivo='Segunda prórroga', actor='1001', ahora=AHORA,
        )


def test_recordatorios_solo_el_dia_configurado():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo, dias_recordatorio=(3,))
    abrir_proceso(repo, sol, FakeLector(['1', '2']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    sol.items['s1'] = replace(sol.items['s1'], estado=EstadoSolicitud.ENVIADA)
    pub.eventos.clear()

    tres_dias_antes = CIERRE - timedelta(days=3)
    avisos = enviar_recordatorios(repo, sol, pub, ahora=tres_dias_antes)

    assert avisos == 1
    assert pub.eventos[0].detalle['cedulas'] == ['2']


def test_conciliacion_incorpora_solo_a_los_nuevos():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    lector = FakeLector(['1'])
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, lector, pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    assert len(sol.items) == 1

    lector.cedulas = ['1', '2', '3']
    incorporados = conciliar_alcance_procesos(repo, sol, lector, pub, ahora=AHORA + timedelta(days=1))

    assert incorporados == 2
    assert sorted(s.cedula for s in sol.items.values()) == ['1', '2', '3']
    assert repo.items[proceso.id].total_alcance == 3


def test_conciliacion_no_duplica_ni_toca_una_enviada():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    lector = FakeLector(['1', '2'])
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, lector, pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    sol.items['s1'] = replace(sol.items['s1'], estado=EstadoSolicitud.ENVIADA)

    incorporados = conciliar_alcance_procesos(repo, sol, lector, pub, ahora=AHORA + timedelta(days=1))

    assert incorporados == 0
    assert len(sol.items) == 2


def test_anular_expira_pendientes_y_conserva_las_enviadas():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1', '2']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)
    sol.items['s1'] = replace(sol.items['s1'], estado=EstadoSolicitud.ENVIADA)
    pub.eventos.clear()

    anulado, expiradas = anular_proceso(
        repo, sol, pub, proceso_id=proceso.id, motivo='Campaña reemplazada por otro proceso',
        actor='1001', ahora=AHORA,
    )

    assert anulado.estado is EstadoProcesoActualizacion.ANULADO
    assert anulado.motivo_anulacion == 'Campaña reemplazada por otro proceso'
    assert expiradas == 1
    assert sorted(s.estado.value for s in sol.items.values()) == ['ENVIADA', 'EXPIRADA']
    assert [e.tipo.value for e in pub.eventos] == ['autogestion.proceso_anulado']


def test_no_se_anula_sin_motivo_ni_se_edita_un_anulado():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo)
    abrir_proceso(repo, sol, FakeLector(['1']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)

    with pytest.raises(ValidationError, match='motivo'):
        anular_proceso(repo, sol, pub, proceso_id=proceso.id, motivo='   ', actor='1001', ahora=AHORA)

    anulado, _ = anular_proceso(
        repo, sol, pub, proceso_id=proceso.id, motivo='Motivo válido', actor='1001', ahora=AHORA,
    )
    with pytest.raises(ConflictError, match='anulado'):
        anulado.editar(descripcion='otra')
    with pytest.raises(ConflictError, match='BORRADOR|prorroga'):
        prorrogar_proceso(
            repo, sol, pub, proceso_id=proceso.id, nueva_fecha_limite=CIERRE + timedelta(days=3),
            motivo='No debe permitirse', actor='1001', ahora=AHORA,
        )


def test_el_aviso_interno_se_emite_aunque_el_correo_este_apagado():
    repo, sol, pub = FakeRepoProcesos(), FakeRepoSolicitudes(), FakePublicador()
    proceso = _proceso(repo, notificar_al_abrir=False)

    abrir_proceso(repo, sol, FakeLector(['1']), pub, proceso_id=proceso.id, actor='1001', ahora=AHORA)

    assert len(pub.eventos) == 1
    assert pub.eventos[0].detalle['correo'] is False


def test_el_correo_es_opt_in_por_defecto():
    proceso = ProcesoActualizacion(
        id='p1', nombre='Actualización', fecha_apertura=AHORA, fecha_cierre=CIERRE,
        campos=('employee.telefono_movil',),
    )

    assert proceso.alcance.condiciones == ('ACTIVO',)
    assert proceso.notificar_al_abrir is False
    assert proceso.notificar_recordatorios is False
    assert proceso.notificar_prorrogas is False
    assert proceso.notificar_al_cerrar is False

"""Casos de uso de fe de vida con repositorios en memoria (C3, C17, C19). Sin Django ni PostgreSQL."""
from datetime import timedelta

import pytest

from apps.fe_de_vida.application.use_cases import consultas, procesos, revision
from apps.fe_de_vida.application.use_cases import solicitudes_pasivo as sp
from apps.fe_de_vida.domain.entities.cambio_acta import CambioActa
from apps.fe_de_vida.domain.entities.filtros import FiltroBandeja
from apps.fe_de_vida.domain.entities.proceso import ResumenProrrogas
from apps.fe_de_vida.domain.services.reglas_proceso import prorroga_vigente
from apps.fe_de_vida.domain.value_objects.estados import EstadoProceso, EstadoSolicitud as E, ViaAprobacion
from core.domain.exceptions import (
    AlmacenamientoNoDisponible, ConflictError, NotFoundError, PermissionDeniedError, ValidationError,
)
from tests.unit.fe_de_vida.memoria import (
    ADMINISTRADORA, AHORA, ANALISTA, APERTURA, CIERRE, OTRA_ADMINISTRADORA, OTRO_PASIVO, PASIVO, LectorPasivosMem, Mundo,
    VerificadorMem,
)


@pytest.fixture
def m():
    return Mundo()


def iniciar(m, cedula=PASIVO, ahora=AHORA):
    return sp.iniciar_solicitud(m.procesos, m.solicitudes, m.verificador, m.alcance, proceso_id=m.proceso.id, cedula=cedula, ahora=ahora)


# ── Procesos (C17) ──
def test_proceso_nuevo_nace_borrador_y_se_abre(m):
    p = procesos.crear_proceso(m.procesos, nombre=' Fe de vida 2027 ', fecha_apertura=APERTURA, fecha_cierre=CIERRE, actor='1')
    assert p.estado is EstadoProceso.BORRADOR and p.nombre == 'Fe de vida 2027'
    assert procesos.abrir_proceso(m.procesos, m.publicador, proceso_id=p.id, actor='1').estado is EstadoProceso.ABIERTO
    assert 'fe_de_vida.proceso_abierto' in m.publicador.tipos()


def test_abrir_proceso_inexistente_o_ya_abierto_falla(m):
    with pytest.raises(NotFoundError):
        procesos.abrir_proceso(m.procesos, proceso_id='nada', actor='1')
    with pytest.raises(ConflictError):
        procesos.abrir_proceso(m.procesos, proceso_id=m.proceso.id, actor='1')


def test_cerrar_expira_borradores_y_repeticiones_sin_prorroga_pero_no_las_enviadas(m):
    borrador = iniciar(m)
    enviada = m.solicitud_enviada(OTRO_PASIVO)
    m.verificador.pasivos.add('777')
    con_prorroga = iniciar(m, '777')
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='777',
        nueva_fecha_limite=AHORA + timedelta(days=3), motivo='viaje', actor='1', ahora=AHORA,
    )
    cerrado, expiradas = procesos.cerrar_proceso(
        m.procesos, m.solicitudes, m.publicador, proceso_id=m.proceso.id, actor='1', ahora=AHORA,
    )
    assert cerrado.estado is EstadoProceso.CERRADO and expiradas == 1
    assert m.solicitudes.obtener(borrador.id).estado is E.EXPIRADA
    assert m.solicitudes.obtener(enviada.id).estado is E.PENDIENTE_REVISION
    assert m.solicitudes.obtener(con_prorroga.id).estado is E.BORRADOR


def test_cierre_automatico_solo_cierra_abiertos_vencidos(m):
    assert procesos.cerrar_procesos_vencidos(m.procesos, m.solicitudes, ahora=AHORA) == 0
    assert procesos.cerrar_procesos_vencidos(m.procesos, m.solicitudes, ahora=CIERRE + timedelta(minutes=1)) == 1
    assert m.procesos.obtener(m.proceso.id).estado is EstadoProceso.CERRADO


def test_prorroga_valida_fecha_motivo_y_estado(m):
    borrador = procesos.crear_proceso(m.procesos, nombre='x', fecha_apertura=APERTURA, fecha_cierre=CIERRE, actor='1')
    for kw, error in (
        ({'proceso_id': borrador.id, 'nueva_fecha_limite': CIERRE, 'motivo': 'm'}, ConflictError),
        ({'proceso_id': m.proceso.id, 'nueva_fecha_limite': AHORA - timedelta(days=1), 'motivo': 'm'}, ValidationError),
        ({'proceso_id': m.proceso.id, 'nueva_fecha_limite': CIERRE, 'motivo': ' '}, ValidationError),
    ):
        with pytest.raises(error):
            procesos.prorrogar_proceso(m.procesos, m.solicitudes, cedula=PASIVO, actor='1', ahora=AHORA, **kw)


def test_prorroga_en_lote_crea_una_por_cedula_y_rehabilita_sus_solicitudes(m):
    a, b = iniciar(m), iniciar(m, OTRO_PASIVO)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    assert m.solicitudes.obtener(a.id).estado is E.EXPIRADA
    assert m.solicitudes.obtener(b.id).estado is E.EXPIRADA
    futuro = AHORA + timedelta(days=5)
    creadas = procesos.prorrogar_proceso_varias(
        m.procesos, m.solicitudes, m.alcance, m.publicador,
        proceso_id=m.proceso.id, cedulas=[PASIVO, OTRO_PASIVO, PASIVO],
        nueva_fecha_limite=futuro, motivo='trámite en lote', actor='1', ahora=AHORA,
    )
    assert [p.cedula for p in creadas] == [PASIVO, OTRO_PASIVO]
    assert all(not p.general and p.nueva_fecha_limite == futuro for p in creadas)
    assert m.solicitudes.obtener(a.id).estado is E.BORRADOR
    assert m.solicitudes.obtener(b.id).estado is E.BORRADOR
    assert m.publicador.tipos().count('fe_de_vida.prorroga_concedida') == 2


def test_prorroga_en_lote_exige_pasivos_del_alcance_y_sin_vigente(m):
    futuro = AHORA + timedelta(days=5)
    with pytest.raises(ValidationError, match='al menos un pasivo'):
        procesos.prorrogar_proceso_varias(
            m.procesos, m.solicitudes, m.alcance, m.publicador,
            proceso_id=m.proceso.id, cedulas=['', ' '], nueva_fecha_limite=futuro,
            motivo='sin pasivos', actor='1', ahora=AHORA,
        )
    with pytest.raises(ValidationError, match='no pertenecen al alcance'):
        procesos.prorrogar_proceso_varias(
            m.procesos, m.solicitudes, m.alcance, m.publicador,
            proceso_id=m.proceso.id, cedulas=[PASIVO, '999'], nueva_fecha_limite=futuro,
            motivo='cédula ajena', actor='1', ahora=AHORA,
        )
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=futuro, motivo='ya vigente', actor='1', ahora=AHORA,
    )
    with pytest.raises(ConflictError, match=f'C.I. {PASIVO} ya tiene'):
        procesos.prorrogar_proceso_varias(
            m.procesos, m.solicitudes, m.alcance, m.publicador,
            proceso_id=m.proceso.id, cedulas=[PASIVO, OTRO_PASIVO], nueva_fecha_limite=futuro + timedelta(days=1),
            motivo='duplicada', actor='1', ahora=AHORA,
        )
    # La validación es previa: ninguna cédula del lote quedó prorrogada por el intento fallido.
    assert [p.cedula for p in m.procesos.listar_prorrogas(m.proceso.id)] == [PASIVO]


def test_prorroga_individual_rehabilita_solo_a_su_cedula_y_la_general_a_todos(m):
    a, b = iniciar(m), m.solicitudes.crear(
        __import__('apps.fe_de_vida.domain.entities.solicitud', fromlist=['x']).SolicitudFeDeVida(
            id='', proceso_id=m.proceso.id, cedula=OTRO_PASIVO,
        ),
    )
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    assert m.solicitudes.obtener(a.id).estado is E.EXPIRADA and m.solicitudes.obtener(b.id).estado is E.EXPIRADA
    futuro = AHORA + timedelta(days=5)
    procesos.prorrogar_proceso(m.procesos, m.solicitudes, m.publicador, proceso_id=m.proceso.id, cedula=PASIVO,
                               nueva_fecha_limite=futuro, motivo='enfermedad', actor='1', ahora=AHORA)
    assert m.solicitudes.obtener(a.id).estado is E.BORRADOR and m.solicitudes.obtener(b.id).estado is E.EXPIRADA
    procesos.prorrogar_proceso(m.procesos, m.solicitudes, m.publicador, proceso_id=m.proceso.id, cedula=None,
                               nueva_fecha_limite=futuro, motivo='general', actor='1', ahora=AHORA)
    assert m.solicitudes.obtener(b.id).estado is E.BORRADOR
    assert m.publicador.tipos().count('fe_de_vida.prorroga_concedida') == 2


def test_no_permite_dos_prorrogas_vigentes_del_mismo_alcance(m):
    futuro = AHORA + timedelta(days=3)
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='',
        nueva_fecha_limite=futuro, motivo='general', actor='1', ahora=AHORA,
    )
    with pytest.raises(ConflictError, match='Extiéndala'):
        procesos.prorrogar_proceso(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='',
            nueva_fecha_limite=futuro + timedelta(days=1), motivo='otra general', actor='1', ahora=AHORA,
        )
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=futuro + timedelta(days=2), motivo='individual', actor='1', ahora=AHORA,
    )
    with pytest.raises(ConflictError, match='Extiéndala'):
        procesos.prorrogar_proceso(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
            nueva_fecha_limite=futuro + timedelta(days=3), motivo='otra individual', actor='1', ahora=AHORA,
        )
    # General + individual de otra cédula sí coexisten.
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=OTRO_PASIVO,
        nueva_fecha_limite=futuro + timedelta(days=4), motivo='otra persona', actor='1', ahora=AHORA,
    )
    resumen = ResumenProrrogas.de(m.procesos.listar_prorrogas(m.proceso.id), AHORA)
    assert (resumen.total, resumen.vigentes, resumen.general_vigente, resumen.individuales_vigentes) == (3, 3, True, 2)
    assert resumen.hasta == futuro + timedelta(days=4)


def test_extender_reemplaza_la_vigente_y_conserva_el_historial(m):
    futuro = AHORA + timedelta(days=3)
    original = procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='',
        nueva_fecha_limite=futuro, motivo='original', actor='1', ahora=AHORA,
    )
    nueva = procesos.extender_prorroga(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=original.id,
        nueva_fecha_limite=futuro + timedelta(days=2), motivo='extensión', actor='1', ahora=AHORA,
    )
    prorrogas = m.procesos.listar_prorrogas(m.proceso.id)
    anterior = next(p for p in prorrogas if p.id == original.id)
    assert len(prorrogas) == 2
    assert anterior.estado(AHORA) == 'REEMPLAZADA' and anterior.reemplazada_por == nueva.id
    assert nueva.estado(AHORA) == 'VIGENTE'
    assert prorroga_vigente(prorrogas, PASIVO, AHORA).id == nueva.id
    resumen = ResumenProrrogas.de(prorrogas, AHORA)
    assert (resumen.total, resumen.vigentes, resumen.hasta) == (2, 1, nueva.nueva_fecha_limite)
    with pytest.raises(ConflictError):
        procesos.extender_prorroga(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=original.id,
            nueva_fecha_limite=futuro + timedelta(days=4), motivo='otra vez', actor='1', ahora=AHORA,
        )
    with pytest.raises(ConflictError, match='Extiéndala'):
        procesos.prorrogar_proceso(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='',
            nueva_fecha_limite=futuro + timedelta(days=5), motivo='duplicada', actor='1', ahora=AHORA,
        )


def test_extender_valida_fecha_propietario_y_vigencia(m):
    futuro = AHORA + timedelta(days=3)
    original = procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=futuro, motivo='original', actor='1', ahora=AHORA,
    )
    with pytest.raises(ValidationError):
        procesos.extender_prorroga(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=original.id,
            nueva_fecha_limite=futuro, motivo='igual', actor='1', ahora=AHORA,
        )
    with pytest.raises(ValidationError):
        procesos.extender_prorroga(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=original.id,
            nueva_fecha_limite=AHORA - timedelta(days=1), motivo='pasado', actor='1', ahora=AHORA,
        )
    with pytest.raises(NotFoundError):
        procesos.extender_prorroga(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id='no-existe',
            nueva_fecha_limite=futuro + timedelta(days=1), motivo='x', actor='1', ahora=AHORA,
        )
    vencida = procesos.extender_prorroga(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=original.id,
        nueva_fecha_limite=futuro + timedelta(days=2), motivo='extensión', actor='1', ahora=AHORA,
    )
    with pytest.raises(ConflictError):
        procesos.extender_prorroga(
            m.procesos, m.solicitudes, proceso_id=m.proceso.id, prorroga_id=vencida.id,
            nueva_fecha_limite=futuro + timedelta(days=20), motivo='vencida', actor='1',
            ahora=futuro + timedelta(days=10),
        )


# ── Trámite del pasivo (C3) ──
def test_solo_pasivos_inician_y_la_solicitud_es_unica_por_proceso(m):
    with pytest.raises(PermissionDeniedError):
        iniciar(m, '123')
    primera = iniciar(m)
    assert iniciar(m).id == primera.id and len(m.solicitudes.filas) == 1


def test_proceso_cerrado_sin_prorroga_rechaza_iniciar_guardar_subir_y_enviar(m):
    s = iniciar(m)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    with pytest.raises(ConflictError):
        iniciar(m, OTRO_PASIVO)
    with pytest.raises(ValidationError):  # expirada: ya no editable
        sp.guardar_borrador(m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO, cambios=[], ahora=AHORA)


def test_envio_en_proceso_cerrado_sin_prorroga_falla_y_con_prorroga_individual_pasa(m):
    s = iniciar(m)
    sp.subir_evidencia(m.procesos, m.solicitudes, m.storage, solicitud_id=s.id, cedula=PASIVO,
                       contenido=b'x', mime='image/png', origen='ARCHIVO', metadatos=None, ahora=AHORA)
    m.procesos.guardar(m.procesos.obtener(m.proceso.id).cerrar('1', AHORA))  # cierre sin expirar (carrera)
    with pytest.raises(ConflictError, match='cerrado'):
        sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=PASIVO, ahora=AHORA)
    procesos.prorrogar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=OTRO_PASIVO,
                               nueva_fecha_limite=AHORA + timedelta(days=2), motivo='otro', actor='1', ahora=AHORA)
    with pytest.raises(ConflictError):  # la prórroga individual de otra persona no sirve
        sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=PASIVO, ahora=AHORA)
    procesos.prorrogar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
                               nueva_fecha_limite=AHORA + timedelta(days=2), motivo='mío', actor='1', ahora=AHORA)
    enviada = sp.enviar_solicitud(m.procesos, m.solicitudes, m.publicador, solicitud_id=s.id, cedula=PASIVO, ahora=AHORA)
    assert enviada.estado is E.PENDIENTE_REVISION


def test_proceso_abierto_pero_vencido_exige_prorroga(m):
    s = iniciar(m)
    tarde = CIERRE + timedelta(hours=1)
    with pytest.raises(ConflictError):
        sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=PASIVO, ahora=tarde)


def test_guardar_borrador_valida_descarta_sin_cambio_y_rechaza_repetidos(m):
    s = iniciar(m)
    c = CambioActa('contacto', 'MODIFICAR', 'employee', 'telefono_habitacion', '0212-1111111')
    sin_cambio = CambioActa('contacto', 'MODIFICAR', 'employee', 'telefono_movil', '0414-0000000')
    guardados = sp.guardar_borrador(m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id,
                                    cedula=PASIVO, cambios=[c, sin_cambio], ahora=AHORA)
    assert guardados == [c]
    with pytest.raises(ValidationError, match='repetido'):
        sp.guardar_borrador(m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO,
                            cambios=[c, c], ahora=AHORA)
    with pytest.raises(ValidationError):  # campo fuera de la lista blanca
        sp.guardar_borrador(m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO,
                            cambios=[CambioActa('contacto', 'MODIFICAR', 'employee', 'cedulaidentidad', '1')], ahora=AHORA)


def test_guardar_borrador_persiste_sin_correo_y_justificacion(m):
    """U1: la casilla «No tiene correo» del pasivo en línea se guarda en el borrador."""
    s = iniciar(m)
    sp.guardar_borrador(
        m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO,
        cambios=[], ahora=AHORA, sin_correo_alternativo=True,
        justificacion_sin_correo='No posee correo electrónico ni familiar de contacto.',
    )
    guardada = m.solicitudes.obtener(s.id)
    assert guardada.sin_correo_alternativo is True
    assert guardada.justificacion_sin_correo == 'No posee correo electrónico ni familiar de contacto.'

    with pytest.raises(ValidationError) as e:
        sp.guardar_borrador(
            m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO,
            cambios=[], ahora=AHORA, sin_correo_alternativo=True, justificacion_sin_correo='corto',
        )
    assert e.value.campo == 'justificacion_sin_correo'

    # Al desmarcar la casilla se limpia la justificación.
    sp.guardar_borrador(
        m.procesos, m.solicitudes, m.cambios, m.validador, solicitud_id=s.id, cedula=PASIVO,
        cambios=[], ahora=AHORA, sin_correo_alternativo=False,
    )
    assert m.solicitudes.obtener(s.id).justificacion_sin_correo == ''


def test_un_pasivo_no_opera_la_solicitud_de_otro(m):
    s = iniciar(m)
    with pytest.raises(PermissionDeniedError):
        sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=OTRO_PASIVO, ahora=AHORA)


def test_subir_evidencia_guarda_hash_origen_y_clave_privada(m):
    s = iniciar(m)
    r = sp.subir_evidencia(m.procesos, m.solicitudes, m.storage, solicitud_id=s.id, cedula=PASIVO,
                           contenido=b'abc', mime='image/jpeg', origen='CAMARA', metadatos={'ancho': 1280}, ahora=AHORA)
    assert r.origen_evidencia.value == 'CAMARA' and r.metadatos_captura == {'ancho': 1280, 'origen': 'CAMARA'}
    assert r.evidencia_clave.startswith(f'fe_de_vida/{s.id}/') and r.evidencia_clave in m.storage.objetos
    assert r.evidencia_sha256 == 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'


def test_subir_evidencia_valida_origen_mime_y_vacio_y_si_falla_el_almacen_no_toca_la_solicitud(m):
    s = iniciar(m)
    base = dict(solicitud_id=s.id, cedula=PASIVO, metadatos=None, ahora=AHORA)
    for kw in ({'contenido': b'x', 'mime': 'image/jpeg', 'origen': 'WEB'}, {'contenido': b'x', 'mime': 'image/gif', 'origen': 'ARCHIVO'},
               {'contenido': b'', 'mime': 'image/png', 'origen': 'ARCHIVO'}):
        with pytest.raises(ValidationError):
            sp.subir_evidencia(m.procesos, m.solicitudes, m.storage, **base, **kw)
    m.storage.falla = True
    with pytest.raises(AlmacenamientoNoDisponible):
        sp.subir_evidencia(m.procesos, m.solicitudes, m.storage, contenido=b'x', mime='image/png', origen='ARCHIVO', **base)
    assert m.solicitudes.obtener(s.id).evidencia_clave == ''


def test_enviar_sin_foto_falla_y_con_foto_publica_evento(m):
    s = iniciar(m)
    with pytest.raises(ValidationError):
        sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=PASIVO, ahora=AHORA)
    m.solicitud_enviada(OTRO_PASIVO)
    assert m.publicador.tipos()[-1] == 'fe_de_vida.solicitud_enviada'


# ── Revisión (C3) y aplicación del acta (C19) ──
def test_doble_check_valida_aplica_el_acta_una_vez_y_publica_eventos(m):
    s = m.solicitud_enviada()
    primero = revision.dar_check(m.solicitudes, m.aplicador, m.publicador, solicitud_id=s.id, actor=ANALISTA, ahora=AHORA)
    assert primero.estado is E.PENDIENTE_SEGUNDO_CHECK and m.aplicador.llamadas == []
    final = revision.dar_check(m.solicitudes, m.aplicador, m.publicador, solicitud_id=s.id, actor=ADMINISTRADORA, ahora=AHORA)
    assert final.estado is E.VALIDADA and final.via_aprobacion is ViaAprobacion.DOBLE_CHECK
    assert m.aplicador.llamadas == [(s.id, PASIVO, ADMINISTRADORA.cedula)]
    assert m.publicador.tipos()[-2:] == ['fe_de_vida.primer_check', 'fe_de_vida.validada']


def test_misma_persona_no_da_dos_checks_y_no_se_aplica_nada(m):
    s = m.solicitud_enviada()
    revision.dar_check(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ADMINISTRADORA, ahora=AHORA)
    with pytest.raises(ConflictError):
        revision.dar_check(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ADMINISTRADORA, ahora=AHORA)
    assert m.solicitudes.obtener(s.id).estado is E.PENDIENTE_SEGUNDO_CHECK and m.aplicador.llamadas == []


def test_analista_sola_no_valida_ni_aplica(m):
    s = m.solicitud_enviada()
    revision.dar_check(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ANALISTA, ahora=AHORA)
    assert m.solicitudes.obtener(s.id).estado is not E.VALIDADA and m.aplicador.llamadas == []


def test_aprobacion_directa_aplica_y_audita_con_justificacion(m):
    s = m.solicitud_enviada()
    v = revision.aprobar_directo(m.solicitudes, m.aplicador, m.publicador, solicitud_id=s.id, actor=ADMINISTRADORA,
                                 justificacion='fallecimiento inminente del familiar', ahora=AHORA)
    assert v.estado is E.VALIDADA and v.via_aprobacion is ViaAprobacion.DIRECTA_ADMINISTRADORA
    assert m.publicador.tipos()[-2:] == ['fe_de_vida.aprobacion_directa', 'fe_de_vida.validada']
    assert len(m.aplicador.llamadas) == 1


def test_aprobacion_directa_sin_justificacion_o_de_analista_falla(m):
    s = m.solicitud_enviada()
    with pytest.raises(ValidationError):
        revision.aprobar_directo(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ADMINISTRADORA, justificacion=' ', ahora=AHORA)
    with pytest.raises(ConflictError):
        revision.aprobar_directo(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ANALISTA, justificacion='x', ahora=AHORA)
    assert m.aplicador.llamadas == []


def test_rechazo_y_repeticion_con_motivo_y_sin_aplicar(m):
    m.verificador.pasivos.add('888')
    s1, s2 = m.solicitud_enviada(), m.solicitud_enviada(OTRO_PASIVO)
    r = revision.rechazar(m.solicitudes, m.publicador, solicitud_id=s1.id, actor=ANALISTA, motivo='no es la persona', ahora=AHORA)
    rep = revision.devolver(m.solicitudes, m.publicador, solicitud_id=s2.id, actor=OTRA_ADMINISTRADORA, motivo='borrosa', ahora=AHORA)
    assert r.estado is E.RECHAZADA and rep.estado is E.DEVUELTA and m.aplicador.llamadas == []
    s3 = m.solicitud_enviada('888')
    with pytest.raises(ValidationError):
        revision.rechazar(m.solicitudes, solicitud_id=s3.id, actor=ANALISTA, motivo='', ahora=AHORA)
    assert {'fe_de_vida.rechazada', 'fe_de_vida.devuelta'} <= set(m.publicador.tipos())


def test_flujo_de_repeticion_completo_hasta_validada(m):
    s = m.solicitud_enviada()
    revision.devolver(m.solicitudes, solicitud_id=s.id, actor=ANALISTA, motivo='sin cédula visible', ahora=AHORA)
    sp.subir_evidencia(m.procesos, m.solicitudes, m.storage, solicitud_id=s.id, cedula=PASIVO,
                       contenido=b'nueva', mime='image/jpeg', origen='ARCHIVO', metadatos=None, ahora=AHORA)
    sp.enviar_solicitud(m.procesos, m.solicitudes, solicitud_id=s.id, cedula=PASIVO, ahora=AHORA)
    revision.dar_check(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ANALISTA, ahora=AHORA)
    final = revision.dar_check(m.solicitudes, m.aplicador, solicitud_id=s.id, actor=ADMINISTRADORA, ahora=AHORA)
    assert final.estado is E.VALIDADA and final.envios == 2


def test_revisar_solicitud_inexistente_falla(m):
    with pytest.raises(NotFoundError):
        revision.dar_check(m.solicitudes, m.aplicador, solicitud_id='nada', actor=ANALISTA, ahora=AHORA)


# ── Consultas ──
def test_consulta_propia_historial_bandeja_y_evidencia(m):
    s = m.solicitud_enviada()
    detalle = consultas.obtener_mi_solicitud(m.solicitudes, m.cambios, solicitud_id=s.id, cedula=PASIVO)
    assert detalle.solicitud.id == s.id and detalle.cambios == []
    with pytest.raises(PermissionDeniedError):
        consultas.obtener_mi_solicitud(m.solicitudes, m.cambios, solicitud_id=s.id, cedula=OTRO_PASIVO)
    historial, total = consultas.listar_mis_solicitudes(m.solicitudes, cedula=PASIVO)
    assert [x.id for x in historial] == [s.id] and total == 1
    filas, total = consultas.bandeja_revision(
        m.solicitudes, LectorPasivosMem(), filtro=FiltroBandeja(estado='PENDIENTE_REVISION'), limite=500, ahora=AHORA,
    )
    assert total == 1 and filas[0][0].id == s.id and filas[0][1] == f'Nombre {PASIVO}'
    leible = consultas.evidencia_para_revision(m.solicitudes, m.publicador, solicitud_id=s.id, actor_cedula=ANALISTA.cedula)
    assert leible.clave in m.storage.objetos and leible.mime == 'image/jpeg'
    assert m.publicador.tipos()[-1] == 'fe_de_vida.evidencia_consultada'
    procesos_abiertos, total = consultas.listar_procesos(m.procesos, estado='ABIERTO')
    assert len(procesos_abiertos) == 1 and total == 1
    assert consultas.listar_prorrogas(m.procesos, proceso_id=m.proceso.id) == ([], 0)


def test_paginacion_tiene_tope_y_defecto():
    from apps.fe_de_vida.application.use_cases._comun import normalizar_pagina, paginar
    assert normalizar_pagina(None, None) == (10, 0)
    assert normalizar_pagina(500, -3) == (50, 0)
    pagina, total = paginar(list(range(120)), 500, 10)
    assert len(pagina) == 50 and total == 120 and pagina[0] == 10


def test_proceso_vigente_por_plazo_y_por_prorroga(m):
    vigente = consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=PASIVO, ahora=AHORA)
    assert vigente.proceso.id == m.proceso.id and vigente.puede_enviar and vigente.solicitud is None
    despues = CIERRE + timedelta(days=1)
    assert consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=PASIVO, ahora=despues) is None
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO, nueva_fecha_limite=despues + timedelta(days=5),
        motivo='viaje', actor=ANALISTA.cedula, ahora=despues,
    )
    assert consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=PASIVO, ahora=despues).puede_enviar
    assert consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=OTRO_PASIVO, ahora=despues) is None


def test_evidencia_para_revision_sin_foto_falla(m):
    s = iniciar(m)
    with pytest.raises(NotFoundError):
        consultas.evidencia_para_revision(m.solicitudes, solicitud_id=s.id, actor_cedula=ANALISTA.cedula)


def test_verificador_doble_basico():
    assert VerificadorMem().es_pasivo(PASIVO) and not VerificadorMem().es_pasivo('1')


def test_bandeja_revision_solo_proceso_abierto_por_defecto_y_vacia_si_no_hay_abiertos(m):
    s = m.solicitud_enviada()
    # Con proceso abierto:
    filas, total = consultas.bandeja_revision(
        m.solicitudes, LectorPasivosMem(), filtro=FiltroBandeja(), repo_proc=m.procesos, ahora=AHORA,
    )
    assert total == 1 and filas[0][0].id == s.id

    # Si se cierra el proceso:
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    filas_despues, total_despues = consultas.bandeja_revision(
        m.solicitudes, LectorPasivosMem(), filtro=FiltroBandeja(), repo_proc=m.procesos, ahora=AHORA,
    )
    assert total_despues == 0 and filas_despues == []

    # Pero en el histórico sí aparece la solicitud del proceso cerrado:
    filas_hist, total_hist = consultas.bandeja_revision(
        m.solicitudes, LectorPasivosMem(), filtro=FiltroBandeja(historico=True), repo_proc=m.procesos, ahora=AHORA,
    )
    assert total_hist == 1 and filas_hist[0][0].id == s.id


def test_bandeja_vigente_incluye_cerrados_con_prorroga_y_respeta_su_alcance(m):
    de_pasivo = m.solicitud_enviada(PASIVO)
    de_otro = m.solicitud_enviada(OTRO_PASIVO)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)

    def vigente(ahora=AHORA, proceso_id=None):
        return consultas.bandeja_revision(
            m.solicitudes, LectorPasivosMem(), filtro=FiltroBandeja(proceso_id=proceso_id),
            repo_proc=m.procesos, ahora=ahora,
        )

    assert vigente()[1] == 0  # cerrado sin prórroga: solo el histórico

    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=AHORA + timedelta(days=3), motivo='sigue respondiendo', actor='1', ahora=AHORA,
    )
    filas, total = vigente()
    assert total == 1 and filas[0][0].id == de_pasivo.id  # la individual no trae a la otra cédula
    assert vigente(proceso_id=m.proceso.id)[1] == 1

    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula='',
        nueva_fecha_limite=AHORA + timedelta(days=5), motivo='general', actor='1', ahora=AHORA,
    )
    assert vigente()[1] == 2  # la general alcanza a todos
    assert {f[0].id for f in vigente()[0]} == {de_pasivo.id, de_otro.id}

    # Vencidas las prórrogas, la ventana vigente vuelve a estar vacía.
    assert vigente(ahora=AHORA + timedelta(days=10))[1] == 0


def test_detalle_revision_proceso_cerrado_sin_acciones_de_revision(m):
    s = m.solicitud_enviada()
    permisos_rev = consultas.PermisosRevision(revisar=True, check=True, aprobar_directo=True)
    det_abierto = consultas.detalle_para_revision(
        m.solicitudes, m.cambios, m.validador, LectorPasivosMem(), solicitud_id=s.id, ahora=AHORA,
        actor=ADMINISTRADORA, permisos=permisos_rev, repo_procesos=m.procesos,
    )
    assert len(det_abierto.acciones) > 0
    assert det_abierto.proceso_cerrado is False

    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    det_cerrado = consultas.detalle_para_revision(
        m.solicitudes, m.cambios, m.validador, LectorPasivosMem(), solicitud_id=s.id, ahora=AHORA,
        actor=ADMINISTRADORA, permisos=permisos_rev, repo_procesos=m.procesos,
    )
    assert det_cerrado.acciones == ()
    assert det_cerrado.proceso_cerrado is True


def test_prorroga_vigente_reabre_revision_en_proceso_cerrado(m):
    s = m.solicitud_enviada()
    permisos_rev = consultas.PermisosRevision(revisar=True, check=True, aprobar_directo=True)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=AHORA + timedelta(days=5), motivo='siguen respondiendo', actor='1', ahora=AHORA,
    )
    detalle = consultas.detalle_para_revision(
        m.solicitudes, m.cambios, m.validador, LectorPasivosMem(), solicitud_id=s.id, ahora=AHORA,
        actor=ADMINISTRADORA, permisos=permisos_rev, repo_procesos=m.procesos,
    )
    assert detalle.proceso_cerrado is False
    assert detalle.acciones == ('dar_check', 'aprobar_directo', 'devolver', 'rechazar')


def test_prorroga_vencida_o_de_otra_cedula_no_reabre_la_revision(m):
    s = m.solicitud_enviada()
    permisos_rev = consultas.PermisosRevision(revisar=True, check=True, aprobar_directo=True)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)
    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=OTRO_PASIVO,
        nueva_fecha_limite=AHORA + timedelta(days=5), motivo='otra persona', actor='1', ahora=AHORA,
    )

    def acciones(ahora):
        return consultas.detalle_para_revision(
            m.solicitudes, m.cambios, m.validador, LectorPasivosMem(), solicitud_id=s.id, ahora=ahora,
            actor=ADMINISTRADORA, permisos=permisos_rev, repo_procesos=m.procesos,
        )

    assert acciones(AHORA).acciones == ()  # la prórroga individual no alcanza a esta cédula

    procesos.prorrogar_proceso(
        m.procesos, m.solicitudes, proceso_id=m.proceso.id, cedula=PASIVO,
        nueva_fecha_limite=AHORA + timedelta(days=2), motivo='mía', actor='1', ahora=AHORA,
    )
    assert acciones(AHORA).acciones != ()
    assert acciones(AHORA + timedelta(days=3)).acciones == ()  # la prórroga ya venció


def test_detalle_proceso_cerrado_validada_conserva_reenviar_y_regenerar_segun_permisos(m):
    s = m.solicitud_enviada()
    revision.dar_check(m.solicitudes, m.aplicador, m.publicador, solicitud_id=s.id, actor=ANALISTA, ahora=AHORA)
    revision.dar_check(m.solicitudes, m.aplicador, m.publicador, solicitud_id=s.id, actor=ADMINISTRADORA, ahora=AHORA)
    procesos.cerrar_proceso(m.procesos, m.solicitudes, proceso_id=m.proceso.id, actor='1', ahora=AHORA)

    def acciones(permisos):
        return consultas.detalle_para_revision(
            m.solicitudes, m.cambios, m.validador, LectorPasivosMem(), solicitud_id=s.id, ahora=AHORA,
            actor=ADMINISTRADORA, permisos=permisos, repo_procesos=m.procesos,
        ).acciones

    assert acciones(consultas.PermisosRevision(revisar=True, regenerar=True, check=True, aprobar_directo=True)) == (
        'reenviar_constancia', 'regenerar_constancia',
    )
    assert acciones(consultas.PermisosRevision(revisar=True)) == ('reenviar_constancia',)
    assert acciones(consultas.PermisosRevision()) == ()


def test_guia_vista_por_cuenta_y_proceso(m):
    vigente = consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=PASIVO, ahora=AHORA)
    assert vigente is not None
    assert vigente.guia_vista is False
    consultas.marcar_guia_proceso_vista(m.procesos, proceso_id=vigente.proceso.id, cedula=PASIVO)
    vigente_despues = consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=PASIVO, ahora=AHORA)
    assert vigente_despues.guia_vista is True
    vigente_otro = consultas.obtener_proceso_vigente(m.procesos, m.solicitudes, m.alcance, cedula=OTRO_PASIVO, ahora=AHORA)
    assert vigente_otro.guia_vista is False


class _FichaMem:
    def __init__(self, movil, correo_alternativo=None):
        self.movil = movil
        self.correo_alternativo = correo_alternativo

    def ficha(self, cedula):
        return {
            'empleado': {'telefono_movil': self.movil},
            'datos_complementarios': {'correo_alternativo': self.correo_alternativo},
        }


def test_correo_alternativo_obligatorio_en_linea(m):
    from dataclasses import replace

    s = iniciar(m)
    with pytest.raises(ValidationError) as e:
        sp.exigir_correo_alternativo(m.cambios, _FichaMem(None), solicitud=s)
    assert e.value.campo == 'correo_alternativo'

    # Ya consta en la ficha.
    sp.exigir_correo_alternativo(
        m.cambios, _FichaMem('04140000000', 'alt@correo.test'), solicitud=s,
    )
    # Propuesto en el acta.
    m.cambios.reemplazar(s.id, [CambioActa(
        'contacto', 'MODIFICAR', 'datos_complementarios', 'correo_alternativo', 'nuevo@correo.test',
    )])
    sp.exigir_correo_alternativo(m.cambios, _FichaMem(None), solicitud=s)

    # U1: en línea también se admite «sin correo» con justificación.
    m.cambios.reemplazar(s.id, [])
    excepcion = replace(
        s, sin_correo_alternativo=True, justificacion_sin_correo='No posee correo electrónico',
    )
    sp.exigir_correo_alternativo(m.cambios, _FichaMem(None), solicitud=excepcion)


def test_excepcion_sin_correo_en_ambos_canales_y_con_justificacion(m):
    from dataclasses import replace

    s = iniciar(m)
    valida = replace(
        s, sin_correo_alternativo=True,
        justificacion_sin_correo='El pasivo no posee correo electrónico ni familiar de contacto.',
    )
    # Línea y presencial comparten la misma regla.
    sp.exigir_correo_alternativo(m.cambios, _FichaMem(None), solicitud=valida)

    with pytest.raises(ValidationError) as e:
        sp.exigir_correo_alternativo(
            m.cambios, _FichaMem(None),
            solicitud=replace(valida, justificacion_sin_correo='corto'),
        )
    assert e.value.campo == 'justificacion_sin_correo'

    with pytest.raises(ValidationError) as e:
        sp.exigir_correo_alternativo(
            m.cambios, _FichaMem(None),
            solicitud=replace(valida, sin_correo_alternativo=False),
        )
    assert e.value.campo == 'correo_alternativo'


def test_celular_obligatorio_para_enviar_acta(m):
    s = iniciar(m)
    with pytest.raises(ValidationError) as e:  # sin celular en el expediente ni en el acta
        sp.exigir_celular(m.cambios, _FichaMem(None), solicitud_id=s.id, cedula=PASIVO)
    assert e.value.campo == 'telefono_movil'
    sp.exigir_celular(m.cambios, _FichaMem('04140000000'), solicitud_id=s.id, cedula=PASIVO)  # ya consta
    m.cambios.reemplazar(s.id, [CambioActa('contacto', 'MODIFICAR', 'employee', 'telefono_movil', '04125550000')])
    sp.exigir_celular(m.cambios, _FichaMem(None), solicitud_id=s.id, cedula=PASIVO)  # propuesto en el acta
    m.cambios.reemplazar(s.id, [CambioActa('contacto', 'MODIFICAR', 'employee', 'telefono_movil', '')])
    with pytest.raises(ValidationError):  # vaciarlo tampoco vale
        sp.exigir_celular(m.cambios, _FichaMem('04140000000'), solicitud_id=s.id, cedula=PASIVO)

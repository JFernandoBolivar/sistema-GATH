"""Reglas nuevas del flujo de ingreso: filtros de vacantes, propuesta y coincidencia con la plaza."""
from types import SimpleNamespace

import pytest

from apps.postulacion.application.use_cases.captacion import construir_propuesta
from apps.postulacion.application.use_cases.reservas import FiltrosVacantesEntrada, filtro_de_vacantes
from apps.postulacion.domain.errores import ValidacionConCodigo
from apps.postulacion.domain.entities.periodo import DocumentoRequerido, EtapaDocumento, PuestoConvocado, RequisitoCargo, CategoriaRequisito, PeriodoCaptacion, snapshot_de
from apps.postulacion.domain.services.coincidencia_propuesta import propuesta_coincide_con_puesto


class CatalogoFalso:
    def errores_de_propuesta(self, propuesta):
        return {}

    def nombres_de_propuesta(self, propuesta):
        return {}


def expediente(**campos):
    base = {
        'id': 'exp-1', 'cargo_propuesto_id': 10, 'cargo_especifico_propuesto_id': 5,
        'tipo_nomina_propuesto_id': 7, 'dependencia_id': 2, 'direccion_general_id': 3,
        'direccion_linea_id': 4, 'coordinacion_id': 6,
        'cargo_propuesto_texto': 'ANALISTA', 'oficina_propuesta_texto': 'OFICINA',
    }
    base.update(campos)
    return SimpleNamespace(**base)


def puesto(**campos):
    base = {
        'cargo_id': 10, 'cargo_especifico_id': 5, 'tipo_nomina_id': 7,
        'dependencia_id': 2, 'direccion_general_id': 3, 'direccion_linea_id': 4, 'coordinacion_id': 6,
        'cargo_nombre': 'ANALISTA', 'cargo_especifico_nombre': 'ANALISTA I',
        'direccion_general_nombre': 'GESTION HUMANA', 'direccion_linea_nombre': 'NOMINA',
        'coordinacion_nombre': 'PAGOS', 'dependencia_nombre': 'NIVEL CENTRAL',
    }
    base.update(campos)
    return SimpleNamespace(**base)


def test_filtro_de_vacantes_por_oficina_conserva_la_clasificacion_de_la_propuesta():
    filtro, de_propuesta = filtro_de_vacantes(
        expediente(),
        FiltrosVacantesEntrada(direccion_general_id=8),
    )
    assert de_propuesta is False
    assert filtro.cargo_id == 10 and filtro.cargo_especifico_id == 5 and filtro.tipo_nomina_id == 7
    assert (filtro.dependencia_id, filtro.direccion_general_id, filtro.direccion_linea_id, filtro.coordinacion_id) == (
        None, 8, None, None,
    )


def test_filtro_de_vacantes_por_cargo_reemplaza_solo_el_grupo_cargo():
    filtro, _ = filtro_de_vacantes(
        expediente(),
        FiltrosVacantesEntrada(cargo_especifico_id=9),
    )
    assert filtro.cargo_especifico_id == 9 and filtro.cargo_id is None and filtro.tipo_nomina_id is None
    assert (filtro.dependencia_id, filtro.direccion_general_id, filtro.direccion_linea_id, filtro.coordinacion_id) == (
        2, 3, 4, 6,
    )


def test_filtro_de_vacantes_todas_ignora_la_propuesta_salvo_el_grupo_explicito():
    filtro, de_propuesta = filtro_de_vacantes(expediente(), FiltrosVacantesEntrada(todas=True))
    assert de_propuesta is False
    assert all(
        valor is None
        for valor in (
            filtro.cargo_id, filtro.cargo_especifico_id, filtro.tipo_nomina_id,
            filtro.dependencia_id, filtro.direccion_general_id, filtro.direccion_linea_id, filtro.coordinacion_id,
        )
    )
    filtro2, _ = filtro_de_vacantes(expediente(), FiltrosVacantesEntrada(todas=True, cargo_id=99))
    assert filtro2.cargo_id == 99 and filtro2.dependencia_id is None and filtro2.cargo_especifico_id is None


def test_construir_propuesta_limpia_ids_del_grupo_al_corregir_con_texto_o_null():
    datos = construir_propuesta(
        {'cargo_id': None, 'cargo_texto': 'Analista general', 'dependencia_id': None, 'oficina_texto': 'Oficina nueva'},
        CatalogoFalso(),
    )
    assert datos['cargo_propuesto_id'] is None
    assert datos['cargo_especifico_propuesto_id'] is None
    assert datos['tipo_nomina_propuesto_id'] is None
    assert datos['dependencia_id'] is None and datos['direccion_general_id'] is None
    assert datos['direccion_linea_id'] is None and datos['coordinacion_id'] is None
    assert datos['cargo_propuesto_texto'] == 'Analista general'


def test_construir_propuesta_rechaza_textos_que_no_son_cadena():
    with pytest.raises(ValidacionConCodigo) as exc:
        construir_propuesta({'cargo_texto': 123}, CatalogoFalso())
    assert exc.value.codigo == 'PROPUESTA_INVALIDA'


def test_propuesta_coincide_con_puesto_compara_clasificacion_y_texto_legado():
    assert propuesta_coincide_con_puesto(expediente(), puesto()) is True
    assert propuesta_coincide_con_puesto(expediente(), puesto(cargo_especifico_id=999)) is False
    assert propuesta_coincide_con_puesto(expediente(), puesto(tipo_nomina_id=999)) is False
    legado = expediente(
        cargo_propuesto_id=None, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None,
        cargo_propuesto_texto='ANALISTA', oficina_propuesta_texto='GESTION HUMANA › NOMINA › PAGOS',
    )
    assert propuesta_coincide_con_puesto(legado, puesto()) is True
    assert propuesta_coincide_con_puesto(legado, puesto(cargo_nombre='CHOFER')) is False


def test_snapshot_incluye_activo_y_requiere_juridica():
    periodo = SimpleNamespace(
        id='per-1', nombre='Convocatoria', descripcion='', fecha_apertura=None, fecha_cierre=None,
        permite_alternativas=False, permite_postulante_elegir=False, exigir_cargo_principal=True,
        max_alternativas=0, bloques_ventana1={},
    )
    p = SimpleNamespace(
        id='p1', titulo='Analista', codigo='A1', plazas=1, cargo_id=1, cargo_especifico_id=None,
        tipo_nomina_id=None, direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None,
        dependencia_id=None, ubicacion='', modalidad='', activo=False,
    )
    d = SimpleNamespace(
        id='d1', tipo='Legal', nombre='Constancia', puesto_id='p1', obligatorio=True,
        etapa=EtapaDocumento.VERIFICACION, formatos='PDF', tamano_max=1024, activo=True,
        requiere_juridica=True,
    )
    snap = snapshot_de(periodo, [p], {'p1': []}, [d])
    assert snap['puestos'][0]['activo'] is False
    assert snap['documentos'][0]['requiere_juridica'] is True
    assert snap['documentos'][0]['activo'] is True

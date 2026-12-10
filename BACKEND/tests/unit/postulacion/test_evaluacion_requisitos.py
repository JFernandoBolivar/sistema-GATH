"""Evaluación automática de requisitos de cargo (A6): semáforo sin rechazo automático."""
from datetime import date

from apps.postulacion.domain.entities.periodo import CategoriaRequisito, RequisitoCargo
from apps.postulacion.domain.services.evaluacion_requisitos import (
    ResultadoRequisito,
    evaluar_cargo,
)

HOY = date(2026, 12, 9)


def req(campo, operador, valor='', categoria=CategoriaRequisito.DESEABLE, descripcion='Requisito'):
    return RequisitoCargo(
        id='r1', puesto_id='p1', categoria=categoria, campo=campo, operador=operador, valor=valor,
        descripcion=descripcion,
    )


def test_evalua_texto_y_anios_de_experiencia():
    datos = {
        'academico': {'nivel': 'Universitario', 'titulo': 'Ingeniería'},
        'experiencia': {'empresa': 'CONATEL', 'cargo': 'Analista', 'desde': '2020-01-01', 'hasta': '2024-01-01'},
    }
    ev = evaluar_cargo([
        req('academico.nivel', 'TIENE', 'universitario'),
        req('experiencia.anios', 'MAYOR_IGUAL', '3'),
        req('idiomas', 'TIENE', 'Inglés'),
    ], datos, {}, HOY)
    assert ev.requisitos[0].resultado is ResultadoRequisito.CUMPLE
    assert ev.requisitos[1].resultado is ResultadoRequisito.CUMPLE
    assert ev.requisitos[2].resultado is ResultadoRequisito.NO_EVALUABLE
    assert ev.resultado_sugerido is ResultadoRequisito.NO_EVALUABLE
    assert ev.resumen == {'cumple': 2, 'no_cumple': 0, 'no_evaluable': 1}


def test_legal_incumplido_sugiere_no_cumple_pero_deseable_no_bloquea():
    datos = {'academico': {'nivel': 'Bachiller'}}
    ev = evaluar_cargo([
        req('academico.nivel', 'IGUAL', 'Universitario', CategoriaRequisito.LEGAL, 'Título universitario'),
        req('academico.nivel', 'IGUAL', 'Doctorado', CategoriaRequisito.DESEABLE, 'Doctorado'),
    ], datos, {}, HOY)
    assert ev.requisitos[0].resultado is ResultadoRequisito.NO_CUMPLE
    assert ev.resultado_sugerido is ResultadoRequisito.NO_CUMPLE

    solo_deseable = evaluar_cargo([
        req('academico.nivel', 'IGUAL', 'Doctorado', CategoriaRequisito.DESEABLE, 'Doctorado'),
    ], datos, {}, HOY)
    assert solo_deseable.resultado_sugerido is ResultadoRequisito.CUMPLE


def test_no_tiene_y_contiene():
    datos = {'idiomas': [{'idioma': 'Inglés', 'nivel': 'INTERMEDIO'}, {'idioma': 'Francés', 'nivel': 'BÁSICO'}]}
    ev = evaluar_cargo([
        req('idiomas', 'CONTIENE', 'francés'),
        req('idiomas', 'NO_TIENE', 'Alemán'),
    ], datos, {}, HOY)
    assert all(r.resultado is ResultadoRequisito.CUMPLE for r in ev.requisitos)

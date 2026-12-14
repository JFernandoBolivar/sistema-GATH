"""Reglas puras de elegibilidad de jubilación (sin base de datos)."""
from datetime import date

from apps.personal.domain.services.jubilacion import (
    CriteriosJubilacion,
    PeriodoServicio,
    calcular_edad,
    evaluar_jubilacion,
    hito_para_fecha,
    meses_entre,
    normalizar_sexo,
    sumar_anios,
    sumar_meses,
)

HOY = date(2026, 12, 14)
CRITERIOS = CriteriosJubilacion()


def evaluar(nacimiento, sexo, inicio, **kwargs):
    return evaluar_jubilacion(
        fecha_nacimiento=nacimiento,
        sexo=sexo,
        periodos=[PeriodoServicio(inicio, kwargs.pop('fin', None))],
        criterios=kwargs.pop('criterios', CRITERIOS),
        corte=kwargs.pop('corte', HOY),
    )


def test_edad_y_fechas_de_calendario():
    assert calcular_edad(date(1971, 6, 15), HOY) == 55
    assert calcular_edad(date(1971, 12, 14), HOY) == 55
    assert sumar_anios(date(1968, 2, 29), 1) == date(1969, 2, 28)
    assert sumar_meses(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert meses_entre(date(2026, 12, 14), date(2027, 1, 15)) == 1


def test_normaliza_el_sexo_del_catalogo_legado():
    assert normalizar_sexo('F') == 'MUJER'
    assert normalizar_sexo('Femenino') == 'MUJER'
    assert normalizar_sexo('MASCULINO') == 'HOMBRE'
    assert normalizar_sexo('M') == 'HOMBRE'
    assert normalizar_sexo('') == ''
    assert normalizar_sexo('X') == ''


def test_mujer_proxima_por_servicio_y_edad():
    # Cumple 55 en junio de 2026; llega a 25 años de servicio en enero de 2027.
    r = evaluar(date(1971, 6, 15), 'Femenino', date(2002, 1, 15))
    assert r.estado == 'PROXIMO'
    assert r.hito == 'MESES_3'
    assert r.fecha_edad == date(2026, 6, 15)
    assert r.fecha_servicio == date(2027, 1, 15)
    assert r.fecha_elegibilidad == date(2027, 1, 15)
    assert r.edad == 55 and r.anios_servicio == 24.9139
    assert r.edad_requerida == 55 and r.anios_requeridos == 25


def test_hombre_proximo_por_edad_aunque_tenga_servicio():
    r = evaluar(date(1967, 3, 1), 'M', date(1996, 3, 1))
    assert r.estado == 'PROXIMO' and r.hito == 'MESES_3'
    assert r.fecha_edad == date(2027, 3, 1)
    assert r.fecha_elegibilidad == date(2027, 3, 1)
    assert r.anios_servicio > 30


def test_varones_y_mujeres_pueden_tener_anios_distintos():
    criterios = CriteriosJubilacion(anios_servicio_hombre=30)
    r = evaluar(date(1960, 1, 1), 'M', date(2002, 1, 1), criterios=criterios, corte=date(2026, 1, 1))
    assert r.estado == 'LEJOS' and r.anios_requeridos == 30
    assert r.fecha_servicio == date(2032, 1, 1)


def test_quien_ya_cumple_es_elegible_una_sola_vez():
    r = evaluar(date(1955, 1, 1), 'M', date(1985, 1, 1))
    assert r.estado == 'ELEGIBLE' and r.hito == 'ELEGIBLE'
    assert r.meses_restantes == 0 and r.dias_restantes == 0


def test_sin_fecha_de_nacimiento_no_inventa_resultado():
    r = evaluar(None, 'F', date(2000, 1, 1))
    assert r.estado == 'DATOS_INCOMPLETOS' and r.hito == 'DATOS_INCOMPLETOS'
    assert r.fecha_elegibilidad is None and 'nacimiento' in ' '.join(r.motivos)


def test_sexo_desconocido_es_dato_incompleto():
    r = evaluar(date(1970, 1, 1), 'X', date(2000, 1, 1))
    assert r.estado == 'DATOS_INCOMPLETOS'
    assert 'sexo' in ' '.join(r.motivos).lower()


def test_sin_periodos_de_servicio_avisa_antecedentes_incompletos():
    r = evaluar_jubilacion(
        fecha_nacimiento=date(1970, 1, 1), sexo='F', periodos=[],
        criterios=CRITERIOS, corte=HOY,
    )
    assert r.estado == 'ANTECEDENTES_INCOMPLETOS'
    assert r.hito == 'ANTECEDENTES_INCOMPLETOS' and r.fecha_elegibilidad is None


def test_huecos_en_los_periodos_retrasan_la_fecha_de_servicio():
    # Dos tramos separados por un año: no se puede contar el hueco.
    r = evaluar_jubilacion(
        fecha_nacimiento=date(1970, 1, 1), sexo='F',
        periodos=[PeriodoServicio(date(2000, 1, 1), date(2008, 1, 1)),
                  PeriodoServicio(date(2015, 1, 1), None)],
        criterios=CRITERIOS, corte=date(2026, 1, 1),
    )
    assert r.estado == 'LEJOS'
    assert r.fecha_servicio > date(2030, 1, 1)


def test_ventanas_configurables_de_aviso():
    assert hito_para_fecha(date(2027, 12, 15), HOY, (12, 6, 3)) == 'LEJOS'
    assert hito_para_fecha(date(2027, 12, 14), HOY, (12, 6, 3)) == 'MESES_12'
    assert hito_para_fecha(date(2027, 6, 14), HOY, (12, 6, 3)) == 'MESES_6'
    assert hito_para_fecha(date(2027, 3, 14), HOY, (12, 6, 3)) == 'MESES_3'
    assert hito_para_fecha(date(2027, 5, 1), HOY, (6, 2)) == 'MESES_6'


def test_cotizaciones_por_verificar_no_bloquean_la_alerta():
    criterios = CriteriosJubilacion(exigir_cotizaciones=True, cotizaciones_minimas=60)
    r = evaluar(date(1955, 1, 1), 'M', date(1985, 1, 1), criterios=criterios)
    assert r.estado == 'ELEGIBLE'
    assert r.cotizaciones_por_verificar
    assert 'cotizaciones' in ' '.join(r.motivos).lower()

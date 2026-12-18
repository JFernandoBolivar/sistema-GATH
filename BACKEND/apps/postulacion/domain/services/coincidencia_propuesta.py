"""Regla de dominio: ¿coincide la plaza reservada con la propuesta de Captación?

Compara los ids de la propuesta que estén definidos contra la plaza real. Si la propuesta es legada (sólo texto libre)
se compara el texto normalizado contra los nombres de la plaza; si no hay plaza no hay discrepancia.
"""
from __future__ import annotations

from apps.postulacion.domain.entities.expediente import ExpedientePostulacion
from apps.postulacion.domain.entities.vacantes import PuestoVacante


def _normalizar(texto: str | None) -> str:
    return ' '.join((texto or '').split()).casefold()


def propuesta_coincide_con_puesto(exp: ExpedientePostulacion, puesto: PuestoVacante | None) -> bool:
    if puesto is None:
        return True

    comparaciones_ids = (
        (exp.cargo_propuesto_id, puesto.cargo_id),
        (exp.cargo_especifico_propuesto_id, puesto.cargo_especifico_id),
        (exp.tipo_nomina_propuesto_id, puesto.tipo_nomina_id),
        (exp.dependencia_id, puesto.dependencia_id),
        (exp.direccion_general_id, puesto.direccion_general_id),
        (exp.direccion_linea_id, puesto.direccion_linea_id),
        (exp.coordinacion_id, puesto.coordinacion_id),
    )
    for propuesto, real in comparaciones_ids:
        if propuesto is not None and propuesto != real:
            return False

    # Propuesta legada con texto libre: comparar de forma legible contra los nombres reales de la plaza.
    cargo_texto = _normalizar(exp.cargo_propuesto_texto)
    if exp.cargo_propuesto_id is None and cargo_texto:
        candidatos = {
            _normalizar(puesto.cargo_nombre),
            _normalizar(puesto.cargo_especifico_nombre),
        }
        candidatos.discard('')
        if candidatos and cargo_texto not in candidatos:
            return False
    oficina_texto = _normalizar(exp.oficina_propuesta_texto)
    if all(
        valor is None
        for valor in (
            exp.dependencia_id, exp.direccion_general_id, exp.direccion_linea_id, exp.coordinacion_id,
        )
    ) and oficina_texto:
        partes = (
            puesto.direccion_general_nombre, puesto.direccion_linea_nombre, puesto.coordinacion_nombre,
        )
        compuesta = _normalizar(' › '.join(p for p in partes if p) or puesto.dependencia_nombre)
        if compuesta and oficina_texto != compuesta and oficina_texto != _normalizar(puesto.dependencia_nombre):
            return False
    return True

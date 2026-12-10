"""Evaluación automática de requisitos de un cargo (A6). Pura: sin Django.

No rechaza ni asigna: devuelve el semáforo de cada requisito y un resultado sugerido. La decisión
final sigue siendo de Captación (elegibilidad manual).
"""
from dataclasses import dataclass, field, replace
from datetime import date
from enum import Enum

from apps.postulacion.domain.entities.periodo import CategoriaRequisito, RequisitoCargo


class ResultadoRequisito(str, Enum):
    CUMPLE = 'CUMPLE'
    NO_CUMPLE = 'NO_CUMPLE'
    NO_EVALUABLE = 'NO_EVALUABLE'


@dataclass(frozen=True)
class EvaluacionRequisito:
    requisito_id: str
    categoria: CategoriaRequisito
    descripcion: str
    campo: str
    operador: str
    valor_esperado: str
    resultado: ResultadoRequisito
    valor_encontrado: str = ''
    detalle: str = ''


@dataclass(frozen=True)
class EvaluacionCargo:
    requisitos: list[EvaluacionRequisito] = field(default_factory=list)
    resultado_sugerido: ResultadoRequisito = ResultadoRequisito.NO_EVALUABLE

    @property
    def resumen(self) -> dict[str, int]:
        return {
            'cumple': sum(1 for r in self.requisitos if r.resultado is ResultadoRequisito.CUMPLE),
            'no_cumple': sum(1 for r in self.requisitos if r.resultado is ResultadoRequisito.NO_CUMPLE),
            'no_evaluable': sum(1 for r in self.requisitos if r.resultado is ResultadoRequisito.NO_EVALUABLE),
        }


def _texto(valor) -> str:
    if valor is None:
        return ''
    if isinstance(valor, bool):
        return 'sí' if valor else 'no'
    if isinstance(valor, (int, float)):
        return str(valor)
    return ' '.join(str(valor).split())


def _clave(valor) -> str:
    import unicodedata
    texto = unicodedata.normalize('NFKD', _texto(valor)).encode('ascii', 'ignore').decode('ascii')
    return ' '.join(texto.casefold().split())


def _anios_experiencia(v1: dict, hoy: date) -> float | None:
    exp = v1.get('experiencia') or {}
    desde = exp.get('desde') if isinstance(exp, dict) else None
    hasta = exp.get('hasta') if isinstance(exp, dict) else None
    if not desde:
        return None
    try:
        inicio = date.fromisoformat(str(desde))
        fin = date.fromisoformat(str(hasta)) if hasta else hoy
    except ValueError:
        return None
    if fin < inicio:
        return None
    return round((fin - inicio).days / 365.25, 2)


def _valor_de_campo(campo: str, v1: dict, v2: dict, hoy: date):
    if campo == 'experiencia.anios':
        return _anios_experiencia(v1, hoy)
    actual = v1
    partes = campo.split('.')
    for i, parte in enumerate(partes):
        if isinstance(actual, dict):
            actual = actual.get(parte)
        elif isinstance(actual, list):
            # Para listas de objetos (idiomas, certificaciones, referencias) se devuelve la lista completa
            # y los operadores de texto buscan dentro de cada elemento.
            return actual
        else:
            return None
        if actual is None:
            return None
    return actual


def _lista_textos(valor) -> list[str]:
    if isinstance(valor, list):
        return [_texto(v if not isinstance(v, dict) else ' '.join(_texto(x) for x in v.values())) for v in valor]
    return [_texto(valor)]


def _numerico(valor) -> float | None:
    if isinstance(valor, bool):
        return None
    if isinstance(valor, (int, float)):
        return float(valor)
    try:
        return float(str(valor).replace(',', '.'))
    except (TypeError, ValueError):
        return None


def _evaluar(requisito: RequisitoCargo, encontrado, hoy: date) -> EvaluacionRequisito:
    base = EvaluacionRequisito(
        requisito_id=requisito.id, categoria=requisito.categoria, descripcion=requisito.descripcion,
        campo=requisito.campo, operador=requisito.operador, valor_esperado=requisito.valor,
        resultado=ResultadoRequisito.NO_EVALUABLE, valor_encontrado=_texto(encontrado)[:200],
    )
    if encontrado is None or encontrado == '' or encontrado == [] or encontrado == {}:
        return replace(base, detalle="El dato no está declarado en el expediente.")

    operador = (requisito.operador or '').upper()
    esperado = requisito.valor or ''
    textos = _lista_textos(encontrado)
    cumple = False
    if operador == 'TIENE':
        cumple = True if not esperado else any(_clave(esperado) in _clave(t) for t in textos)
    elif operador == 'NO_TIENE':
        cumple = not (True if not esperado else any(_clave(esperado) in _clave(t) for t in textos))
    elif operador == 'IGUAL':
        cumple = any(_clave(t) == _clave(esperado) for t in textos)
    elif operador == 'CONTIENE':
        cumple = any(_clave(esperado) in _clave(t) for t in textos)
    elif operador in ('MAYOR_IGUAL', 'MENOR_IGUAL'):
        numero = _numerico(encontrado)
        limite = _numerico(esperado)
        if numero is None or limite is None:
            return replace(base, detalle="El dato o el valor esperado no son numéricos.")
        cumple = numero >= limite if operador == 'MAYOR_IGUAL' else numero <= limite
    else:
        return replace(base, detalle="Operador no reconocido.")

    return replace(base, resultado=ResultadoRequisito.CUMPLE if cumple else ResultadoRequisito.NO_CUMPLE)


def evaluar_cargo(
    requisitos: list[RequisitoCargo], datos_ventana1: dict | None, datos_ventana2: dict | None, hoy: date,
) -> EvaluacionCargo:
    v1, v2 = datos_ventana1 or {}, datos_ventana2 or {}
    evaluados = []
    for requisito in requisitos:
        if not requisito.activo:
            continue
        encontrado = _valor_de_campo(requisito.campo, v1, v2, hoy)
        evaluados.append(_evaluar(requisito, encontrado, hoy))
    bloqueantes = [
        r for r in evaluados
        if r.categoria in (CategoriaRequisito.LEGAL, CategoriaRequisito.INSTITUCIONAL)
    ]
    if any(r.resultado is ResultadoRequisito.NO_CUMPLE for r in bloqueantes):
        sugerido = ResultadoRequisito.NO_CUMPLE
    elif any(r.resultado is ResultadoRequisito.NO_EVALUABLE for r in evaluados):
        sugerido = ResultadoRequisito.NO_EVALUABLE
    else:
        sugerido = ResultadoRequisito.CUMPLE
    return EvaluacionCargo(evaluados, sugerido)

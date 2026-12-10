"""Excepción documental auditada para contratar con documentos obligatorios pendientes (A7). Sin Django.

Flujo aprobado:
  1. Captación SOLICITA la excepción y selecciona solo los documentos pendientes que cubre.
  2. Dirección General o Administración la AUTORIZA (nunca quien la solicita).
  3. Si alguno de los documentos exige respaldo legal, la autorización registra la aprobación jurídica.
  4. La excepción se puede REVOCAR antes de contratar; después queda como historial.
"""
from dataclasses import replace
from datetime import datetime

from apps.postulacion.domain.entities.periodo import (
    EstadoExcepcion,
    ExcepcionDocumental,
)
from apps.postulacion.domain.ports.repos import RepoPostulacion
from apps.postulacion.domain.ports.repos_periodos import RepoPeriodosCaptacion
from core.domain.exceptions import ConflictError, NotFoundError, ValidationError


def _texto(valor, etiqueta: str, *, maximo: int) -> str:
    valor = ' '.join((valor or '').split())
    if not valor:
        raise ValidationError(f"{etiqueta} es obligatorio.")
    if len(valor) > maximo:
        raise ValidationError(f"{etiqueta} admite como máximo {maximo} caracteres.")
    return valor


def _expediente(repo_exp: RepoPostulacion, expediente_id: str):
    exp = repo_exp.obtener_expediente(expediente_id)
    if exp is None:
        raise NotFoundError("El expediente no existe.")
    return exp


def _pendientes(repo: RepoPeriodosCaptacion, expediente_id: str) -> dict[str, dict]:
    return {p['id']: p for p in repo.documentos_pendientes(expediente_id)}


def listar_excepciones(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str,
) -> list[ExcepcionDocumental]:
    exp = _expediente(repo_exp, expediente_id)
    return repo.listar_excepciones(exp.id)


def solicitar_excepcion(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str, motivo: str, autoridad: str,
    referencia: str, documentos: list[str], actor: str = '', ahora: datetime,
) -> ExcepcionDocumental:
    motivo = _texto(motivo, "El motivo", maximo=2000)
    autoridad = _texto(autoridad, "La autoridad que ordena", maximo=200)
    referencia = _texto(referencia, "La referencia o número de la orden", maximo=200)
    seleccionados = list(dict.fromkeys(str(d) for d in (documentos or []) if d))
    if not seleccionados:
        raise ValidationError("Seleccione al menos un documento pendiente para la excepción.", campo='documentos')

    with repo.transaccion():
        exp = _expediente(repo_exp, expediente_id)
        pendientes = _pendientes(repo, exp.id)
        desconocidos = [d for d in seleccionados if d not in pendientes]
        if desconocidos:
            raise ValidationError(
                "Solo se pueden incluir documentos obligatorios pendientes del expediente.", campo='documentos',
            )
        cubiertos = {
            str(d)
            for e in repo.listar_excepciones(exp.id)
            if e.estado in (EstadoExcepcion.SOLICITADA, EstadoExcepcion.VIGENTE)
            for d in e.documentos
        }
        repetidos = [d for d in seleccionados if d in cubiertos]
        if repetidos:
            raise ConflictError("Alguno de los documentos ya está cubierto por otra excepción vigente o en trámite.")
        return repo.crear_excepcion(ExcepcionDocumental(
            id='', expediente_id=exp.id, motivo=motivo, autoridad=autoridad, referencia=referencia,
            documentos=seleccionados, estado=EstadoExcepcion.SOLICITADA, solicitada_por=actor, solicitada_en=ahora,
        ))


def autorizar_excepcion(
    repo: RepoPeriodosCaptacion, *, excepcion_id: str, aprobacion_juridica: bool = False,
    referencia_juridica: str = '', actor: str = '', ahora: datetime,
) -> ExcepcionDocumental:
    with repo.transaccion():
        excepcion = repo.obtener_excepcion(excepcion_id, bloquear=True)
        if excepcion is None:
            raise NotFoundError("La excepción documental no existe.")
        if excepcion.estado is not EstadoExcepcion.SOLICITADA:
            raise ConflictError("La excepción no está pendiente de autorización.")
        if actor and actor == excepcion.solicitada_por:
            raise ConflictError("Quien solicita la excepción no puede autorizarla: separe las responsabilidades.")
        pendientes = _pendientes(repo, excepcion.expediente_id)
        if not any(d in pendientes for d in excepcion.documentos):
            raise ConflictError("Los documentos de la excepción ya no están pendientes; anule la solicitud.")
        legales = [d for d in excepcion.documentos if pendientes.get(d, {}).get('requiere_juridica')]
        referencia_juridica = ' '.join((referencia_juridica or '').split())
        if legales and not aprobacion_juridica:
            raise ValidationError(
                "La excepción incluye documentos legales: registre la aprobación jurídica.", campo='aprobacion_juridica',
            )
        if aprobacion_juridica and not referencia_juridica:
            raise ValidationError("Indique la referencia del pronunciamiento jurídico.", campo='referencia_juridica')
        return repo.guardar_excepcion(replace(
            excepcion, estado=EstadoExcepcion.VIGENTE, autorizada_por=actor, autorizada_en=ahora,
            aprobacion_juridica=aprobacion_juridica, referencia_juridica=referencia_juridica,
        ))


def revocar_excepcion(
    repo: RepoPeriodosCaptacion, *, excepcion_id: str, motivo: str, actor: str = '', ahora: datetime,
) -> ExcepcionDocumental:
    motivo = _texto(motivo, "El motivo de la revocación", maximo=2000)
    with repo.transaccion():
        excepcion = repo.obtener_excepcion(excepcion_id, bloquear=True)
        if excepcion is None:
            raise NotFoundError("La excepción documental no existe.")
        if excepcion.estado is EstadoExcepcion.REVOCADA:
            return excepcion
        if excepcion.estado is EstadoExcepcion.RECHAZADA:
            raise ConflictError("La excepción ya fue rechazada.")
        return repo.guardar_excepcion(replace(
            excepcion, estado=EstadoExcepcion.REVOCADA, revocada_por=actor, revocada_en=ahora,
            motivo_revocacion=motivo,
        ))

"""Verificación documental y onboarding del expediente (A7). Sin Django."""
import re
from dataclasses import replace
from datetime import datetime

from apps.postulacion.domain.entities.periodo import (
    EstadoTarea,
    EstadoVerificacion,
    TareaIncorporacion,
    VerificacionDocumento,
)
from apps.postulacion.domain.ports.repos import DocumentosDelExpediente, RepoPostulacion
from apps.postulacion.domain.ports.repos_periodos import RepoPeriodosCaptacion
from core.domain.exceptions import NotFoundError, ValidationError

CHECKLIST_ESTANDAR = (
    ('Firma del contrato', 'Firmar el contrato o la orden de trabajo.'),
    ('Entrega de credencial', 'Entregar la credencial y el acceso institucional.'),
    ('Inducción institucional', 'Realizar la inducción general y entregar las políticas.'),
    ('Asignación de equipo', 'Entregar equipo, herramientas y accesos necesarios.'),
    ('Datos bancarios y seguridad social', 'Registrar los datos administrativos de nómina.'),
)


def _exigir_estado(valor, enum, campo: str):
    try:
        return valor if isinstance(valor, enum) else enum(str(valor))
    except ValueError as exc:
        raise ValidationError("El estado indicado no existe.", campo=campo) from exc


def _normalizar(texto: str) -> str:
    return re.sub(r'[^a-z0-9]+', ' ', (texto or '').lower()).strip()


def _digital_para(documento, digitales: list[dict]) -> dict:
    """Vincula el requerimiento con el documento digital del expediente por nombre/código (sin duplicar archivos)."""
    clave = _normalizar(f'{documento.nombre} {documento.tipo}')
    for d in digitales:
        texto = _normalizar(f"{d.get('nombre', '')} {d.get('codigo', '')}")
        if not texto:
            continue
        if clave and (clave in texto or texto in clave):
            return d
    return {}


def documentos_a_verificar(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str,
    documentos: DocumentosDelExpediente | None = None,
) -> list[VerificacionDocumento]:
    exp = repo_exp.obtener_expediente(expediente_id)
    if exp is None:
        raise NotFoundError("El expediente no existe.")
    if not exp.periodo_id:
        return []
    puestos = {p.puesto_id for p in repo.listar_postulaciones(exp.id) if p.estado.value == 'ACTIVA'}
    requeridos = [
        d for d in repo.listar_documentos(exp.periodo_id)
        if d.activo and (d.puesto_id is None or d.puesto_id in puestos)
    ]
    digitales: list[dict] = []
    if documentos is not None:
        try:
            digitales = documentos.listar(exp.id, con_contratacion=True)
        except Exception:  # noqa: BLE001
            # El checklist no debe caerse porque el módulo de documentos no tenga plantillas publicadas.
            digitales = []
    existentes = {v.documento_requerido_id: v for v in repo.listar_verificaciones(exp.id)}
    salida = []
    for d in requeridos:
        item = existentes.get(d.id) or VerificacionDocumento(
            id='', expediente_id=exp.id, documento_requerido_id=d.id, documento_nombre=d.nombre,
            documento_tipo=d.tipo, documento_etapa=d.etapa.value, documento_obligatorio=d.obligatorio,
            documento_requiere_juridica=d.requiere_juridica,
        )
        salida.append(replace(item, documento_digital=_digital_para(d, digitales)))
    return salida


def marcar_verificacion(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str, documento_requerido_id: str,
    estado: str, observaciones: str = '', actor: str = '', ahora: datetime,
) -> VerificacionDocumento:
    with repo.transaccion():
        exp = repo_exp.obtener_expediente(expediente_id, bloquear=True)
        if exp is None:
            raise NotFoundError("El expediente no existe.")
        documento = repo.obtener_documento(documento_requerido_id)
        if documento is None or documento.periodo_id != (exp.periodo_id or ''):
            raise NotFoundError("El documento requerido no pertenece al período del expediente.")
        estado = _exigir_estado(estado, EstadoVerificacion, 'estado')
        existente = next(
            (v for v in repo.listar_verificaciones(exp.id) if v.documento_requerido_id == documento.id), None,
        )
        datos = {
            'estado': estado, 'observaciones': ' '.join((observaciones or '').split()), 'verificado_por': actor,
            'verificado_en': ahora, 'documento_nombre': documento.nombre, 'documento_tipo': documento.tipo,
            'documento_etapa': documento.etapa.value, 'documento_obligatorio': documento.obligatorio,
        }
        if existente:
            return repo.guardar_verificacion(replace(existente, **datos))
        return repo.crear_verificacion(VerificacionDocumento(
            id='', expediente_id=exp.id, documento_requerido_id=documento.id, **datos,
        ))


def listar_tareas(repo: RepoPeriodosCaptacion, *, expediente_id: str) -> list[TareaIncorporacion]:
    return repo.listar_tareas(expediente_id)


def crear_tarea(
    repo: RepoPeriodosCaptacion, *, expediente_id: str, titulo: str, descripcion: str = '',
    responsable: str = '', orden: int = 0, fecha_limite=None,
) -> TareaIncorporacion:
    titulo = ' '.join((titulo or '').split())
    if not titulo:
        raise ValidationError("El título de la tarea es obligatorio.", campo='titulo')
    with repo.transaccion():
        return repo.crear_tarea(TareaIncorporacion(
            id='', expediente_id=expediente_id, titulo=titulo[:200],
            descripcion=' '.join((descripcion or '').split())[:2000], responsable=(responsable or '')[:150],
            orden=int(orden or 0), fecha_limite=fecha_limite,
        ))


def actualizar_tarea(
    repo: RepoPeriodosCaptacion, *, tarea_id: str, estado: str | None = None, evidencia: str | None = None,
    responsable: str | None = None, ahora: datetime, actor: str = '',
) -> TareaIncorporacion:
    with repo.transaccion():
        tarea = repo.obtener_tarea(tarea_id, bloquear=True)
        if tarea is None:
            raise NotFoundError("La tarea de incorporación no existe.")
        nuevo_estado = _exigir_estado(estado, EstadoTarea, 'estado') if estado else tarea.estado
        completada = nuevo_estado is EstadoTarea.COMPLETADA
        return repo.guardar_tarea(replace(
            tarea, estado=nuevo_estado,
            evidencia=tarea.evidencia if evidencia is None else ' '.join(evidencia.split())[:2000],
            responsable=tarea.responsable if responsable is None else ' '.join(responsable.split())[:150],
            completada_por=actor if completada and not tarea.completada_en else tarea.completada_por,
            completada_en=ahora if completada and not tarea.completada_en else (None if not completada else tarea.completada_en),
        ))


def eliminar_tarea(repo: RepoPeriodosCaptacion, *, tarea_id: str) -> None:
    with repo.transaccion():
        if repo.obtener_tarea(tarea_id) is None:
            raise NotFoundError("La tarea de incorporación no existe.")
        repo.eliminar_tarea(tarea_id)


def crear_checklist_estandar(repo: RepoPeriodosCaptacion, *, expediente_id: str) -> list[TareaIncorporacion]:
    with repo.transaccion():
        existentes = repo.listar_tareas(expediente_id)
        if existentes:
            return existentes
        return [
            repo.crear_tarea(TareaIncorporacion(
                id='', expediente_id=expediente_id, titulo=titulo, descripcion=descripcion, orden=i,
            ))
            for i, (titulo, descripcion) in enumerate(CHECKLIST_ESTANDAR)
        ]

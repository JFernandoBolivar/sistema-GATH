"""Postulaciones de un expediente a los cargos convocados (A4): principal, alternativas y reasignación."""
from dataclasses import replace
from datetime import datetime

from apps.postulacion.domain.entities.periodo import (
    CargosPostulante,
    Elegibilidad,
    EstadoPostulacionCargo,
    PostulacionCargo,
    PrioridadPostulacion,
)
from apps.postulacion.domain.ports.repos import RepoPostulacion
from apps.postulacion.domain.ports.repos_periodos import RepoPeriodosCaptacion
from apps.postulacion.domain.services.evaluacion_requisitos import (
    EvaluacionCargo,
    evaluar_cargo,
)
from apps.postulacion.domain.value_objects.estados import EstadoExpediente
from core.domain.exceptions import ConflictError, NotFoundError, ValidationError

ESTADOS_EDITABLES = frozenset({
    EstadoExpediente.PRE_REGISTRADO, EstadoExpediente.EN_CAPTURA, EstadoExpediente.EN_CORRECCION_DATOS,
})


def _snapshot(puesto, periodo) -> dict:
    for item in (periodo.snapshot or {}).get('puestos', []):
        if item.get('id') == puesto.id:
            return item
    return {
        'id': puesto.id, 'titulo': puesto.titulo, 'codigo': puesto.codigo, 'plazas': puesto.plazas,
        'cargo_id': puesto.cargo_id, 'cargo_especifico_id': puesto.cargo_especifico_id,
        'tipo_nomina_id': puesto.tipo_nomina_id, 'direccion_general_id': puesto.direccion_general_id,
        'direccion_linea_id': puesto.direccion_linea_id, 'coordinacion_id': puesto.coordinacion_id,
        'dependencia_id': puesto.dependencia_id, 'ubicacion': puesto.ubicacion, 'modalidad': puesto.modalidad,
    }


def _exigir_puesto_activo(puesto) -> None:
    activo = getattr(puesto, 'activo', True)
    if activo is not None and not activo:
        raise ConflictError("El cargo convocado no está activo en este período.")


def _sincronizar_principal(repo_exp: RepoPostulacion, exp, puesto) -> None:
    tiene_oficina_estructurada = any(
        valor is not None for valor in (
            puesto.dependencia_id, puesto.direccion_general_id, puesto.direccion_linea_id, puesto.coordinacion_id,
        )
    )
    repo_exp.guardar_expediente(replace(
        exp, cargo_propuesto_id=puesto.cargo_id, cargo_especifico_propuesto_id=puesto.cargo_especifico_id,
        tipo_nomina_propuesto_id=puesto.tipo_nomina_id, direccion_general_id=puesto.direccion_general_id,
        direccion_linea_id=puesto.direccion_linea_id, coordinacion_id=puesto.coordinacion_id,
        dependencia_id=puesto.dependencia_id, cargo_propuesto_texto=puesto.titulo,
        # `ubicacion` es texto libre del puesto convocado, no la oficina: sólo se usa como respaldo legado cuando el
        # puesto no tiene ninguna referencia de la estructura organizativa.
        oficina_propuesta_texto='' if tiene_oficina_estructurada else (puesto.ubicacion or ''),
    ))


def listar_postulaciones(repo: RepoPeriodosCaptacion, *, expediente_id: str) -> list[PostulacionCargo]:
    return repo.listar_postulaciones(expediente_id)


def asignar_periodo(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str, periodo_id: str,
) -> str:
    """Vincula el expediente a un período sin asignarle todavía un cargo (para que el postulante elija)."""
    with repo.transaccion():
        exp = repo_exp.obtener_expediente(expediente_id, bloquear=True)
        if exp is None:
            raise NotFoundError("El expediente no existe.")
        if exp.es_terminal:
            raise ConflictError("El expediente está cerrado.")
        periodo = repo.obtener_periodo(periodo_id)
        if periodo is None or not periodo.abierto:
            raise ConflictError("El período no existe o no está abierto.")
        if any(p.estado is EstadoPostulacionCargo.ACTIVA for p in repo.listar_postulaciones(exp.id)):
            raise ConflictError("El expediente ya tiene cargos postulados; no se puede cambiar el período sin retirarlos.")
        repo_exp.guardar_expediente(replace(
            exp, periodo_id=periodo.id, bloques_ventana1=periodo.bloques_ventana1,
        ))
        return periodo.id


def agregar_postulacion(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str, puesto_id: str,
    prioridad: str = PrioridadPostulacion.ALTERNATIVA.value, actor: str = '',
) -> PostulacionCargo:
    with repo.transaccion():
        exp = repo_exp.obtener_expediente(expediente_id, bloquear=True)
        if exp is None:
            raise NotFoundError("El expediente no existe.")
        if exp.es_terminal:
            raise ConflictError("El expediente está cerrado y no admite nuevas postulaciones.")
        puesto = repo.obtener_puesto(puesto_id, bloquear=True)
        if puesto is None:
            raise NotFoundError("El cargo convocado no existe.")
        _exigir_puesto_activo(puesto)
        periodo = repo.obtener_periodo(puesto.periodo_id)
        if periodo is None or not periodo.abierto:
            raise ConflictError("El período de ese cargo no está abierto para recibir postulaciones.")
        if exp.periodo_id and exp.periodo_id != periodo.id:
            raise ConflictError("El expediente pertenece a otro período de captación.")
        if exp.periodo_id is None:
            exp = repo_exp.guardar_expediente(replace(
                exp, periodo_id=periodo.id, bloques_ventana1=periodo.bloques_ventana1,
            ))
        try:
            prioridad = PrioridadPostulacion(str(prioridad))
        except ValueError as exc:
            raise ValidationError("La prioridad de la postulación no existe.", campo='prioridad') from exc
        activas = [p for p in repo.listar_postulaciones(exp.id) if p.estado is EstadoPostulacionCargo.ACTIVA]
        if any(p.puesto_id == puesto.id for p in activas):
            raise ConflictError("El expediente ya está postulado a ese cargo.")
        if prioridad is PrioridadPostulacion.PRINCIPAL:
            for p in activas:
                if p.prioridad is PrioridadPostulacion.PRINCIPAL:
                    repo.guardar_postulacion(replace(p, estado=EstadoPostulacionCargo.REASIGNADA, motivo='Cambio de cargo principal'))
        else:
            maximo = periodo.max_alternativas if periodo.permite_alternativas else 0
            alternativas = [p for p in activas if p.prioridad in (PrioridadPostulacion.ALTERNATIVA, PrioridadPostulacion.REASIGNADA)]
            if maximo <= 0:
                raise ConflictError("Este período no permite cargos alternativos.")
            if len(alternativas) >= maximo:
                raise ConflictError(f"Este período admite como máximo {maximo} cargo(s) alternativo(s).")
        creada = repo.crear_postulacion(PostulacionCargo(
            id='', expediente_id=exp.id, puesto_id=puesto.id, prioridad=prioridad,
            puesto_snapshot=_snapshot(puesto, periodo), evaluado_por=actor,
        ))
        if prioridad is PrioridadPostulacion.PRINCIPAL:
            _sincronizar_principal(repo_exp, exp, puesto)
        return creada


def editar_postulacion(
    repo: RepoPeriodosCaptacion, *, postulacion_id: str, elegibilidad: str | None = None,
    observaciones: str | None = None, actor: str = '', ahora: datetime,
) -> PostulacionCargo:
    with repo.transaccion():
        postulacion = repo.obtener_postulacion(postulacion_id, bloquear=True)
        if postulacion is None:
            raise NotFoundError("La postulación a cargo no existe.")
        if postulacion.estado is not EstadoPostulacionCargo.ACTIVA:
            raise ConflictError("La postulación ya fue reasignada y no se puede evaluar.")
        if elegibilidad is not None:
            try:
                elegibilidad = Elegibilidad(str(elegibilidad))
            except ValueError as exc:
                raise ValidationError("La elegibilidad indicada no existe.", campo='elegibilidad') from exc
        return repo.guardar_postulacion(replace(
            postulacion,
            elegibilidad=elegibilidad if elegibilidad is not None else postulacion.elegibilidad,
            observaciones=postulacion.observaciones if observaciones is None else observaciones.strip(),
            evaluado_por=actor, evaluado_en=ahora,
        ))


def reasignar_postulacion(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, postulacion_id: str, puesto_id: str,
    motivo: str, actor: str = '',
) -> PostulacionCargo:
    with repo.transaccion():
        anterior = repo.obtener_postulacion(postulacion_id, bloquear=True)
        if anterior is None:
            raise NotFoundError("La postulación a cargo no existe.")
        if anterior.estado is not EstadoPostulacionCargo.ACTIVA:
            raise ConflictError("La postulación ya fue reasignada.")
        motivo = ' '.join((motivo or '').split())
        if not motivo:
            raise ValidationError("Indique el motivo de la reasignación.", campo='motivo')
        nuevo = repo.obtener_puesto(puesto_id, bloquear=True)
        if nuevo is None:
            raise NotFoundError("El cargo de destino no existe.")
        _exigir_puesto_activo(nuevo)
        if nuevo.periodo_id != anterior.periodo_id:
            raise ValidationError("La reasignación debe ser a un cargo del mismo período.", campo='puesto_id')
        activas = [p for p in repo.listar_postulaciones(anterior.expediente_id) if p.estado is EstadoPostulacionCargo.ACTIVA]
        destino = next((p for p in activas if p.puesto_id == nuevo.id), None)
        if destino is not None and destino.id == anterior.id:
            raise ConflictError("El cargo de destino es el mismo que el de origen.")
        periodo = repo.obtener_periodo(nuevo.periodo_id)
        if periodo is None or not periodo.abierto:
            raise ConflictError("El período de destino no está abierto.")
        repo.guardar_postulacion(replace(anterior, estado=EstadoPostulacionCargo.REASIGNADA, motivo=motivo))
        if destino is not None:
            # Fusión aprobada: el cargo destino ya estaba como alternativa. Se promueve conservando su evaluación y
            # observaciones; no se duplica ni se pierde el historial.
            actualizada = repo.guardar_postulacion(replace(
                destino,
                prioridad=PrioridadPostulacion.PRINCIPAL
                if anterior.prioridad is PrioridadPostulacion.PRINCIPAL else destino.prioridad,
                motivo=motivo, puesto_snapshot=_snapshot(nuevo, periodo),
            ))
            if anterior.prioridad is PrioridadPostulacion.PRINCIPAL:
                exp = repo_exp.obtener_expediente(anterior.expediente_id, bloquear=True)
                if exp is not None:
                    _sincronizar_principal(repo_exp, exp, nuevo)
            return actualizada
        creada = repo.crear_postulacion(PostulacionCargo(
            id='', expediente_id=anterior.expediente_id, puesto_id=nuevo.id,
            prioridad=PrioridadPostulacion.REASIGNADA, motivo=motivo,
            puesto_snapshot=_snapshot(nuevo, periodo), evaluado_por=actor,
        ))
        if anterior.prioridad is PrioridadPostulacion.PRINCIPAL:
            exp = repo_exp.obtener_expediente(anterior.expediente_id, bloquear=True)
            if exp is not None:
                _sincronizar_principal(repo_exp, exp, nuevo)
        return creada


def cargos_disponibles_postulante(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str,
) -> CargosPostulante:
    """Lo que el portal muestra: el período del expediente, sus cargos y la selección actual."""
    exp = repo_exp.obtener_expediente(expediente_id)
    if exp is None:
        raise NotFoundError("El expediente no existe.")
    if not exp.periodo_id:
        return CargosPostulante(
            puede_elegir=False,
            motivo="Captación te asignará el cargo. Si tienes dudas, comunícate con ellos.",
        )
    periodo = repo.obtener_periodo(exp.periodo_id)
    if periodo is None:
        return CargosPostulante(
            puede_elegir=False,
            motivo="El período de captación de tu expediente no está disponible.",
        )
    puede = periodo.permite_postulante_elegir and exp.estado in ESTADOS_EDITABLES and periodo.abierto
    if periodo.permite_postulante_elegir and not periodo.abierto:
        motivo = "El período de captación ya cerró; Captación revisará tu expediente."
    elif not periodo.permite_postulante_elegir:
        motivo = "Captación te asignará el cargo. Si tienes dudas, comunícate con ellos."
    elif exp.estado not in ESTADOS_EDITABLES:
        motivo = "Tu postulación ya fue enviada; Captación revisará el cargo."
    else:
        motivo = ""
    return CargosPostulante(
        puede_elegir=puede, motivo=motivo, periodo=periodo,
        puestos=[p for p in repo.listar_puestos(periodo.id) if p.activo],
        postulaciones=repo.listar_postulaciones(exp.id),
    )


def elegir_cargos_postulante(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str, principal_id: str,
    alternativas_ids: list[str], actor_cedula: str = '',
) -> list[PostulacionCargo]:
    """El postulante elige su cargo principal y alternativas, si el período lo permite."""
    with repo.transaccion():
        exp = repo_exp.obtener_expediente(expediente_id, bloquear=True)
        if exp is None:
            raise NotFoundError("El expediente no existe.")
        if exp.estado not in ESTADOS_EDITABLES:
            raise ConflictError("Tu postulación ya fue enviada; Captación revisará el cargo.")
        if not exp.periodo_id:
            raise ConflictError("Captación todavía no te asignó un período de captación.")
        periodo = repo.obtener_periodo(exp.periodo_id, bloquear=True)
        if periodo is None or not periodo.abierto:
            raise ConflictError("El período de captación no está abierto.")
        if not periodo.permite_postulante_elegir:
            raise ConflictError("Este período no permite que el postulante elija el cargo.")
        puestos = {p.id: p for p in repo.listar_puestos(periodo.id) if p.activo}
        if principal_id not in puestos:
            raise ValidationError("El cargo principal no pertenece al período o no está activo.", campo='principal_id')
        alternativas = [str(a) for a in alternativas_ids if str(a) != principal_id]
        alternativas = list(dict.fromkeys(alternativas))
        desconocidos = [a for a in alternativas if a not in puestos]
        if desconocidos:
            raise ValidationError("Hay alternativas que no pertenecen al período o no están activas.", campo='alternativas')
        if alternativas and not periodo.permite_alternativas:
            raise ConflictError("Este período no permite cargos alternativos.")
        if len(alternativas) > periodo.max_alternativas:
            raise ConflictError(f"Este período admite como máximo {periodo.max_alternativas} alternativa(s).")
        # La selección anterior queda en el historial.
        for p in repo.listar_postulaciones(exp.id):
            if p.estado is EstadoPostulacionCargo.ACTIVA:
                repo.guardar_postulacion(replace(
                    p, estado=EstadoPostulacionCargo.REASIGNADA, motivo='Cambio de selección del postulante',
                ))
        repo.crear_postulacion(PostulacionCargo(
            id='', expediente_id=exp.id, puesto_id=principal_id, prioridad=PrioridadPostulacion.PRINCIPAL,
            puesto_snapshot=_snapshot(puestos[principal_id], periodo),
        ))
        for alt in alternativas:
            repo.crear_postulacion(PostulacionCargo(
                id='', expediente_id=exp.id, puesto_id=alt, prioridad=PrioridadPostulacion.ALTERNATIVA,
                puesto_snapshot=_snapshot(puestos[alt], periodo),
            ))
        _sincronizar_principal(repo_exp, exp, puestos[principal_id])
        return repo.listar_postulaciones(exp.id)


def evaluacion_postulacion(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, postulacion_id: str, ahora: datetime,
) -> tuple[PostulacionCargo, EvaluacionCargo]:
    postulacion = repo.obtener_postulacion(postulacion_id)
    if postulacion is None:
        raise NotFoundError("La postulación a cargo no existe.")
    exp = repo_exp.obtener_expediente(postulacion.expediente_id)
    if exp is None:
        raise NotFoundError("El expediente no existe.")
    requisitos = repo.listar_requisitos(postulacion.puesto_id)
    evaluacion = evaluar_cargo(requisitos, exp.datos_ventana1, exp.datos_ventana2, ahora.date())
    actualizada = repo.guardar_postulacion(replace(
        postulacion, resultado_sugerido=evaluacion.resultado_sugerido.value,
        evaluacion={
            'resultado_sugerido': evaluacion.resultado_sugerido.value,
            'resumen': evaluacion.resumen,
            'requisitos': [
                {
                    'id': r.requisito_id, 'categoria': r.categoria.value, 'descripcion': r.descripcion,
                    'campo': r.campo, 'operador': r.operador, 'valor_esperado': r.valor_esperado,
                    'resultado': r.resultado.value, 'valor_encontrado': r.valor_encontrado, 'detalle': r.detalle,
                }
                for r in evaluacion.requisitos
            ],
        },
        evaluacion_calculada_en=ahora,
    ))
    return actualizada, evaluacion


def exigir_cargo_principal(
    repo: RepoPeriodosCaptacion, repo_exp: RepoPostulacion, *, expediente_id: str,
) -> None:
    """Si el período permite que el postulante elija, debe tener un cargo principal antes de enviar."""
    exp = repo_exp.obtener_expediente(expediente_id)
    if exp is None or not exp.periodo_id:
        return
    periodo = repo.obtener_periodo(exp.periodo_id)
    if periodo is None or not periodo.permite_postulante_elegir or not periodo.exigir_cargo_principal:
        return
    activas = [p for p in repo.listar_postulaciones(exp.id) if p.estado is EstadoPostulacionCargo.ACTIVA]
    if not any(p.prioridad is PrioridadPostulacion.PRINCIPAL for p in activas):
        raise ValidationError(
            "Elija el cargo principal antes de enviar tu postulación.", campo='cargo_principal',
        )

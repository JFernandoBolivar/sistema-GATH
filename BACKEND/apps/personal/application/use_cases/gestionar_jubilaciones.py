"""Casos de uso de las alertas de jubilación de Bienestar Social."""
from dataclasses import dataclass
from datetime import date, datetime, timezone

from core.domain.configuracion import (
    CLAVE_JUBILACION_ALERTAS_HABILITADAS,
    CLAVE_JUBILACION_ANIOS_SERVICIO_HOMBRE,
    CLAVE_JUBILACION_ANIOS_SERVICIO_MUJER,
    CLAVE_JUBILACION_AVISAR_DATOS_INCOMPLETOS,
    CLAVE_JUBILACION_COTIZACIONES_MINIMAS,
    CLAVE_JUBILACION_EDAD_HOMBRE,
    CLAVE_JUBILACION_EDAD_MUJER,
    CLAVE_JUBILACION_EXIGIR_COTIZACIONES,
    CLAVE_JUBILACION_MESES_AVISO,
    CLAVE_JUBILACION_NOTIFICAR_CORREO,
    como_dias,
)
from core.domain.exceptions import ValidationError
from core.domain.notificaciones import CorreoSolicitado, SolicitudNotificacion
from apps.personal.domain.services.jubilacion import (
    CriteriosJubilacion,
    HITO_ANTECEDENTES_INCOMPLETOS,
    HITO_DATOS_INCOMPLETOS,
    HITO_ELEGIBLE,
    HITO_LEJOS,
    ResultadoJubilacion,
    evaluar_jubilacion,
)
from apps.personal.infrastructure.models.jubilacion_models import AlertaJubilacionModel

TIPO_JUBILACION_PROXIMA = 'JUBILACION_PROXIMA'
TIPO_JUBILACION_DATOS_INCOMPLETOS = 'JUBILACION_DATOS_INCOMPLETOS'
PERMISO_JUBILACIONES = 'bienestar.ver_jubilaciones'
MODULO_JUBILACIONES = 'personal'

ACCION_ATENDER = 'atender'
ACCION_DESCARTAR = 'descartar'
ACCION_REABRIR = 'reabrir'
ACCIONES = (ACCION_ATENDER, ACCION_DESCARTAR, ACCION_REABRIR)


def criterios_desde_configuracion(lector) -> CriteriosJubilacion:
    meses = como_dias(lector.obtener_texto(CLAVE_JUBILACION_MESES_AVISO), (12, 6, 3))
    return CriteriosJubilacion(
        edad_mujer=lector.obtener_entero(CLAVE_JUBILACION_EDAD_MUJER),
        edad_hombre=lector.obtener_entero(CLAVE_JUBILACION_EDAD_HOMBRE),
        anios_servicio_mujer=lector.obtener_entero(CLAVE_JUBILACION_ANIOS_SERVICIO_MUJER),
        anios_servicio_hombre=lector.obtener_entero(CLAVE_JUBILACION_ANIOS_SERVICIO_HOMBRE),
        meses_aviso=meses,
        exigir_cotizaciones=lector.obtener_booleano(CLAVE_JUBILACION_EXIGIR_COTIZACIONES),
        cotizaciones_minimas=lector.obtener_entero(CLAVE_JUBILACION_COTIZACIONES_MINIMAS),
    )


def alertas_habilitadas(lector) -> bool:
    return lector.obtener_booleano(CLAVE_JUBILACION_ALERTAS_HABILITADAS)


def notificar_por_correo(lector) -> bool:
    return lector.obtener_booleano(CLAVE_JUBILACION_NOTIFICAR_CORREO)


def avisar_datos_incompletos(lector) -> bool:
    return lector.obtener_booleano(CLAVE_JUBILACION_AVISAR_DATOS_INCOMPLETOS)


@dataclass(frozen=True)
class EvaluacionJubilacion:
    candidato: object
    resultado: ResultadoJubilacion
    alerta: object | None = None

    @property
    def clave(self) -> str:
        return AlertaJubilacionModel.construir_clave(
            self.candidato.id, self.resultado.hito, self.resultado.fecha_elegibilidad
        )


def evaluar_candidatos(candidatos, criterios: CriteriosJubilacion, *, corte: date):
    return [
        EvaluacionJubilacion(
            candidato=candidato,
            resultado=evaluar_jubilacion(
                fecha_nacimiento=candidato.fecha_nacimiento,
                sexo=candidato.sexo,
                periodos=list(candidato.periodos),
                criterios=criterios,
                corte=corte,
            ),
        )
        for candidato in candidatos
    ]


def _orden(evaluacion: EvaluacionJubilacion):
    fecha = evaluacion.resultado.fecha_elegibilidad
    return (
        fecha is None,
        fecha or date.max,
        evaluacion.candidato.apellidos,
        evaluacion.candidato.nombres,
        evaluacion.candidato.cedula,
    )


def _texto_busqueda(evaluacion: EvaluacionJubilacion) -> str:
    c = evaluacion.candidato
    return f'{c.cedula} {c.nombres} {c.apellidos} {c.nombre_completo}'.upper()


def _dto(evaluacion: EvaluacionJubilacion) -> dict:
    c, r, a = evaluacion.candidato, evaluacion.resultado, evaluacion.alerta
    return {
        'clave': evaluacion.clave,
        'alerta_id': str(a.id) if a else None,
        'alerta_estado': a.estado if a else AlertaJubilacionModel.ESTADO_PENDIENTE,
        'atendida_por_cedula': a.atendida_por_cedula if a else '',
        'atendida_en': a.atendida_en.isoformat() if a and a.atendida_en else None,
        'motivo_alerta': a.motivo if a else '',
        'cedula': c.cedula,
        'nombres': c.nombres,
        'apellidos': c.apellidos,
        'nombre_completo': c.nombre_completo,
        'sexo': c.sexo,
        'fecha_nacimiento': c.fecha_nacimiento.isoformat() if c.fecha_nacimiento else None,
        'dependencia_id': c.dependencia_id,
        'dependencia_nombre': c.dependencia_nombre,
        'edad': r.edad,
        'edad_requerida': r.edad_requerida,
        'anios_servicio': r.anios_servicio,
        'anios_requeridos': r.anios_requeridos,
        'fecha_edad': r.fecha_edad.isoformat() if r.fecha_edad else None,
        'fecha_servicio': r.fecha_servicio.isoformat() if r.fecha_servicio else None,
        'fecha_elegibilidad': r.fecha_elegibilidad.isoformat() if r.fecha_elegibilidad else None,
        'meses_restantes': r.meses_restantes,
        'dias_restantes': r.dias_restantes,
        'estado_elegibilidad': r.estado,
        'hito': r.hito,
        'motivos': list(r.motivos),
        'cotizaciones_por_verificar': r.cotizaciones_por_verificar,
    }


def listar_jubilaciones(
    repo, criterios: CriteriosJubilacion, *, corte: date, busqueda: str = '',
    estado: str = '', hito: str = '', alerta_estado: str = '',
    dependencia_id: int | None = None, incluir_lejos: bool = False,
    incluir_incompletos: bool = False,
    page: int = 1, page_size: int = 25, tope_pagina: int = 200,
) -> dict:
    """Evalúa a todos los activos, cruza su alerta persistida y pagina el resultado."""
    evaluaciones = evaluar_candidatos(repo.listar_candidatos(), criterios, corte=corte)
    claves = [e.clave for e in evaluaciones]
    alertas = repo.alertas_por_clave(claves)
    evaluaciones = [
        EvaluacionJubilacion(e.candidato, e.resultado, alertas.get(e.clave)) for e in evaluaciones
    ]

    resumen = {
        'total': len(evaluaciones),
        'elegibles': sum(e.resultado.hito == HITO_ELEGIBLE for e in evaluaciones),
        'proximos': sum(
            e.resultado.estado == 'PROXIMO' for e in evaluaciones
        ),
        'datos_incompletos': sum(
            e.resultado.hito in (HITO_DATOS_INCOMPLETOS, HITO_ANTECEDENTES_INCOMPLETOS)
            for e in evaluaciones
        ),
        'atendidas': sum(
            bool(e.alerta) and e.alerta.estado == AlertaJubilacionModel.ESTADO_ATENDIDA
            for e in evaluaciones
        ),
        'descartadas': sum(
            bool(e.alerta) and e.alerta.estado == AlertaJubilacionModel.ESTADO_DESCARTADA
            for e in evaluaciones
        ),
    }

    texto = (busqueda or '').strip().upper()
    filtradas = []
    for evaluacion in evaluaciones:
        r = evaluacion.resultado
        if texto and texto not in _texto_busqueda(evaluacion):
            continue
        if not incluir_lejos and r.hito == HITO_LEJOS:
            continue
        if (
            not incluir_incompletos
            and not estado
            and r.hito in (HITO_DATOS_INCOMPLETOS, HITO_ANTECEDENTES_INCOMPLETOS)
        ):
            continue
        if estado and r.estado != estado:
            continue
        if hito and r.hito != hito:
            continue
        if dependencia_id is not None and evaluacion.candidato.dependencia_id != dependencia_id:
            continue
        if alerta_estado:
            actual = evaluacion.alerta.estado if evaluacion.alerta else AlertaJubilacionModel.ESTADO_PENDIENTE
            if actual != alerta_estado:
                continue
        filtradas.append(evaluacion)

    filtradas.sort(key=_orden)
    total = len(filtradas)
    page = max(1, page)
    page_size = max(1, min(page_size, tope_pagina))
    inicio = (page - 1) * page_size
    return {
        'results': [_dto(e) for e in filtradas[inicio:inicio + page_size]],
        'total': total,
        'page': page,
        'page_size': page_size,
        'resumen': resumen,
    }


def _evaluacion_de(repo, criterios, *, cedula: str, corte: date) -> EvaluacionJubilacion:
    candidato = repo.candidato_por_cedula(cedula)
    resultado = evaluar_jubilacion(
        fecha_nacimiento=candidato.fecha_nacimiento,
        sexo=candidato.sexo,
        periodos=list(candidato.periodos),
        criterios=criterios,
        corte=corte,
    )
    evaluacion = EvaluacionJubilacion(candidato, resultado)
    return EvaluacionJubilacion(
        candidato, resultado, repo.obtener_alerta(evaluacion.clave)
    )


def marcar_jubilacion(
    repo, criterios: CriteriosJubilacion, *, cedula: str, accion: str,
    actor_cedula: str, motivo: str = '', corte: date,
) -> dict:
    """Atiende, descarta o reabre la alerta vigente de un trabajador activo."""
    if accion not in ACCIONES:
        raise ValidationError(f'Acción desconocida: «{accion}».')
    evaluacion = _evaluacion_de(repo, criterios, cedula=cedula, corte=corte)
    r = evaluacion.resultado
    if r.hito == HITO_LEJOS:
        raise ValidationError(
            'El trabajador todavía no está en ninguna ventana de aviso de jubilación.'
        )
    alerta, _ = repo.registrar_alerta(
        empleado_id=evaluacion.candidato.id,
        hito=r.hito,
        fecha_elegibilidad=r.fecha_elegibilidad,
        motivo='; '.join(r.motivos),
        detalle=_dto(evaluacion),
    )
    if accion == ACCION_REABRIR:
        alerta = repo.reabrir_alerta(alerta)
    else:
        estado = (
            AlertaJubilacionModel.ESTADO_ATENDIDA
            if accion == ACCION_ATENDER
            else AlertaJubilacionModel.ESTADO_DESCARTADA
        )
        alerta = repo.marcar_alerta(
            alerta, estado=estado, actor_cedula=actor_cedula, motivo=motivo,
        )
    return _dto(EvaluacionJubilacion(evaluacion.candidato, r, alerta))


def _mensaje(evaluacion: EvaluacionJubilacion) -> tuple[str, str]:
    c, r = evaluacion.candidato, evaluacion.resultado
    nombre = f'{c.nombre_completo} ({c.cedula})'
    if r.hito == HITO_ELEGIBLE:
        return (
            'Elegible para jubilación',
            f'{nombre} cumple la edad y los años de servicio para jubilarse. '
            'Inicie la revisión del pase a pasivo.',
        )
    if r.hito in (HITO_DATOS_INCOMPLETOS, HITO_ANTECEDENTES_INCOMPLETOS):
        return (
            'Datos incompletos para evaluar la jubilación',
            f'{nombre}: {" ".join(r.motivos)} Complete el expediente para poder evaluarlo.',
        )
    fecha = r.fecha_elegibilidad.strftime('%d/%m/%Y') if r.fecha_elegibilidad else '—'
    return (
        'Trabajador próximo a jubilarse',
        f'{nombre} estaría en condiciones de jubilarse el {fecha} '
        f'(faltan {r.meses_restantes} mes(es)). Revise su pase a pasivo.',
    )


def sincronizar_alertas(
    repo, criterios: CriteriosJubilacion, *, corte: date, notificador,
    enviar_correo: bool = False, notificar_incompletos: bool = False,
) -> dict:
    """Crea las alertas nuevas y notifica una sola vez a Bienestar Social."""
    creadas = notificadas = 0
    for evaluacion in evaluar_candidatos(repo.listar_candidatos(), criterios, corte=corte):
        r = evaluacion.resultado
        if r.hito == HITO_LEJOS:
            continue
        incompleto = r.hito in (HITO_DATOS_INCOMPLETOS, HITO_ANTECEDENTES_INCOMPLETOS)
        if incompleto and not notificar_incompletos:
            continue
        alerta, creada = repo.registrar_alerta(
            empleado_id=evaluacion.candidato.id,
            hito=r.hito,
            fecha_elegibilidad=r.fecha_elegibilidad,
            motivo='; '.join(r.motivos),
            detalle=_dto(evaluacion),
        )
        creadas += int(creada)
        if notificador is None or alerta.estado != AlertaJubilacionModel.ESTADO_PENDIENTE:
            continue
        if alerta.notificada_en is not None:
            continue
        titulo, mensaje = _mensaje(EvaluacionJubilacion(evaluacion.candidato, r, alerta))
        tipo = (
            TIPO_JUBILACION_DATOS_INCOMPLETOS
            if r.hito in (HITO_DATOS_INCOMPLETOS, HITO_ANTECEDENTES_INCOMPLETOS)
            else TIPO_JUBILACION_PROXIMA
        )
        correo = CorreoSolicitado(asunto=titulo) if enviar_correo else None
        enviadas = notificador.notificar(
            SolicitudNotificacion(
                tipo=tipo,
                titulo=titulo,
                mensaje=mensaje,
                permiso_destino=PERMISO_JUBILACIONES,
                enlace='/personal/bienestar/jubilaciones',
                ref_tipo='alerta_jubilacion',
                ref_id=str(alerta.id),
                clave=f'{r.hito}:{r.fecha_elegibilidad or "SIN_FECHA"}',
                correo=correo,
                modulo=MODULO_JUBILACIONES,
            )
        )
        if enviadas:
            alerta.notificada_en = datetime.now(timezone.utc)
            alerta.save(update_fields=['notificada_en', 'updated_at'])
            notificadas += 1
    return {'creadas': creadas, 'notificadas': notificadas}

"""
Casos de uso de los procesos de actualización iniciados por RRHH (PLAN_PROCESOS_ACTUALIZACION).

Crear/editar, abrir (materializa una solicitud HABILITADA por trabajador), prorrogar
(general o individual), cerrar y recordar. Puros: reciben puertos.
"""
from dataclasses import replace
from datetime import datetime

from apps.autogestion.domain.entities.proceso_actualizacion import (
    AlcanceProceso,
    ProrrogaProcesoActualizacion,
    ProcesoActualizacion,
    prorroga_vigente,
)
from apps.autogestion.domain.entities.solicitud_actualizacion import SolicitudActualizacion
from apps.autogestion.domain.events import EventoAutogestion, PublicadorEventos, TipoEvento
from apps.autogestion.domain.ports.repo_procesos_actualizacion import (
    LectorAlcanceTrabajadores,
    RepoProcesosActualizacion,
)
from apps.autogestion.domain.ports.repo_solicitudes import RepoSolicitudes, RepoSecciones
from apps.autogestion.domain.value_objects.estado_proceso_actualizacion import EstadoProcesoActualizacion
from apps.autogestion.domain.value_objects.estado_solicitud import EstadoSolicitud
from apps.autogestion.domain.value_objects.secciones import secciones_de_campos
from core.domain.exceptions import ConflictError, NotFoundError, ValidationError

MOTIVO_MAX = 500
SISTEMA = ''  # actor vacío = cierre automático por beat


def _motivo(valor: str) -> str:
    valor = (valor or '').strip()
    if not valor:
        raise ValidationError("El motivo es obligatorio.")
    if len(valor) > MOTIVO_MAX:
        raise ValidationError(f"El motivo no puede exceder {MOTIVO_MAX} caracteres.")
    return valor


def _validar_secciones(repo_secciones: RepoSecciones | None, campos: tuple[str, ...]) -> tuple[str, ...]:
    secciones = secciones_de_campos(campos)
    if repo_secciones is not None:
        activas = {s.codigo for s in repo_secciones.listar(solo_activas=True)}
        # Si el catálogo está vacío (instalación nueva o pruebas) no se bloquea: la lista de
        # campos ya se validó contra el catálogo de código.
        inactivas = sorted(set(secciones) - activas) if activas else []
        if inactivas:
            raise ValidationError(f"Secciones no autogestionables: {', '.join(inactivas)}.")
    return secciones


def _publicar_lote(
    publicador: PublicadorEventos, tipo: TipoEvento, proceso: ProcesoActualizacion,
    cedulas: list[str], actor: str, detalle: dict,
) -> None:
    """Un solo evento con todas las cédulas; el receptor lo reparte en tareas por lotes."""
    if not cedulas:
        return
    publicador.publicar(EventoAutogestion(
        tipo, '', '', actor, {**detalle, 'cedulas': list(dict.fromkeys(cedulas))},
        proceso_id=proceso.id,
    ))


def obtener_proceso(repo: RepoProcesosActualizacion, proceso_id: str, bloquear: bool = False) -> ProcesoActualizacion:
    proceso = repo.obtener(proceso_id, bloquear=bloquear)
    if proceso is None:
        raise NotFoundError("El proceso de actualización no existe.")
    return proceso


def crear_proceso(
    repo: RepoProcesosActualizacion, repo_secciones: RepoSecciones | None = None, *,
    nombre: str, fecha_apertura: datetime, fecha_cierre: datetime, campos: tuple[str, ...],
    actor: str, descripcion: str = '', alcance: AlcanceProceso | None = None,
    obligatorio: bool = True, dias_recordatorio: tuple[int, ...] = (),
    notificar_al_abrir: bool = False, notificar_recordatorios: bool = False,
    notificar_prorrogas: bool = False, notificar_al_cerrar: bool = False,
) -> ProcesoActualizacion:
    campos = tuple(dict.fromkeys(campos))
    proceso = ProcesoActualizacion(
        id='', nombre=nombre, descripcion=descripcion, fecha_apertura=fecha_apertura,
        fecha_cierre=fecha_cierre, alcance=alcance or AlcanceProceso(todos=True),
        secciones=_validar_secciones(repo_secciones, campos), campos=campos,
        obligatorio=obligatorio, dias_recordatorio=tuple(dias_recordatorio),
        notificar_al_abrir=notificar_al_abrir, notificar_recordatorios=notificar_recordatorios,
        notificar_prorrogas=notificar_prorrogas, notificar_al_cerrar=notificar_al_cerrar,
        creado_por=actor,
    )
    return repo.crear(proceso)


def editar_proceso(
    repo: RepoProcesosActualizacion, repo_secciones: RepoSecciones | None = None, *,
    proceso_id: str, cambios: dict,
) -> ProcesoActualizacion:
    cambios = dict(cambios)
    if 'campos' in cambios:
        cambios['campos'] = tuple(dict.fromkeys(cambios['campos']))
        cambios['secciones'] = _validar_secciones(repo_secciones, cambios['campos'])
    if 'alcance' in cambios and not isinstance(cambios['alcance'], AlcanceProceso):
        cambios['alcance'] = AlcanceProceso.desde_dict(cambios['alcance'])
    if 'dias_recordatorio' in cambios:
        cambios['dias_recordatorio'] = tuple(cambios['dias_recordatorio'])
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    actualizado = proceso.editar(**cambios)
    return repo.guardar(actualizado, proceso.version)


def abrir_proceso(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, lector: LectorAlcanceTrabajadores,
    publicador: PublicadorEventos, *, proceso_id: str, actor: str, ahora: datetime,
) -> tuple[ProcesoActualizacion, int, int]:
    """
    Abre el proceso y materializa una solicitud por trabajador del alcance. Devuelve
    (proceso, creadas, fusionadas). No duplica: fusiona con la solicitud abierta del trabajador
    y omite a quien ya la envió.
    """
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    proceso = proceso.abrir(actor, ahora)
    cedulas = lector.cedulas_en_alcance(proceso.alcance)
    if not cedulas:
        raise ConflictError("El alcance seleccionado no tiene trabajadores activos.")
    existentes = repo_solicitudes.mapa_abiertas(cedulas)

    nuevas: list[SolicitudActualizacion] = []
    fusionadas: list[SolicitudActualizacion] = []
    notificables: list[str] = []
    for cedula in cedulas:
        abiertas = existentes.get(cedula, [])
        if any(s.estado is EstadoSolicitud.ENVIADA for s in abiertas):
            continue  # ya cumplió: no se le abre otra ventana
        editable = next(
            (s for s in abiertas if s.estado in (
                EstadoSolicitud.SOLICITADA, EstadoSolicitud.HABILITADA, EstadoSolicitud.DEVUELTA,
            )),
            None,
        )
        if editable is not None:
            fusionadas.append(editable.incorporar_proceso(
                proceso_id=proceso.id, secciones=proceso.secciones, campos=proceso.campos,
                fin=proceso.fecha_cierre, actor=actor, ahora=ahora,
            ))
            notificables.append(cedula)
            continue
        nuevas.append(SolicitudActualizacion.abierta_por_proceso(
            cedula=cedula, proceso_id=proceso.id, secciones=proceso.secciones, campos=proceso.campos,
            motivo=f'Proceso de actualización de RRHH: {proceso.nombre}', fin=proceso.fecha_cierre,
            actor=actor, ahora=ahora,
        ))
        notificables.append(cedula)

    if fusionadas:
        repo_solicitudes.guardar_bloque(fusionadas)
    repo_solicitudes.crear_muchas(nuevas)
    proceso = repo.guardar(replace(proceso, total_alcance=len(cedulas)), proceso.version)

    _publicar_lote(
        publicador, TipoEvento.PROCESO_ABIERTO, proceso, notificables, actor,
        {'nombre': proceso.nombre, 'cierre': proceso.fecha_cierre.isoformat(),
         'correo': proceso.notificar_al_abrir},
    )
    return proceso, len(nuevas), len(fusionadas)


def prorrogar_proceso(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, publicador: PublicadorEventos, *,
    proceso_id: str, nueva_fecha_limite: datetime, motivo: str, actor: str, ahora: datetime,
    cedula: str | None = None,
) -> ProrrogaProcesoActualizacion:
    """General (sin cédula) o individual. Solo una vigente por alcance: para más tiempo, extiéndala."""
    motivo = _motivo(motivo)
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    if not proceso.permite_prorroga(ahora):
        raise ConflictError("Un proceso en BORRADOR no se prorroga: ábralo primero.")
    if nueva_fecha_limite <= ahora:
        raise ValidationError("La nueva fecha límite debe ser posterior a la fecha actual.")
    cedula = (cedula or '').strip()
    if cedula:
        permitidas = repo_solicitudes.cedulas_participantes(proceso.id)
        if cedula not in permitidas:
            raise ValidationError(
                f"La cédula {cedula} no pertenece al proceso o no tiene una ventana editable."
            )
    vigente = prorroga_vigente(repo.listar_prorrogas(proceso.id), cedula, ahora)
    if vigente is not None:
        raise ConflictError(
            f"Ya existe una prórroga vigente hasta {vigente.nueva_fecha_limite:%d/%m/%Y %H:%M}. "
            "Extiéndala en lugar de crear otra."
        )
    prorroga = repo.agregar_prorroga(ProrrogaProcesoActualizacion(
        id='', proceso_id=proceso.id, nueva_fecha_limite=nueva_fecha_limite, motivo=motivo,
        concedida_por=actor, cedula=cedula, fecha=ahora,
    ))
    _aplicar_prorroga(repo_solicitudes, proceso, cedula, nueva_fecha_limite, ahora)
    _notificar_prorroga(
        publicador, repo_solicitudes, proceso, cedula, nueva_fecha_limite, actor,
        correo=proceso.notificar_prorrogas,
    )
    return prorroga


def listar_participantes_prorroga(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, *,
    proceso_id: str, texto: str = '', limite: int = 20, ahora: datetime,
) -> list[dict]:
    """Trabajadores del proceso con ventana editable/vencida, con su prórroga vigente si existe."""
    proceso = obtener_proceso(repo, proceso_id)
    limite = max(1, min(int(limite), 50))
    filas = repo_solicitudes.buscar_participantes(proceso.id, texto, limite)
    prorrogas = repo.listar_prorrogas(proceso.id)
    for fila in filas:
        vigente = prorroga_vigente(prorrogas, fila['cedula'], ahora)
        fila['prorroga_vigente_hasta'] = vigente.nueva_fecha_limite if vigente else None
    return filas


def prorrogar_proceso_varias(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, publicador: PublicadorEventos, *,
    proceso_id: str, cedulas: list[str], nueva_fecha_limite: datetime, motivo: str,
    actor: str, ahora: datetime,
) -> list[ProrrogaProcesoActualizacion]:
    """Concede una prórroga individual a varios trabajadores del proceso, en una sola operación."""
    motivo = _motivo(motivo)
    cedulas = tuple(dict.fromkeys((c or '').strip() for c in cedulas if (c or '').strip()))
    if not cedulas:
        raise ValidationError("Seleccione al menos un trabajador.")
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    if not proceso.permite_prorroga(ahora):
        raise ConflictError("Un proceso en BORRADOR no se prorroga: ábralo primero.")
    if nueva_fecha_limite <= ahora:
        raise ValidationError("La nueva fecha límite debe ser posterior a la fecha actual.")
    permitidas = repo_solicitudes.cedulas_participantes(proceso.id)
    ajenas = sorted(set(cedulas) - permitidas)
    if ajenas:
        raise ValidationError(
            f"Estas cédulas no pertenecen al proceso o ya no tienen ventana editable: {', '.join(ajenas)}."
        )
    prorrogas = repo.listar_prorrogas(proceso.id)
    for cedula in cedulas:
        vigente = prorroga_vigente(prorrogas, cedula, ahora)
        if vigente is not None:
            raise ConflictError(
                f"El trabajador C.I. {cedula} ya tiene una prórroga vigente hasta "
                f"{vigente.nueva_fecha_limite:%d/%m/%Y %H:%M}. Extiéndala en lugar de crear otra."
            )
    creadas = []
    for cedula in cedulas:
        prorroga = repo.agregar_prorroga(ProrrogaProcesoActualizacion(
            id='', proceso_id=proceso.id, nueva_fecha_limite=nueva_fecha_limite, motivo=motivo,
            concedida_por=actor, cedula=cedula, fecha=ahora,
        ))
        _aplicar_prorroga(repo_solicitudes, proceso, cedula, nueva_fecha_limite, ahora)
        _notificar_prorroga(
            publicador, repo_solicitudes, proceso, cedula, nueva_fecha_limite, actor,
            correo=proceso.notificar_prorrogas,
        )
        creadas.append(prorroga)
    return creadas


def extender_prorroga(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, publicador: PublicadorEventos, *,
    proceso_id: str, prorroga_id: str, nueva_fecha_limite: datetime, motivo: str, actor: str, ahora: datetime,
) -> ProrrogaProcesoActualizacion:
    motivo = _motivo(motivo)
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    anterior = repo.obtener_prorroga(prorroga_id)
    if anterior is None or anterior.proceso_id != proceso.id:
        raise NotFoundError("La prórroga no existe.")
    if anterior.reemplazada_por:
        raise ConflictError("La prórroga ya fue reemplazada por otra.")
    if nueva_fecha_limite <= max(anterior.nueva_fecha_limite, ahora):
        raise ValidationError("La nueva fecha debe ser posterior a la vigente y a la fecha actual.")
    nueva = repo.agregar_prorroga(ProrrogaProcesoActualizacion(
        id='', proceso_id=proceso.id, nueva_fecha_limite=nueva_fecha_limite, motivo=motivo,
        concedida_por=actor, cedula=anterior.cedula, fecha=ahora,
    ))
    repo.marcar_prorroga_reemplazada(anterior.id, nueva.id, ahora)
    _aplicar_prorroga(repo_solicitudes, proceso, anterior.cedula, nueva_fecha_limite, ahora)
    _notificar_prorroga(
        publicador, repo_solicitudes, proceso, anterior.cedula, nueva_fecha_limite, actor,
        correo=proceso.notificar_prorrogas,
    )
    return nueva


def _aplicar_prorroga(
    repo_solicitudes: RepoSolicitudes, proceso: ProcesoActualizacion, cedula: str,
    nueva_fecha: datetime, ahora: datetime,
) -> None:
    """Extiende la ventana y reabre las vencidas (si la cédula ya había enviado, no hay filas que tocar)."""
    repo_solicitudes.extender_ventana_de_proceso(proceso.id, nueva_fecha, cedula or None)
    repo_solicitudes.revivir_vencidas_de_proceso(proceso.id, nueva_fecha, ahora, cedula or None)


def _notificar_prorroga(
    publicador: PublicadorEventos, repo_solicitudes: RepoSolicitudes, proceso: ProcesoActualizacion,
    cedula: str, nueva_fecha: datetime, actor: str, *, correo: bool,
) -> None:
    """Avisa a la cédula o, si la prórroga es general, a todos los que aún no han enviado."""
    if cedula:
        destinos = [cedula]
    else:
        destinos = sorted({
            s.cedula for s in repo_solicitudes.listar_de_proceso(
                proceso.id, (EstadoSolicitud.HABILITADA.value, EstadoSolicitud.DEVUELTA.value),
            )
        })
    _publicar_lote(
        publicador, TipoEvento.PROCESO_PRORROGA, proceso, destinos, actor,
        {'nombre': proceso.nombre, 'cierre': nueva_fecha.isoformat(), 'correo': correo},
    )


def cerrar_proceso(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, publicador: PublicadorEventos, *,
    proceso_id: str, actor: str, ahora: datetime,
) -> tuple[ProcesoActualizacion, int]:
    """
    Cierra el proceso. Las solicitudes HABILITADA/DEVUELTA sin prórroga vigente pasan a EXPIRADA;
    las ENVIADA siguen su revisión normal.
    """
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    proceso = repo.guardar(proceso.cerrar(actor, ahora), proceso.version)
    prorrogas = repo.listar_prorrogas(proceso.id)
    expiradas = 0
    notificables = []
    for solicitud in repo_solicitudes.listar_de_proceso(
        proceso.id, (EstadoSolicitud.HABILITADA.value, EstadoSolicitud.DEVUELTA.value),
    ):
        if prorroga_vigente(prorrogas, solicitud.cedula, ahora) is not None:
            continue
        actualizada = solicitud.expirar()
        repo_solicitudes.guardar(actualizada, solicitud.version)
        expiradas += 1
        notificables.append(solicitud.cedula)
    _publicar_lote(
        publicador, TipoEvento.PROCESO_CERRADO, proceso, notificables, actor,
        {'nombre': proceso.nombre, 'correo': proceso.notificar_al_cerrar},
    )
    return proceso, expiradas


def anular_proceso(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes, publicador: PublicadorEventos, *,
    proceso_id: str, motivo: str, actor: str, ahora: datetime,
) -> tuple[ProcesoActualizacion, int]:
    """
    Cierre anticipado conservando el historial. Expira las solicitudes pendientes (aunque tengan
    prórroga vigente); las ya ENVIADA siguen su revisión normal.
    """
    actual = obtener_proceso(repo, proceso_id, bloquear=True)
    proceso = repo.guardar(actual.anular(actor, motivo, ahora), actual.version)
    expiradas = 0
    notificables = []
    for solicitud in repo_solicitudes.listar_de_proceso(proceso.id, (
        EstadoSolicitud.SOLICITADA.value, EstadoSolicitud.HABILITADA.value, EstadoSolicitud.DEVUELTA.value,
    )):
        repo_solicitudes.guardar(solicitud.expirar(), solicitud.version)
        expiradas += 1
        notificables.append(solicitud.cedula)
    _publicar_lote(
        publicador, TipoEvento.PROCESO_ANULADO, proceso, notificables, actor,
        {'nombre': proceso.nombre, 'motivo': proceso.motivo_anulacion,
         'correo': proceso.notificar_al_cerrar},
    )
    return proceso, expiradas


def cerrar_procesos_vencidos(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes,
    publicador: PublicadorEventos, *, ahora: datetime,
) -> int:
    """Tarea periódica: cierra los procesos ABIERTOS cuya fecha de cierre ya pasó."""
    cerrados = 0
    for proceso in repo.listar_abiertos_vencidos(ahora):
        cerrar_proceso(
            repo, repo_solicitudes, publicador, proceso_id=proceso.id, actor=SISTEMA, ahora=ahora,
        )
        cerrados += 1
    return cerrados


def abrir_procesos_programados(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes,
    lector: LectorAlcanceTrabajadores, publicador: PublicadorEventos, *, ahora: datetime,
) -> int:
    """Tarea periódica: abre los procesos BORRADOR cuya fecha de apertura ya llegó."""
    abiertos = 0
    for proceso in repo.listar_borradores_programados(ahora):
        abrir_proceso(
            repo, repo_solicitudes, lector, publicador,
            proceso_id=proceso.id, actor=SISTEMA, ahora=ahora,
        )
        abiertos += 1
    return abiertos


def enviar_recordatorios(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes,
    publicador: PublicadorEventos, *, ahora: datetime,
) -> int:
    """N días antes del cierre avisa a quienes no han enviado; idempotente por (proceso, N, cédula)."""
    avisos = 0
    for proceso in repo.listar_abiertos():
        if not proceso.en_plazo(ahora) or not proceso.dias_recordatorio:
            continue
        faltan = (proceso.fecha_cierre.astimezone(ahora.tzinfo).date() - ahora.date()).days
        if faltan not in proceso.dias_recordatorio:
            continue
        pendientes = [
            solicitud.cedula for solicitud in repo_solicitudes.listar_de_proceso(
                proceso.id, (EstadoSolicitud.HABILITADA.value, EstadoSolicitud.DEVUELTA.value),
            )
        ]
        _publicar_lote(
            publicador, TipoEvento.PROCESO_RECORDATORIO, proceso, pendientes, SISTEMA,
            {
                'nombre': proceso.nombre, 'dias': faltan, 'cierre': proceso.fecha_cierre.isoformat(),
                'correo': proceso.notificar_recordatorios,
            },
        )
        avisos += len(pendientes)
    return avisos


def eliminar_proceso(repo: RepoProcesosActualizacion, *, proceso_id: str) -> None:
    """Solo se elimina un BORRADOR: un proceso abierto o cerrado ya generó solicitudes y avisos."""
    proceso = obtener_proceso(repo, proceso_id, bloquear=True)
    if proceso.estado is not EstadoProcesoActualizacion.BORRADOR:
        raise ConflictError(
            "Solo se puede eliminar un proceso en borrador. Un proceso abierto conserva su historial."
        )
    repo.eliminar(proceso.id)


def conciliar_alcance_procesos(
    repo: RepoProcesosActualizacion, repo_solicitudes: RepoSolicitudes,
    lector: LectorAlcanceTrabajadores, publicador: PublicadorEventos, *, ahora: datetime,
) -> int:
    """
    Tarea diaria: incorpora a los trabajadores que entraron al alcance después de la apertura
    (nuevos ingresos o cambios de unidad) sin duplicar a quienes ya tienen solicitud abierta o enviada.
    """
    incorporados = 0
    for proceso in repo.listar_abiertos():
        if not proceso.en_plazo(ahora):
            continue
        cedulas = lector.cedulas_en_alcance(proceso.alcance)
        existentes = repo_solicitudes.mapa_abiertas(cedulas)
        nuevas: list[SolicitudActualizacion] = []
        for cedula in cedulas:
            if existentes.get(cedula):
                continue
            nuevas.append(SolicitudActualizacion.abierta_por_proceso(
                cedula=cedula, proceso_id=proceso.id, secciones=proceso.secciones, campos=proceso.campos,
                motivo=f'Proceso de actualización de RRHH: {proceso.nombre}', fin=proceso.fecha_cierre,
                actor=SISTEMA, ahora=ahora,
            ))
        if nuevas:
            repo_solicitudes.crear_muchas(nuevas)
            _publicar_lote(
                publicador, TipoEvento.PROCESO_ABIERTO, proceso,
                [s.cedula for s in nuevas], SISTEMA,
                {'nombre': proceso.nombre, 'cierre': proceso.fecha_cierre.isoformat(),
                 'correo': proceso.notificar_al_abrir},
            )
        if proceso.total_alcance != len(cedulas):
            repo.guardar(replace(proceso, total_alcance=len(cedulas)), proceso.version)
        incorporados += len(nuevas)
    return incorporados

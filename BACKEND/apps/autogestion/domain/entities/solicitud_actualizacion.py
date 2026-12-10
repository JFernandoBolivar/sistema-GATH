"""
Entidades de la solicitud de actualización de datos (PLAN_PRIORIDAD §2.1 y §2.3).

Inmutables; cada transición devuelve una copia nueva y valida la máquina de estados.
Sin Django (regla B1). Los actores se registran por cédula.
"""
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from apps.autogestion.domain.value_objects.estado_solicitud import (
    ESTADOS_ABIERTOS,
    ESTADOS_EDITABLES,
    EstadoSolicitud,
    validar_transicion,
)
from apps.autogestion.domain.value_objects.secciones import DecisionCambio, campos_de_secciones, seccion_de_clave
from core.domain.exceptions import ConflictError, ValidationError

PLAZO_DIAS_MIN = 1
PLAZO_DIAS_MAX = 90

ORIGEN_TRABAJADOR = 'TRABAJADOR'
ORIGEN_PROCESO = 'PROCESO'


@dataclass(frozen=True)
class SolicitudActualizacion:
    id: str
    cedula: str
    estado: EstadoSolicitud
    secciones_solicitadas: tuple[str, ...]
    motivo: str
    secciones_habilitadas: tuple[str, ...] = ()
    ventana_inicio: datetime | None = None
    ventana_fin: datetime | None = None
    plazo_dias: int | None = None
    habilitada_por: str = ''
    decidida_por: str = ''
    motivo_decision: str = ''
    version: int = 1
    fecha_solicitud: datetime | None = None
    fecha_envio: datetime | None = None
    fecha_decision: datetime | None = None
    # Decisión G (B16): el trabajador pide CAMPOS concretos (`entidad.campo`); las secciones solo agrupan.
    campos_solicitados: tuple[str, ...] = ()
    campos_habilitados: tuple[str, ...] = ()
    # Última devolución de Bienestar (se conserva al reenviar, como historial visible al trabajador).
    motivo_devolucion: str = ''
    devuelta_por: str = ''
    fecha_devolucion: datetime | None = None
    # Proceso iniciado por RRHH que abrió esta ventana (vacío si la pidió el trabajador).
    proceso_id: str | None = None
    origen: str = ORIGEN_TRABAJADOR

    @property
    def abierta(self) -> bool:
        return self.estado in ESTADOS_ABIERTOS

    def ventana_vigente(self, ahora: datetime) -> bool:
        return (
            self.estado in ESTADOS_EDITABLES
            and self.ventana_fin is not None
            and ahora <= self.ventana_fin
        )

    def exigir_ventana_vigente(self, ahora: datetime) -> None:
        if self.estado not in ESTADOS_EDITABLES:
            raise ConflictError(f"La solicitud está {self.estado.value}: no admite cambios del trabajador.")
        if not self.ventana_vigente(ahora):
            raise ConflictError("La ventana de actualización venció. Solicite una nueva actualización.")

    # ── Apertura por proceso de RRHH ──
    @classmethod
    def abierta_por_proceso(
        cls, *, cedula: str, proceso_id: str, secciones: tuple[str, ...], campos: tuple[str, ...],
        motivo: str, fin: datetime, actor: str, ahora: datetime,
    ) -> 'SolicitudActualizacion':
        """Solicitud ya HABILITADA por un proceso de RRHH (no pasó por SOLICITADA)."""
        if not cedula:
            raise ValidationError("La solicitud de proceso requiere una cédula.")
        if not campos:
            raise ValidationError("El proceso no tiene campos habilitados.")
        plazo = max(1, min(PLAZO_DIAS_MAX, (fin.date() - ahora.date()).days + (1 if fin > ahora else 0)))
        return cls(
            id='', cedula=cedula, estado=EstadoSolicitud.HABILITADA,
            secciones_solicitadas=tuple(dict.fromkeys(secciones)), motivo=motivo,
            secciones_habilitadas=tuple(dict.fromkeys(secciones)),
            ventana_inicio=ahora, ventana_fin=fin, plazo_dias=plazo, habilitada_por=actor,
            campos_solicitados=tuple(dict.fromkeys(campos)),
            campos_habilitados=tuple(dict.fromkeys(campos)),
            proceso_id=proceso_id, origen=ORIGEN_PROCESO,
        )

    def incorporar_proceso(
        self, *, proceso_id: str, secciones: tuple[str, ...], campos: tuple[str, ...],
        fin: datetime, actor: str, ahora: datetime,
    ) -> 'SolicitudActualizacion':
        """
        Fusiona el proceso en una solicitud abierta del trabajador: une campos y toma la ventana
        mayor. Nunca duplica la fila. Una solicitud ya ENVIADA no se toca (el trabajador ya cumplió).
        """
        if self.estado not in (EstadoSolicitud.SOLICITADA, EstadoSolicitud.HABILITADA, EstadoSolicitud.DEVUELTA):
            raise ConflictError(f"La solicitud está {self.estado.value}: no se puede fusionar con un proceso.")
        solicitadas = tuple(dict.fromkeys((*self.secciones_solicitadas, *secciones)))
        campos_solicitados = tuple(dict.fromkeys((*self.campos_solicitados, *campos)))
        habilitadas = tuple(dict.fromkeys((*self.secciones_habilitadas, *secciones)))
        campos_habilitados = tuple(dict.fromkeys((*self.campos_habilitados, *campos)))
        ventana_fin = max(v for v in (self.ventana_fin, fin) if v is not None)
        return replace(
            self, estado=EstadoSolicitud.HABILITADA,
            secciones_solicitadas=solicitadas, campos_solicitados=campos_solicitados,
            secciones_habilitadas=habilitadas, campos_habilitados=campos_habilitados,
            ventana_inicio=self.ventana_inicio or ahora, ventana_fin=ventana_fin,
            habilitada_por=actor, proceso_id=self.proceso_id or proceso_id,
            origen=ORIGEN_PROCESO if not self.proceso_id else self.origen,
        )

    def revivir_por_prorroga(self, *, fin: datetime, ahora: datetime) -> 'SolicitudActualizacion':
        """Una prórroga del proceso reabre una solicitud que había vencido (misma fila, sin duplicar)."""
        if self.estado is not EstadoSolicitud.EXPIRADA:
            raise ConflictError("Solo se reabre una solicitud vencida.")
        if fin <= ahora:
            raise ValidationError("La prórroga debe vencer en el futuro.")
        return replace(self, estado=EstadoSolicitud.HABILITADA, ventana_fin=fin)

    # ── Transiciones ──
    def habilitar(self, secciones: tuple[str, ...], plazo_dias: int, actor: str, ahora: datetime) -> 'SolicitudActualizacion':
        if self.estado is not EstadoSolicitud.SOLICITADA:
            raise ConflictError("Solo se habilita la ventana de una solicitud en estado SOLICITADA.")
        validar_transicion(self.estado, EstadoSolicitud.HABILITADA)
        if not PLAZO_DIAS_MIN <= plazo_dias <= PLAZO_DIAS_MAX:
            raise ValidationError(f"El plazo debe estar entre {PLAZO_DIAS_MIN} y {PLAZO_DIAS_MAX} días.")
        if not secciones or not set(secciones) <= set(self.secciones_solicitadas):
            raise ValidationError("Las secciones a habilitar deben ser un subconjunto no vacío de las solicitadas.")
        solicitados = self.campos_solicitados or campos_de_secciones(self.secciones_solicitadas)
        habilitados = tuple(c for c in solicitados if seccion_de_clave(c) in secciones)
        return replace(
            self, estado=EstadoSolicitud.HABILITADA, secciones_habilitadas=tuple(secciones), campos_habilitados=habilitados,
            ventana_inicio=ahora, ventana_fin=ahora + timedelta(days=plazo_dias), plazo_dias=plazo_dias,
            habilitada_por=actor,
        )

    def prorrogar(self, nueva_fin: datetime, ahora: datetime) -> 'SolicitudActualizacion':
        if self.estado not in ESTADOS_EDITABLES:
            raise ConflictError("Solo se prorroga una ventana habilitada o devuelta al trabajador.")
        if nueva_fin <= ahora or (self.ventana_fin and nueva_fin <= self.ventana_fin):
            raise ValidationError("La nueva fecha límite debe ser posterior a la vigente y a la fecha actual.")
        if nueva_fin > ahora + timedelta(days=PLAZO_DIAS_MAX):
            raise ValidationError(f"La prórroga no puede exceder {PLAZO_DIAS_MAX} días desde hoy.")
        return replace(self, ventana_fin=nueva_fin)

    def enviar(self, ahora: datetime) -> 'SolicitudActualizacion':
        self.exigir_ventana_vigente(ahora)
        validar_transicion(self.estado, EstadoSolicitud.ENVIADA)
        return replace(self, estado=EstadoSolicitud.ENVIADA, fecha_envio=ahora)

    def devolver(self, actor: str, motivo: str, ahora: datetime) -> 'SolicitudActualizacion':
        """Bienestar devuelve la solicitud ENVIADA con motivo; el trabajador corrige dentro del plazo vigente."""
        validar_transicion(self.estado, EstadoSolicitud.DEVUELTA)
        if actor == self.cedula:
            raise ConflictError("Nadie puede decidir su propia solicitud de actualización.")
        if not (motivo or '').strip():
            raise ValidationError("El motivo de la devolución es obligatorio.")
        return replace(
            self, estado=EstadoSolicitud.DEVUELTA, motivo_devolucion=motivo.strip(), devuelta_por=actor,
            fecha_devolucion=ahora,
        )

    def expirar(self) -> 'SolicitudActualizacion':
        validar_transicion(self.estado, EstadoSolicitud.EXPIRADA)
        return replace(self, estado=EstadoSolicitud.EXPIRADA)

    def decidir(self, destino: EstadoSolicitud, actor: str, motivo: str, ahora: datetime) -> 'SolicitudActualizacion':
        validar_transicion(self.estado, destino)
        if destino in (EstadoSolicitud.HABILITADA, EstadoSolicitud.EXPIRADA, EstadoSolicitud.DEVUELTA):
            raise ConflictError("Destino inválido para una decisión.")
        if actor == self.cedula:
            raise ConflictError("Nadie puede decidir su propia solicitud de actualización.")
        return replace(self, estado=destino, decidida_por=actor, motivo_decision=motivo, fecha_decision=ahora)


@dataclass(frozen=True)
class ProrrogaVentana:
    id: str
    solicitud_id: str
    fecha_fin_anterior: datetime
    fecha_fin_nueva: datetime
    motivo: str
    prorrogada_por: str
    fecha: datetime | None = None


@dataclass(frozen=True)
class CambioPropuesto:
    """Compartido con la fe de vida (`origen_tipo`). Un MODIFICAR es un campo; un CREAR, un registro."""

    id: str
    origen_tipo: str
    origen_id: str
    seccion: str
    accion: str
    entidad_destino: str
    campo: str
    valor_propuesto: object
    entidad_id: str | None = None
    valor_anterior: object = None
    referencia: str | None = None
    decision: DecisionCambio = DecisionCambio.PENDIENTE
    motivo_decision: str = ''
    decidido_por: str = ''
    fecha_decision: datetime | None = None

    def con_decision(self, decision: DecisionCambio, motivo: str, actor: str, ahora: datetime) -> 'CambioPropuesto':
        if self.decision is not DecisionCambio.PENDIENTE:
            raise ConflictError("El cambio ya fue decidido.")
        if decision is DecisionCambio.RECHAZADO and not motivo.strip():
            raise ValidationError("El rechazo de un campo exige un motivo.")
        return replace(self, decision=decision, motivo_decision=motivo.strip(), decidido_por=actor, fecha_decision=ahora)


@dataclass(frozen=True)
class SoporteDocumental:
    id: str
    origen_tipo: str
    origen_id: str
    seccion: str
    tipo: str
    clave_s3: str
    mime_real: str
    tamano_bytes: int
    sha256: str
    nombre_original: str
    subido_por: str
    fecha: datetime | None = None
    entidad_id: str | None = None
    referencia: str | None = None


@dataclass(frozen=True)
class SeccionAutogestionable:
    codigo: str
    nombre: str
    requiere_soporte: bool
    activa: bool = True
    orden: int = 0


@dataclass(frozen=True)
class DatosComplementarios:
    cedula: str
    correo_alternativo: str | None = None
    tiene_hijos: bool | None = None
    actualizado_en: datetime | None = None
    actualizado_por: str = ''

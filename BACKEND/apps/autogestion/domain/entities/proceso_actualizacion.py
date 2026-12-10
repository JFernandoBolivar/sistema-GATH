"""
Proceso de actualización de expedientes iniciado por RRHH (PLAN_PROCESOS_ACTUALIZACION).

Es el equivalente, para trabajadores ACTIVOS, de los procesos de fe de vida: RRHH define
un alcance, los campos exigidos y una ventana; al abrirlo se materializa una solicitud
HABILITADA por trabajador y se reutiliza todo el flujo de revisión existente.

Sin Django (regla B1). Actores por cédula.
"""
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from apps.autogestion.domain.services.politica_condicion import (
    CONDICION_ACTIVO,
    CONDICION_PASIVO,
)
from apps.autogestion.domain.value_objects.estado_proceso_actualizacion import (
    EstadoProcesoActualizacion,
    validar_transicion_proceso,
)
from apps.autogestion.domain.value_objects.secciones import seccion_de_clave
from core.domain.exceptions import ConflictError, ValidationError

NOMBRE_MAX = 160
DESCRIPCION_MAX = 1000
MAX_DIAS_RECORDATORIO = 365
MAX_RECORDATORIOS = 10
MAX_CEDULAS_ALCANCE = 5000
PLAZO_MAX_DIAS = 365
MOTIVO_ANULACION_MAX = 500


@dataclass(frozen=True)
class AlcanceProceso:
    """
    Criterios del alcance. `todos=True` incluye a todos los activos. Si no, se toma la unión de
    direcciones/dependencias/coordinaciones/cédulas seleccionadas. `solo_incompletos` filtra,
    además, a quienes tienen datos básicos faltantes (correo, teléfono o foto).
    """

    todos: bool = False
    direcciones: tuple[int, ...] = ()
    dependencias: tuple[int, ...] = ()
    direcciones_linea: tuple[int, ...] = ()
    coordinaciones: tuple[int, ...] = ()
    cedulas: tuple[str, ...] = ()
    # Por defecto, el alcance es el personal activo. RRHH puede añadir pasivos explícitamente.
    condiciones: tuple[str, ...] = (CONDICION_ACTIVO,)
    solo_incompletos: bool = False

    def __post_init__(self):
        for nombre, valores in (
            ('direcciones', self.direcciones),
            ('dependencias', self.dependencias),
            ('direcciones_linea', self.direcciones_linea),
            ('coordinaciones', self.coordinaciones),
        ):
            if any(not isinstance(v, int) or isinstance(v, bool) or v < 1 for v in valores):
                raise ValidationError(f"El alcance contiene identificadores inválidos en {nombre}.")
            if len(set(valores)) != len(valores):
                raise ValidationError(f"El alcance tiene {nombre} repetidas.")
        cedulas = tuple(str(c).strip() for c in self.cedulas)
        if any(not c.isdigit() or len(c) > 15 for c in cedulas):
            raise ValidationError("Las cédulas del alcance deben ser numéricas.")
        if len(cedulas) > MAX_CEDULAS_ALCANCE:
            raise ValidationError(f"El alcance admite como máximo {MAX_CEDULAS_ALCANCE} cédulas explícitas.")
        if len(set(cedulas)) != len(cedulas):
            raise ValidationError("El alcance tiene cédulas repetidas.")
        condiciones = tuple(dict.fromkeys(self.condiciones))
        if not condiciones or set(condiciones) - {CONDICION_ACTIVO, CONDICION_PASIVO}:
            raise ValidationError("Seleccione al menos una condición: activos o pasivos.")
        object.__setattr__(self, 'cedulas', cedulas)
        object.__setattr__(self, 'condiciones', condiciones)
        if not self.todos and not (
            self.direcciones or self.dependencias or self.direcciones_linea
            or self.coordinaciones or self.cedulas
        ):
            if not self.solo_incompletos:
                raise ValidationError("Seleccione un alcance: todos los activos o alguna unidad/cédula.")

    @property
    def vacio(self) -> bool:
        return not (
            self.todos or self.direcciones or self.dependencias or self.direcciones_linea
            or self.coordinaciones or self.cedulas or self.solo_incompletos
        )

    def a_dict(self) -> dict:
        return {
            'todos': self.todos,
            'direcciones': list(self.direcciones),
            'dependencias': list(self.dependencias),
            'direcciones_linea': list(self.direcciones_linea),
            'coordinaciones': list(self.coordinaciones),
            'cedulas': list(self.cedulas),
            'condiciones': list(self.condiciones),
            'solo_incompletos': self.solo_incompletos,
        }

    @classmethod
    def desde_dict(cls, datos: dict | None) -> 'AlcanceProceso':
        datos = datos or {}
        return cls(
            todos=bool(datos.get('todos')),
            direcciones=tuple(datos.get('direcciones') or ()),
            dependencias=tuple(datos.get('dependencias') or ()),
            direcciones_linea=tuple(datos.get('direcciones_linea') or ()),
            coordinaciones=tuple(datos.get('coordinaciones') or ()),
            cedulas=tuple(datos.get('cedulas') or ()),
            condiciones=tuple(datos.get('condiciones') or (CONDICION_ACTIVO,)),
            solo_incompletos=bool(datos.get('solo_incompletos')),
        )


@dataclass(frozen=True)
class ProcesoActualizacion:
    id: str
    nombre: str
    fecha_apertura: datetime
    fecha_cierre: datetime
    estado: EstadoProcesoActualizacion = EstadoProcesoActualizacion.BORRADOR
    descripcion: str = ''
    alcance: AlcanceProceso = AlcanceProceso(todos=True, condiciones=(CONDICION_ACTIVO,))
    secciones: tuple[str, ...] = ()
    campos: tuple[str, ...] = ()
    obligatorio: bool = True
    dias_recordatorio: tuple[int, ...] = ()
    # Opt-in: el aviso interno siempre se emite; el correo solo si RRHH lo activa.
    notificar_al_abrir: bool = False
    notificar_recordatorios: bool = False
    notificar_prorrogas: bool = False
    notificar_al_cerrar: bool = False
    creado_por: str = ''
    abierto_por: str = ''
    cerrado_por: str = ''
    fecha_cierre_real: datetime | None = None
    anulado_por: str = ''
    motivo_anulacion: str = ''
    fecha_anulacion: datetime | None = None
    total_alcance: int = 0
    version: int = 1

    def __post_init__(self):
        nombre = (self.nombre or '').strip()
        if not nombre:
            raise ValidationError("El proceso debe tener un nombre.")
        if len(nombre) > NOMBRE_MAX:
            raise ValidationError(f"El nombre no puede exceder {NOMBRE_MAX} caracteres.")
        if len(self.descripcion or '') > DESCRIPCION_MAX:
            raise ValidationError(f"La descripción no puede exceder {DESCRIPCION_MAX} caracteres.")
        if self.fecha_cierre <= self.fecha_apertura:
            raise ValidationError("La fecha de cierre debe ser posterior a la de apertura.")
        if (self.fecha_cierre - self.fecha_apertura) > timedelta(days=PLAZO_MAX_DIAS):
            raise ValidationError(f"El proceso no puede durar más de {PLAZO_MAX_DIAS} días; use prórrogas.")
        if not self.campos:
            raise ValidationError("Seleccione al menos un campo a actualizar.")
        desconocidos = sorted(c for c in self.campos if seccion_de_clave(c) is None)
        if desconocidos:
            raise ValidationError(f"Campos no autogestionables: {', '.join(desconocidos)}.")
        dias = tuple(self.dias_recordatorio)
        if any(not isinstance(d, int) or isinstance(d, bool) or not 1 <= d <= MAX_DIAS_RECORDATORIO for d in dias):
            raise ValidationError(f"Los recordatorios deben ser días enteros entre 1 y {MAX_DIAS_RECORDATORIO}.")
        if len(set(dias)) != len(dias) or len(dias) > MAX_RECORDATORIOS:
            raise ValidationError(f"Los recordatorios no pueden repetirse ni superar {MAX_RECORDATORIOS}.")
        object.__setattr__(self, 'nombre', nombre)
        object.__setattr__(self, 'descripcion', (self.descripcion or '').strip())
        object.__setattr__(self, 'dias_recordatorio', tuple(sorted(dias, reverse=True)))
        object.__setattr__(self, 'secciones', tuple(dict.fromkeys(self.secciones)))
        object.__setattr__(self, 'campos', tuple(dict.fromkeys(self.campos)))
        if self.alcance.vacio:
            raise ValidationError("El proceso debe tener un alcance.")

    # ── Consultas ──
    def en_plazo(self, ahora: datetime) -> bool:
        return self.estado is EstadoProcesoActualizacion.ABIERTO and ahora <= self.fecha_cierre

    def vencido(self, ahora: datetime) -> bool:
        return self.estado is EstadoProcesoActualizacion.ABIERTO and ahora > self.fecha_cierre

    def permite_edicion(self) -> bool:
        return self.estado is EstadoProcesoActualizacion.BORRADOR

    def permite_prorroga(self, ahora: datetime) -> bool:
        return self.estado in (
            EstadoProcesoActualizacion.ABIERTO, EstadoProcesoActualizacion.CERRADO,
        )

    # ── Transiciones ──
    def editar(self, **cambios) -> 'ProcesoActualizacion':
        """BORRADOR: todo. ABIERTO: solo descripción y recordatorios. CERRADO: nada."""
        permitidos = {
            'nombre', 'descripcion', 'fecha_apertura', 'fecha_cierre', 'alcance', 'secciones', 'campos',
            'obligatorio', 'dias_recordatorio', 'notificar_al_abrir', 'notificar_recordatorios',
            'notificar_prorrogas', 'notificar_al_cerrar',
        }
        if not cambios or set(cambios) - permitidos:
            raise ValidationError("Indique al menos un campo editable del proceso.")
        if self.estado in (EstadoProcesoActualizacion.CERRADO, EstadoProcesoActualizacion.ANULADO):
            raise ConflictError("Un proceso cerrado o anulado no se edita.")
        if self.estado is EstadoProcesoActualizacion.ABIERTO and set(cambios) - {
            'descripcion', 'dias_recordatorio', 'notificar_recordatorios',
        }:
            raise ConflictError("Un proceso abierto solo admite cambiar su descripción y sus recordatorios.")
        return replace(self, **cambios)

    def abrir(self, actor: str, ahora: datetime) -> 'ProcesoActualizacion':
        validar_transicion_proceso(self.estado, EstadoProcesoActualizacion.ABIERTO)
        if self.fecha_cierre <= ahora:
            raise ValidationError("La fecha de cierre ya pasó: actualícela antes de abrir el proceso.")
        return replace(self, estado=EstadoProcesoActualizacion.ABIERTO, abierto_por=actor)

    def cerrar(self, actor: str, ahora: datetime) -> 'ProcesoActualizacion':
        validar_transicion_proceso(self.estado, EstadoProcesoActualizacion.CERRADO)
        return replace(
            self, estado=EstadoProcesoActualizacion.CERRADO, cerrado_por=actor, fecha_cierre_real=ahora,
        )

    def anular(self, actor: str, motivo: str, ahora: datetime) -> 'ProcesoActualizacion':
        """Cierre anticipado conservando el historial. Exige motivo y no aplica a borradores."""
        validar_transicion_proceso(self.estado, EstadoProcesoActualizacion.ANULADO)
        motivo = (motivo or '').strip()
        if not motivo:
            raise ValidationError("El motivo de la anulación es obligatorio.")
        if len(motivo) > MOTIVO_ANULACION_MAX:
            raise ValidationError(f"El motivo no puede exceder {MOTIVO_ANULACION_MAX} caracteres.")
        return replace(
            self, estado=EstadoProcesoActualizacion.ANULADO, anulado_por=actor,
            motivo_anulacion=motivo, fecha_anulacion=ahora,
        )


@dataclass(frozen=True)
class ProrrogaProcesoActualizacion:
    """`cedula` vacía = prórroga general (todo el proceso); con cédula = individual."""

    id: str
    proceso_id: str
    nueva_fecha_limite: datetime
    motivo: str
    concedida_por: str
    cedula: str = ''
    fecha: datetime | None = None
    reemplazada_por: str | None = None
    reemplazada_en: datetime | None = None

    def __post_init__(self):
        if not (self.motivo or '').strip():
            raise ValidationError("La prórroga exige un motivo.")
        if self.nueva_fecha_limite is None:
            raise ValidationError("La prórroga exige una nueva fecha límite.")

    @property
    def general(self) -> bool:
        return not self.cedula

    def alcanza(self, cedula: str) -> bool:
        return self.general or self.cedula == cedula

    def vigente(self, ahora: datetime) -> bool:
        return self.reemplazada_por is None and ahora <= self.nueva_fecha_limite

    def estado(self, ahora: datetime) -> str:
        if self.reemplazada_por:
            return 'REEMPLAZADA'
        return 'VIGENTE' if ahora <= self.nueva_fecha_limite else 'VENCIDA'


@dataclass(frozen=True)
class ResumenProrrogas:
    total: int = 0
    vigentes: int = 0
    hasta: datetime | None = None

    @classmethod
    def de(cls, prorrogas: list[ProrrogaProcesoActualizacion], ahora: datetime) -> 'ResumenProrrogas':
        vigentes = [p for p in prorrogas if p.vigente(ahora)]
        return cls(
            total=len(prorrogas),
            vigentes=len(vigentes),
            hasta=max((p.nueva_fecha_limite for p in vigentes), default=None),
        )


def prorroga_vigente(
    prorrogas: list[ProrrogaProcesoActualizacion], cedula: str, ahora: datetime,
) -> ProrrogaProcesoActualizacion | None:
    """La prórroga (individual o general) vigente que más tarde vence, o None."""
    aplicables = [p for p in prorrogas if p.alcanza(cedula) and p.vigente(ahora)]
    return max(aplicables, key=lambda p: p.nueva_fecha_limite, default=None)


def fin_efectivo(
    proceso: ProcesoActualizacion, prorrogas: list[ProrrogaProcesoActualizacion], cedula: str, ahora: datetime,
) -> datetime:
    """Fecha límite real para una cédula: la del proceso o la de su prórroga vigente, la mayor."""
    prorroga = prorroga_vigente(prorrogas, cedula, ahora)
    if prorroga is not None:
        return max(proceso.fecha_cierre, prorroga.nueva_fecha_limite)
    return proceso.fecha_cierre

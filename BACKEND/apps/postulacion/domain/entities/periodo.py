"""Períodos de captación, cargos convocados y sus requisitos/documentos. Sin Django."""
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum


class EstadoPeriodo(str, Enum):
    BORRADOR = 'BORRADOR'
    ABIERTO = 'ABIERTO'
    CERRADO = 'CERRADO'


class CategoriaRequisito(str, Enum):
    LEGAL = 'LEGAL'
    INSTITUCIONAL = 'INSTITUCIONAL'
    DESEABLE = 'DESEABLE'
    INFORMATIVO = 'INFORMATIVO'


class EtapaDocumento(str, Enum):
    POSTULACION = 'POSTULACION'
    VERIFICACION = 'VERIFICACION'
    ONBOARDING = 'ONBOARDING'


class PrioridadPostulacion(str, Enum):
    PRINCIPAL = 'PRINCIPAL'
    ALTERNATIVA = 'ALTERNATIVA'
    REASIGNADA = 'REASIGNADA'


class EstadoPostulacionCargo(str, Enum):
    ACTIVA = 'ACTIVA'
    REASIGNADA = 'REASIGNADA'


class Elegibilidad(str, Enum):
    PENDIENTE = 'PENDIENTE'
    CUMPLE = 'CUMPLE'
    NO_CUMPLE = 'NO_CUMPLE'
    NO_EVALUABLE = 'NO_EVALUABLE'


class EstadoVerificacion(str, Enum):
    PENDIENTE = 'PENDIENTE'
    VERIFICADO = 'VERIFICADO'
    RECHAZADO = 'RECHAZADO'
    NO_APLICA = 'NO_APLICA'


class EstadoTarea(str, Enum):
    PENDIENTE = 'PENDIENTE'
    EN_PROCESO = 'EN_PROCESO'
    COMPLETADA = 'COMPLETADA'


class EstadoExcepcion(str, Enum):
    SOLICITADA = 'SOLICITADA'
    VIGENTE = 'VIGENTE'
    RECHAZADA = 'RECHAZADA'
    REVOCADA = 'REVOCADA'


@dataclass(frozen=True)
class PeriodoCaptacion:
    id: str
    nombre: str
    descripcion: str = ''
    fecha_apertura: datetime | None = None
    fecha_cierre: datetime | None = None
    estado: EstadoPeriodo = EstadoPeriodo.BORRADOR
    permite_alternativas: bool = False
    permite_postulante_elegir: bool = False
    # Si el postulante elige, se le exige un cargo principal antes de enviar. Configurable por período.
    exigir_cargo_principal: bool = True
    max_alternativas: int = 0
    bloques_ventana1: dict = field(default_factory=dict)
    snapshot: dict = field(default_factory=dict)
    creado_por: str = ''
    abierto_por: str = ''
    cerrado_por: str = ''
    fecha_cierre_real: datetime | None = None
    puestos: int = 0

    @property
    def editable(self) -> bool:
        return self.estado is EstadoPeriodo.BORRADOR

    @property
    def abierto(self) -> bool:
        return self.estado is EstadoPeriodo.ABIERTO


@dataclass(frozen=True)
class PuestoConvocado:
    id: str
    periodo_id: str
    titulo: str
    codigo: str = ''
    cargo_id: int | None = None
    cargo_especifico_id: int | None = None
    tipo_nomina_id: int | None = None
    direccion_general_id: int | None = None
    direccion_linea_id: int | None = None
    coordinacion_id: int | None = None
    dependencia_id: int | None = None
    plazas: int = 1
    ubicacion: str = ''
    modalidad: str = ''
    activo: bool = True
    requisitos: int = 0


@dataclass(frozen=True)
class RequisitoCargo:
    id: str
    puesto_id: str
    categoria: CategoriaRequisito
    campo: str
    operador: str
    valor: str = ''
    descripcion: str = ''
    justificacion: str = ''
    orden: int = 0
    activo: bool = True


@dataclass(frozen=True)
class DocumentoRequerido:
    id: str
    periodo_id: str
    tipo: str
    nombre: str
    puesto_id: str | None = None
    obligatorio: bool = False
    etapa: EtapaDocumento = EtapaDocumento.POSTULACION
    formatos: str = ''
    tamano_max: int = 0
    activo: bool = True
    # Documento cuya exigencia es legal: una excepción sobre él requiere aprobación jurídica registrada.
    requiere_juridica: bool = False


@dataclass(frozen=True)
class PostulacionCargo:
    id: str
    expediente_id: str
    puesto_id: str
    prioridad: PrioridadPostulacion = PrioridadPostulacion.ALTERNATIVA
    estado: EstadoPostulacionCargo = EstadoPostulacionCargo.ACTIVA
    elegibilidad: Elegibilidad = Elegibilidad.PENDIENTE
    resultado_sugerido: str = 'NO_EVALUABLE'
    evaluacion: dict = field(default_factory=dict)
    evaluacion_calculada_en: datetime | None = None
    observaciones: str = ''
    motivo: str = ''
    puesto_snapshot: dict = field(default_factory=dict)
    evaluado_por: str = ''
    evaluado_en: datetime | None = None
    # Datos de lectura del cargo/periodo (los completa el repositorio).
    puesto_titulo: str = ''
    puesto_codigo: str = ''
    periodo_id: str = ''
    periodo_nombre: str = ''


@dataclass(frozen=True)
class CargosPostulante:
    """Lo que el portal del postulante muestra para elegir su cargo (A4)."""

    puede_elegir: bool
    motivo: str
    periodo: PeriodoCaptacion | None = None
    puestos: list[PuestoConvocado] = field(default_factory=list)
    postulaciones: list[PostulacionCargo] = field(default_factory=list)


@dataclass(frozen=True)
class VerificacionDocumento:
    id: str
    expediente_id: str
    documento_requerido_id: str
    estado: EstadoVerificacion = EstadoVerificacion.PENDIENTE
    observaciones: str = ''
    verificado_por: str = ''
    verificado_en: datetime | None = None
    # Lectura del documento requerido.
    documento_nombre: str = ''
    documento_tipo: str = ''
    documento_etapa: str = ''
    documento_obligatorio: bool = False
    documento_requiere_juridica: bool = False
    # Documento digital del expediente que respalda este requisito (módulo de documentos y firmas), si existe.
    documento_digital: dict = field(default_factory=dict)


@dataclass(frozen=True)
class TareaIncorporacion:
    id: str
    expediente_id: str
    titulo: str
    descripcion: str = ''
    responsable: str = ''
    estado: EstadoTarea = EstadoTarea.PENDIENTE
    evidencia: str = ''
    orden: int = 0
    fecha_limite: datetime | None = None
    completada_por: str = ''
    completada_en: datetime | None = None
    # Al contratar, la tarea queda visible también desde la ficha del trabajador (por cédula).
    empleado_cedula: str = ''


@dataclass(frozen=True)
class ExcepcionDocumental:
    """Excepción auditada para contratar con documentos obligatorios pendientes (A7, decisión aprobada).

    La solicita Captación; la autoriza Dirección General o Administración. Solo cubre los documentos seleccionados.
    Si alguno exige respaldo legal, la autorización registra la aprobación jurídica.
    """

    id: str
    expediente_id: str
    motivo: str
    autoridad: str
    referencia: str
    documentos: list[str] = field(default_factory=list)
    estado: EstadoExcepcion = EstadoExcepcion.SOLICITADA
    solicitada_por: str = ''
    solicitada_en: datetime | None = None
    autorizada_por: str = ''
    autorizada_en: datetime | None = None
    aprobacion_juridica: bool = False
    referencia_juridica: str = ''
    revocada_por: str = ''
    revocada_en: datetime | None = None
    motivo_revocacion: str = ''

    @property
    def vigente(self) -> bool:
        return self.estado is EstadoExcepcion.VIGENTE


def snapshot_de(
    periodo: PeriodoCaptacion,
    puestos: list[PuestoConvocado],
    requisitos: dict[str, list[RequisitoCargo]],
    documentos: list[DocumentoRequerido],
) -> dict:
    """Configuración congelada al abrir el período: no cambia para las postulaciones en curso."""
    return {
        'periodo': {
            'id': periodo.id, 'nombre': periodo.nombre, 'descripcion': periodo.descripcion,
            'fecha_apertura': periodo.fecha_apertura.isoformat() if periodo.fecha_apertura else None,
            'fecha_cierre': periodo.fecha_cierre.isoformat() if periodo.fecha_cierre else None,
            'permite_alternativas': periodo.permite_alternativas,
            'permite_postulante_elegir': periodo.permite_postulante_elegir,
            'exigir_cargo_principal': periodo.exigir_cargo_principal,
            'max_alternativas': periodo.max_alternativas,
            'bloques_ventana1': periodo.bloques_ventana1,
        },
        'puestos': [
            {
                'id': p.id, 'titulo': p.titulo, 'codigo': p.codigo, 'plazas': p.plazas,
                'cargo_id': p.cargo_id, 'cargo_especifico_id': p.cargo_especifico_id,
                'tipo_nomina_id': p.tipo_nomina_id, 'direccion_general_id': p.direccion_general_id,
                'direccion_linea_id': p.direccion_linea_id, 'coordinacion_id': p.coordinacion_id,
                'dependencia_id': p.dependencia_id, 'ubicacion': p.ubicacion, 'modalidad': p.modalidad,
                'activo': p.activo,
                'requisitos': [
                    {
                        'id': r.id, 'categoria': r.categoria.value, 'campo': r.campo, 'operador': r.operador,
                        'valor': r.valor, 'descripcion': r.descripcion, 'justificacion': r.justificacion,
                    }
                    for r in requisitos.get(p.id, [])
                ],
            }
            for p in puestos
        ],
        'documentos': [
            {
                'id': d.id, 'tipo': d.tipo, 'nombre': d.nombre, 'puesto_id': d.puesto_id,
                'obligatorio': d.obligatorio, 'etapa': d.etapa.value, 'formatos': d.formatos,
                'tamano_max': d.tamano_max, 'activo': d.activo, 'requiere_juridica': d.requiere_juridica,
            }
            for d in documentos
        ],
    }

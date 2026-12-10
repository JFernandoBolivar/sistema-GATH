"""Mappers ORM <-> entidades de los procesos de actualización iniciados por RRHH."""
from apps.autogestion.domain.entities.proceso_actualizacion import (
    AlcanceProceso,
    ProrrogaProcesoActualizacion,
    ProcesoActualizacion,
)
from apps.autogestion.domain.value_objects.estado_proceso_actualizacion import (
    EstadoProcesoActualizacion,
)


def proceso_a_entidad(m) -> ProcesoActualizacion:
    return ProcesoActualizacion(
        id=str(m.id), nombre=m.nombre, descripcion=m.descripcion or '',
        estado=EstadoProcesoActualizacion(m.estado),
        fecha_apertura=m.fecha_apertura, fecha_cierre=m.fecha_cierre,
        fecha_cierre_real=m.fecha_cierre_real,
        alcance=AlcanceProceso.desde_dict(m.alcance),
        secciones=tuple(m.secciones or ()), campos=tuple(m.campos or ()),
        obligatorio=m.obligatorio, dias_recordatorio=tuple(m.dias_recordatorio or ()),
        notificar_al_abrir=m.notificar_al_abrir, notificar_recordatorios=m.notificar_recordatorios,
        notificar_prorrogas=m.notificar_prorrogas, notificar_al_cerrar=m.notificar_al_cerrar,
        creado_por=m.creado_por, abierto_por=m.abierto_por, cerrado_por=m.cerrado_por,
        anulado_por=m.anulado_por, motivo_anulacion=m.motivo_anulacion, fecha_anulacion=m.fecha_anulacion,
        total_alcance=m.total_alcance, version=m.version,
    )


def campos_de_proceso(p: ProcesoActualizacion) -> dict:
    return {
        'nombre': p.nombre, 'descripcion': p.descripcion, 'estado': p.estado.value,
        'fecha_apertura': p.fecha_apertura, 'fecha_cierre': p.fecha_cierre,
        'fecha_cierre_real': p.fecha_cierre_real,
        'alcance': p.alcance.a_dict(), 'secciones': list(p.secciones), 'campos': list(p.campos),
        'obligatorio': p.obligatorio, 'dias_recordatorio': list(p.dias_recordatorio),
        'notificar_al_abrir': p.notificar_al_abrir,
        'notificar_recordatorios': p.notificar_recordatorios,
        'notificar_prorrogas': p.notificar_prorrogas,
        'notificar_al_cerrar': p.notificar_al_cerrar,
        'total_alcance': p.total_alcance,
        'creado_por': p.creado_por, 'abierto_por': p.abierto_por, 'cerrado_por': p.cerrado_por,
        'anulado_por': p.anulado_por, 'motivo_anulacion': p.motivo_anulacion,
        'fecha_anulacion': p.fecha_anulacion,
    }


def prorroga_a_entidad(m) -> ProrrogaProcesoActualizacion:
    return ProrrogaProcesoActualizacion(
        id=str(m.id), proceso_id=str(m.proceso_id), nueva_fecha_limite=m.nueva_fecha_limite,
        motivo=m.motivo, concedida_por=m.concedida_por, cedula=m.cedula or '',
        fecha=m.created_at, reemplazada_por=str(m.reemplazada_por_id) if m.reemplazada_por_id else None,
        reemplazada_en=m.reemplazada_en,
    )

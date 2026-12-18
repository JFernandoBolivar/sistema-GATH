"""
Casos de uso para consultar puestos de trabajo y vacantes.
"""
from apps.cargos.application.dtos.cargos_dtos import CargoAsignacionDTO, PaginaCargosDTO
from apps.cargos.domain.ports.repo_cargos import RepoCargos
from apps.cargos.domain.value_objects.paginacion import Paginacion


def _a_dto(entidad) -> CargoAsignacionDTO:
    return CargoAsignacionDTO(
        id=entidad.id,
        codigo=entidad.codigo,
        empleado_cedula=entidad.empleado_cedula,
        empleado_nombre=getattr(entidad, 'empleado_nombre', None),
        denominacion_id=entidad.denominacion_id,
        denominacion_nombre=entidad.denominacion_nombre,
        especifica_id=entidad.especifica_id,
        especifica_nombre=entidad.especifica_nombre,
        tipo_nomina_id=entidad.tipo_nomina_id,
        tipo_nomina_nombre=entidad.tipo_nomina_nombre,
        estatus_id=entidad.estatus_id,
        estatus_nombre=entidad.estatus_nombre,
        dependencia_id=entidad.dependencia_id,
        dependencia_nombre=entidad.dependencia_nombre,
        direccion_general_id=entidad.direccion_general_id,
        direccion_general_nombre=entidad.direccion_general_nombre,
        direccion_linea_id=entidad.direccion_linea_id,
        direccion_linea_nombre=entidad.direccion_linea_nombre,
        coordinacion_id=entidad.coordinacion_id,
        coordinacion_nombre=entidad.coordinacion_nombre,
        organismo_id=entidad.organismo_id,
        organismo_nombre=entidad.organismo_nombre,
        grado_id=entidad.grado_id,
        grado_nombre=entidad.grado_nombre,
        observaciones=entidad.observaciones,
        esta_vacante=entidad.esta_vacante,
        fecha_actualizacion=getattr(entidad, 'fecha_actualizacion', None),
    )


def listar_cargos(
    repo: RepoCargos,
    tipo_nomina_id: int | None = None,
    dependencia_id: int | None = None,
    solo_vacantes: bool = False,
    direccion_general_id: int | None = None,
    direccion_linea_id: int | None = None,
    coordinacion_id: int | None = None,
    codigo: str | None = None,
) -> list[CargoAsignacionDTO]:
    try:
        entidades = repo.listar_cargos(
            tipo_nomina_id=tipo_nomina_id,
            dependencia_id=dependencia_id,
            solo_vacantes=solo_vacantes,
            direccion_general_id=direccion_general_id,
            direccion_linea_id=direccion_linea_id,
            coordinacion_id=coordinacion_id,
            codigo=codigo,
        )
    except TypeError:
        entidades = repo.listar_cargos(
            tipo_nomina_id=tipo_nomina_id,
            dependencia_id=dependencia_id,
            solo_vacantes=solo_vacantes,
        )
    return [_a_dto(e) for e in entidades]


def listar_cargos_paginado(
    repo: RepoCargos,
    paginacion: Paginacion,
    tipo_nomina_id: int | None = None,
    dependencia_id: int | None = None,
    solo_vacantes: bool = False,
    direccion_general_id: int | None = None,
    direccion_linea_id: int | None = None,
    coordinacion_id: int | None = None,
    codigo: str | None = None,
    busqueda: str | None = None,
) -> PaginaCargosDTO:
    entidades, total = repo.listar_cargos_paginado(
        paginacion,
        tipo_nomina_id=tipo_nomina_id,
        dependencia_id=dependencia_id,
        solo_vacantes=solo_vacantes,
        direccion_general_id=direccion_general_id,
        direccion_linea_id=direccion_linea_id,
        coordinacion_id=coordinacion_id,
        codigo=codigo,
        busqueda=busqueda,
    )
    return PaginaCargosDTO(
        resultados=[_a_dto(e) for e in entidades],
        total=total,
        pagina=paginacion.pagina,
        tamano=paginacion.tamano,
        total_paginas=paginacion.total_paginas(total),
    )

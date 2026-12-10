"""
Lectura del alcance de un proceso: cédulas ACTIVAS que cumplen los criterios y catálogo de
unidades para el selector. Todo por consulta, sin N+1.
"""
from django.db.models import Q

from apps.autogestion.domain.entities.proceso_actualizacion import AlcanceProceso
from apps.organizacion.infrastructure.models.organizacion_models import (
    CoordinacionModel,
    DependenciaModel,
    DireccionGeneralModel,
    DireccionLineaModel,
)
from apps.personal.infrastructure.models.personal_models import EmployeeModel
from apps.reportes.infrastructure.repositories.consultas_reporte import filtro_por_condicion
from core.domain.catalogos import CONDICION_ACTIVO, CONDICION_PASIVO


def _criterio_condicion(condiciones) -> Q:
    criterio = Q()
    if CONDICION_ACTIVO in condiciones:
        criterio |= filtro_por_condicion(CONDICION_ACTIVO, 'cedulaidentidad')
    if CONDICION_PASIVO in condiciones:
        criterio |= filtro_por_condicion(CONDICION_PASIVO, 'cedulaidentidad')
    return criterio


class LectorAlcanceTrabajadoresORM:
    def cedulas_en_alcance(self, alcance: AlcanceProceso) -> list[str]:
        criterio_condicion = _criterio_condicion(alcance.condiciones)
        qs = EmployeeModel.objects.filter(criterio_condicion) if criterio_condicion else EmployeeModel.objects.none()
        if not alcance.todos:
            criterio = Q()
            if alcance.direcciones:
                criterio |= Q(assignments__DireccionGeneral_id__in=alcance.direcciones)
            if alcance.dependencias:
                criterio |= Q(assignments__Dependencia_id__in=alcance.dependencias)
            if alcance.direcciones_linea:
                criterio |= Q(assignments__DireccionLinea_id__in=alcance.direcciones_linea)
            if alcance.coordinaciones:
                criterio |= Q(assignments__Coordinacion_id__in=alcance.coordinaciones)
            if alcance.cedulas:
                criterio |= Q(cedulaidentidad__in=alcance.cedulas)
            if criterio:
                qs = qs.filter(criterio)
        if alcance.solo_incompletos:
            qs = qs.filter(
                Q(correo__isnull=True) | Q(correo='')
                | Q(telefono_movil__isnull=True) | Q(telefono_movil='')
                | Q(foto_objeto__isnull=True) | Q(foto_objeto=''),
            )
        return sorted({str(c) for c in qs.values_list('cedulaidentidad', flat=True).distinct()})

    def buscar_trabajadores(
        self, *, texto: str = '', condiciones=(), cedulas=(), limite: int = 20,
    ) -> list[dict]:
        criterio = _criterio_condicion(condiciones)
        if not criterio:
            return []
        qs = EmployeeModel.objects.filter(criterio)
        if cedulas:
            qs = qs.filter(cedulaidentidad__in=cedulas)
        texto = (texto or '').strip()
        if texto:
            qs = qs.filter(
                Q(cedulaidentidad__icontains=texto)
                | Q(nombres__icontains=texto)
                | Q(apellidos__icontains=texto),
            )
        filas = qs.order_by('apellidos', 'nombres', 'cedulaidentidad').values(
            'cedulaidentidad', 'nombres', 'apellidos',
        )[:limite]
        return [
            {
                'cedula': str(fila['cedulaidentidad']),
                'nombres': fila['nombres'] or '',
                'apellidos': fila['apellidos'] or '',
            }
            for fila in filas
        ]

    def catalogo_unidades(self) -> dict:
        return {
            'dependencias': [
                {'id': d.pk, 'nombre': d.dependencia}
                for d in DependenciaModel.objects.order_by('Codigo')
            ],
            'direcciones': [
                {'id': d.pk, 'nombre': d.direccion_general, 'dependenciaId': d.dependenciaId_id}
                for d in DireccionGeneralModel.objects.order_by('Codigo')
            ],
            'direccionesLinea': [
                {'id': d.pk, 'nombre': d.direccion_linea, 'direccionGeneralId': d.direccionGeneral_id}
                for d in DireccionLineaModel.objects.order_by('Codigo')
            ],
            'coordinaciones': [
                {'id': c.pk, 'nombre': c.coordinacion, 'direccionLineaId': c.direccionLinea_id}
                for c in CoordinacionModel.objects.order_by('Codigo')
            ],
        }

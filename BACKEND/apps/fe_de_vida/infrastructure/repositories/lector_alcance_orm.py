"""Alcance de los procesos por tipo de pensión: AsigTrabajo PASIVO -> tipoNominaId (catálogo TipoNomina), todo por consulta."""
from django.db.models import Q

from apps.cargos.infrastructure.models.cargo_models import AsigTrabajoModel
from apps.catalogos.infrastructure.models.catalogo_models import TipoNominaModel
from apps.fe_de_vida.domain.entities.pasivo import TipoPension
from apps.fe_de_vida.domain.value_objects.estados import CONDICION_PASIVO
from core.domain.catalogos import ESTATUS_EGRESADO


def _pasivas():
    """Pasivos vigentes: la asignación PASIVO no debe estar en EGRESADO."""
    return AsigTrabajoModel.objects.filter(
        Tipo_personal__tipo_personal__iexact=CONDICION_PASIVO,
    ).exclude(estatusid__estatus__iexact=ESTATUS_EGRESADO)


class LectorAlcanceORM:
    def tipo_nomina_de(self, cedula: str) -> int | None:
        return (
            _pasivas().filter(employee_id=cedula).order_by('-fecha_actualizacion')
            .values_list('tiponominaid_id', flat=True).first()
        )

    def cedulas_en_alcance(self, tipos_nomina: tuple[int, ...]) -> list[str]:
        qs = _pasivas()
        if tipos_nomina:
            qs = qs.filter(tiponominaid_id__in=tipos_nomina)
        return sorted({str(c) for c in qs.values_list('employee_id', flat=True)})

    def buscar_pasivos(
        self, texto: str = '', tipos_nomina: tuple[int, ...] = (), limite: int = 20,
    ) -> list[dict]:
        qs = _pasivas()
        if tipos_nomina:
            qs = qs.filter(tiponominaid_id__in=tipos_nomina)
        texto = (texto or '').strip()
        if texto:
            qs = qs.filter(
                Q(employee__cedulaidentidad__icontains=texto)
                | Q(employee__nombres__icontains=texto)
                | Q(employee__apellidos__icontains=texto),
            )
        filas = qs.order_by('employee__apellidos', 'employee__nombres').values(
            'employee_id', 'employee__nombres', 'employee__apellidos',
        ).distinct()[:limite]
        return [
            {
                'cedula': str(fila['employee_id']),
                'nombres': fila['employee__nombres'] or '',
                'apellidos': fila['employee__apellidos'] or '',
            }
            for fila in filas
        ]

    def tipos_pension(self) -> list[TipoPension]:
        # Las nóminas de pasivos son las que el catálogo marca con `es_activo = False`.
        return [TipoPension(t.pk, t.nomina) for t in TipoNominaModel.objects.filter(es_activo=False).order_by('nomina')]

    def nombres_tipos(self, ids: list[int]) -> dict[int, str]:
        return {t.pk: t.nomina for t in TipoNominaModel.objects.filter(pk__in=ids)}

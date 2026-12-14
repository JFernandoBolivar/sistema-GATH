"""Consultas ORM de jubilaciones: activos, periodos APN y alertas persistidas."""
from dataclasses import dataclass
from datetime import date

from django.db.models import Q
from django.utils import timezone

from apps.cargos.infrastructure.models.cargo_models import AsigTrabajoModel
from apps.personal.domain.services.jubilacion import PeriodoServicio
from apps.personal.infrastructure.models.expediente_models import (
    AntecedenteServicioModel,
    ContratoModel,
)
from apps.personal.infrastructure.models.jubilacion_models import AlertaJubilacionModel
from apps.personal.infrastructure.models.personal_models import EmployeeModel
from core.domain.catalogos import TIPO_PERSONAL_ACTIVO
from core.domain.exceptions import NotFoundError


@dataclass(frozen=True)
class CandidatoJubilacion:
    id: object
    cedula: str
    nombres: str
    apellidos: str
    sexo: str
    fecha_nacimiento: date | None
    dependencia_id: int | None
    dependencia_nombre: str
    periodos: tuple[PeriodoServicio, ...]

    @property
    def nombre_completo(self) -> str:
        return f'{self.nombres} {self.apellidos}'.strip()


def _query_activos():
    return AsigTrabajoModel.objects.filter(employee__isnull=False).filter(
        Q(Tipo_personal__tipo_personal__iexact=TIPO_PERSONAL_ACTIVO)
        | Q(Tipo_personal__isnull=True)
    )


class RepoJubilacionORM:
    """Lecturas masivas para evaluar a todos los activos sin N+1."""

    def _periodos_por_empleado(self, empleado_ids: list) -> dict:
        periodos: dict = {empleado_id: [] for empleado_id in empleado_ids}
        abiertos: dict = {}
        for ant in AntecedenteServicioModel.objects.filter(
            empleado_id__in=empleado_ids
        ).order_by('fecha_ingreso'):
            if ant.fecha_ingreso is None:
                continue
            if ant.fecha_egreso is not None:
                periodos.setdefault(ant.empleado_id, []).append(
                    PeriodoServicio(ant.fecha_ingreso, ant.fecha_egreso)
                )
            else:
                actual = abiertos.get(ant.empleado_id)
                if actual is None or ant.fecha_ingreso < actual:
                    abiertos[ant.empleado_id] = ant.fecha_ingreso

        # Respaldo: si no hay antecedente abierto, el tramo en curso empieza en el
        # contrato más reciente (misma regla que la anotación oficial del APN).
        faltan = [empleado_id for empleado_id in empleado_ids if empleado_id not in abiertos]
        if faltan:
            for contrato in (
                ContratoModel.objects.filter(
                    antecedente__empleado_id__in=faltan,
                    antecedente__fecha_ingreso__isnull=False,
                )
                .select_related('antecedente')
                .order_by('antecedente__empleado_id', '-pk')
            ):
                empleado_id = contrato.antecedente.empleado_id
                if empleado_id not in abiertos:
                    abiertos[empleado_id] = contrato.antecedente.fecha_ingreso

        for empleado_id, inicio in abiertos.items():
            if inicio is not None:
                periodos.setdefault(empleado_id, []).append(PeriodoServicio(inicio, None))
        return periodos

    def _dependencias(self, cedulas: list[str]) -> dict:
        resultado: dict = {}
        for asig in (
            _query_activos()
            .filter(employee_id__in=cedulas)
            .select_related('Dependencia')
            .order_by('pk')
        ):
            if asig.employee_id in resultado:
                continue
            resultado[asig.employee_id] = (
                asig.Dependencia_id,
                asig.Dependencia.dependencia if asig.Dependencia_id else '',
            )
        return resultado

    def listar_candidatos(self) -> list[CandidatoJubilacion]:
        cedulas = list(
            _query_activos().values_list('employee_id', flat=True).distinct()
        )
        if not cedulas:
            return []
        empleados = list(
            EmployeeModel.objects.filter(cedulaidentidad__in=cedulas)
            .select_related('sexoid')
            .only(
                'id', 'cedulaidentidad', 'nombres', 'apellidos', 'fecha_nacimiento', 'sexoid',
            )
        )
        periodos = self._periodos_por_empleado([e.id for e in empleados])
        dependencias = self._dependencias(cedulas)
        candidatos = []
        for empleado in empleados:
            dependencia_id, dependencia_nombre = dependencias.get(
                empleado.cedulaidentidad, (None, '')
            )
            candidatos.append(
                CandidatoJubilacion(
                    id=empleado.id,
                    cedula=empleado.cedulaidentidad,
                    nombres=empleado.nombres or '',
                    apellidos=empleado.apellidos or '',
                    sexo=empleado.sexoid.sexo if empleado.sexoid_id else '',
                    fecha_nacimiento=empleado.fecha_nacimiento,
                    dependencia_id=dependencia_id,
                    dependencia_nombre=dependencia_nombre,
                    periodos=tuple(periodos.get(empleado.id, [])),
                )
            )
        return sorted(candidatos, key=lambda c: (c.apellidos, c.nombres, c.cedula))

    def candidato_por_cedula(self, cedula: str) -> CandidatoJubilacion:
        for candidato in self.listar_candidatos():
            if candidato.cedula == cedula:
                return candidato
        raise NotFoundError(f'No hay un trabajador activo con la cédula «{cedula}».')

    # ─── Alertas persistidas ───
    def alertas_por_clave(self, claves: list[str]) -> dict:
        if not claves:
            return {}
        return {
            alerta.clave_unica: alerta
            for alerta in AlertaJubilacionModel.objects.filter(clave_unica__in=claves)
        }

    def obtener_alerta(self, clave: str):
        return AlertaJubilacionModel.objects.filter(clave_unica=clave).first()

    def registrar_alerta(
        self, *, empleado_id, hito: str, fecha_elegibilidad, motivo: str, detalle: dict,
    ):
        clave = AlertaJubilacionModel.construir_clave(empleado_id, hito, fecha_elegibilidad)
        alerta, creada = AlertaJubilacionModel.objects.get_or_create(
            clave_unica=clave,
            defaults={
                'empleado_id': empleado_id,
                'hito': hito,
                'fecha_elegibilidad': fecha_elegibilidad,
                'motivo': motivo,
                'detalle': detalle,
            },
        )
        return alerta, creada

    def marcar_alerta(self, alerta, *, estado: str, actor_cedula: str, motivo: str = ''):
        alerta.estado = estado
        if motivo:
            alerta.motivo = motivo
        alerta.atendida_por_cedula = actor_cedula
        alerta.atendida_en = timezone.now()
        alerta.save(
            update_fields=['estado', 'motivo', 'atendida_por_cedula', 'atendida_en', 'updated_at']
        )
        return alerta

    def reabrir_alerta(self, alerta):
        alerta.estado = AlertaJubilacionModel.ESTADO_PENDIENTE
        alerta.atendida_por_cedula = ''
        alerta.atendida_en = None
        alerta.notificada_en = None
        alerta.save(
            update_fields=[
                'estado', 'atendida_por_cedula', 'atendida_en', 'notificada_en', 'updated_at',
            ]
        )
        return alerta

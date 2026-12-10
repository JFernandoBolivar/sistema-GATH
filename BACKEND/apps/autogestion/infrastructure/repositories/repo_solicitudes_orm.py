"""
Repositorio ORM de solicitudes de actualización, prórrogas y reserva de secciones (D-09).
"""
from datetime import datetime

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from apps.autogestion.domain.entities.solicitud_actualizacion import ProrrogaVentana, SolicitudActualizacion
from apps.autogestion.domain.value_objects.estado_solicitud import ESTADOS_EDITABLES, EstadoSolicitud
from apps.autogestion.infrastructure.mappers.mapper_solicitudes import (
    campos_de_solicitud,
    prorroga_a_entidad,
    solicitud_a_entidad,
)
from apps.autogestion.infrastructure.models.actualizacion_models import (
    ProrrogaVentanaModel,
    SeccionAbiertaModel,
    SolicitudActualizacionModel,
)
from core.domain.exceptions import ConflictError


class RepoSolicitudesORM:
    def crear(
        self, solicitud: SolicitudActualizacion, reservar: bool = True,
    ) -> SolicitudActualizacion:
        try:
            with transaction.atomic():  # savepoint: un choque no envenena la transacción de la petición
                modelo = SolicitudActualizacionModel.objects.create(cedula=solicitud.cedula, **campos_de_solicitud(solicitud))
                if reservar:
                    SeccionAbiertaModel.objects.bulk_create([
                        SeccionAbiertaModel(solicitud=modelo, cedula=solicitud.cedula, seccion=s)
                        for s in solicitud.secciones_solicitadas
                    ])
        except IntegrityError:
            raise ConflictError(
                "Ya existe una solicitud abierta para alguna de esas secciones. Espere su resolución."
            ) from None
        return solicitud_a_entidad(modelo)

    def obtener(self, solicitud_id: str, bloquear: bool = False) -> SolicitudActualizacion | None:
        qs = SolicitudActualizacionModel.objects
        if bloquear:
            qs = qs.select_for_update()
        try:
            fila = qs.filter(pk=solicitud_id).first()
        except (ValueError, TypeError):
            return None  # uuid mal formado
        return solicitud_a_entidad(fila) if fila else None

    def guardar(self, solicitud: SolicitudActualizacion, version_esperada: int) -> SolicitudActualizacion:
        actualizadas = SolicitudActualizacionModel.objects.filter(
            pk=solicitud.id, version=version_esperada,
        ).update(version=version_esperada + 1, **campos_de_solicitud(solicitud))
        if not actualizadas:
            raise ConflictError("La solicitud fue modificada por otra persona. Recargue e intente de nuevo.")
        return solicitud_a_entidad(SolicitudActualizacionModel.objects.get(pk=solicitud.id))

    def liberar_secciones(self, solicitud_id: str, secciones: tuple[str, ...] | None = None) -> None:
        qs = SeccionAbiertaModel.objects.filter(solicitud_id=solicitud_id)
        if secciones is not None:
            qs = qs.filter(seccion__in=secciones)
        qs.delete()

    def listar(self, estado, cedula, limite, desplazamiento, desde=None, hasta=None, proceso_id=None):
        qs = SolicitudActualizacionModel.objects.all()
        if estado:
            qs = qs.filter(estado=estado)
        if cedula:
            qs = qs.filter(cedula=cedula)
        if desde:
            qs = qs.filter(created_at__date__gte=desde)
        if hasta:
            qs = qs.filter(created_at__date__lte=hasta)
        if proceso_id:
            qs = qs.filter(proceso_id=proceso_id)
        total = qs.count()
        return [solicitud_a_entidad(m) for m in qs[desplazamiento:desplazamiento + limite]], total

    def contar_por_estado(self, proceso_id=None) -> dict[str, int]:
        from django.db.models import Count
        qs = SolicitudActualizacionModel.objects.all()
        if proceso_id:
            qs = qs.filter(proceso_id=proceso_id)
        filas = qs.values('estado').annotate(total=Count('id'))
        return {fila['estado']: fila['total'] for fila in filas}

    # ── Procesos de RRHH ──
    def crear_muchas(self, solicitudes: list[SolicitudActualizacion]) -> int:
        if not solicitudes:
            return 0
        modelos = [
            SolicitudActualizacionModel(cedula=s.cedula, **campos_de_solicitud(s))
            for s in solicitudes
        ]
        with transaction.atomic():
            creadas = SolicitudActualizacionModel.objects.bulk_create(modelos, batch_size=500)
        return len(creadas)

    def mapa_abiertas(self, cedulas: list[str]) -> dict[str, list[SolicitudActualizacion]]:
        abiertos = ('SOLICITADA', 'HABILITADA', 'DEVUELTA', 'ENVIADA')
        qs = SolicitudActualizacionModel.objects.filter(
            cedula__in=cedulas, estado__in=abiertos,
        ).order_by('created_at')
        mapa: dict[str, list[SolicitudActualizacion]] = {}
        for m in qs:
            mapa.setdefault(m.cedula, []).append(solicitud_a_entidad(m))
        return mapa

    def guardar_bloque(self, solicitudes: list[SolicitudActualizacion]) -> None:
        with transaction.atomic():
            for s in solicitudes:
                SolicitudActualizacionModel.objects.filter(pk=s.id).update(
                    version=F('version') + 1, **campos_de_solicitud(s),
                )

    def extender_ventana_de_proceso(self, proceso_id: str, nueva_fin: datetime, cedula: str | None = None) -> int:
        """Lleva `ventana_fin` a las solicitudes del proceso (o de una cédula) que aún no se enviaron."""
        qs = SolicitudActualizacionModel.objects.filter(
            proceso_id=proceso_id, estado__in=[e.value for e in ESTADOS_EDITABLES],
        )
        if cedula:
            qs = qs.filter(cedula=cedula)
        return qs.update(ventana_fin=nueva_fin, version=F('version') + 1, updated_at=timezone.now())

    def revivir_vencidas_de_proceso(
        self, proceso_id: str, nueva_fin: datetime, ahora: datetime, cedula: str | None = None,
    ) -> int:
        """Reabre las EXPIRADA del proceso (o de una cédula) alcanzadas por una prórroga."""
        qs = SolicitudActualizacionModel.objects.filter(
            proceso_id=proceso_id, estado=EstadoSolicitud.EXPIRADA.value,
        )
        if cedula:
            qs = qs.filter(cedula=cedula)
        return qs.update(
            estado=EstadoSolicitud.HABILITADA.value, ventana_fin=nueva_fin,
            version=F('version') + 1, updated_at=ahora,
        )

    def listar_de_proceso(self, proceso_id: str, estados: tuple[str, ...] | None = None):
        qs = SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id)
        if estados:
            qs = qs.filter(estado__in=estados)
        return [solicitud_a_entidad(m) for m in qs]

    def cobertura_de_proceso(self, proceso_id: str) -> dict:
        from django.db.models import Count

        from apps.cargos.infrastructure.models.cargo_models import AsigTrabajoModel

        qs = SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id)
        por_estado = {f['estado']: f['total'] for f in qs.values('estado').annotate(total=Count('id'))}
        cedulas = list(qs.values_list('cedula', flat=True))
        por_dependencia = [
            {'dependencia': f['Dependencia__dependencia'] or 'Sin dependencia', 'total': f['total']}
            for f in AsigTrabajoModel.objects.filter(employee_id__in=cedulas)
            .values('Dependencia__dependencia')
            .annotate(total=Count('employee_id', distinct=True))
            .order_by('-total')
        ]
        return {'por_estado': por_estado, 'por_dependencia': por_dependencia}

    def buscar_participantes(self, proceso_id: str, texto: str, limite: int) -> list[dict]:
        from django.db.models import Q

        from apps.personal.infrastructure.models.personal_models import EmployeeModel

        qs = SolicitudActualizacionModel.objects.filter(
            proceso_id=proceso_id,
            estado__in=(
                EstadoSolicitud.SOLICITADA.value, EstadoSolicitud.HABILITADA.value,
                EstadoSolicitud.DEVUELTA.value, EstadoSolicitud.EXPIRADA.value,
            ),
        )
        texto = (texto or '').strip()
        if texto:
            cedulas = EmployeeModel.objects.filter(
                Q(cedulaidentidad__icontains=texto)
                | Q(nombres__icontains=texto)
                | Q(apellidos__icontains=texto),
            ).values_list('cedulaidentidad', flat=True)
            qs = qs.filter(cedula__in=cedulas)
        filas = list(qs.values('cedula', 'estado', 'ventana_fin').order_by('cedula')[:limite])
        cedulas = [f['cedula'] for f in filas]
        empleados = {
            e.cedulaidentidad: e
            for e in EmployeeModel.objects.filter(cedulaidentidad__in=cedulas)
        }
        for fila in filas:
            empleado = empleados.get(fila['cedula'])
            fila['nombres'] = getattr(empleado, 'nombres', '') or ''
            fila['apellidos'] = getattr(empleado, 'apellidos', '') or ''
        return filas

    def cedulas_participantes(self, proceso_id: str) -> set[str]:
        return set(SolicitudActualizacionModel.objects.filter(
            proceso_id=proceso_id,
            estado__in=(
                EstadoSolicitud.SOLICITADA.value, EstadoSolicitud.HABILITADA.value,
                EstadoSolicitud.DEVUELTA.value, EstadoSolicitud.EXPIRADA.value,
            ),
        ).values_list('cedula', flat=True))

    def detalle_de_proceso(self, proceso_id: str) -> list[dict]:
        """Filas para la exportación: estado, vencimiento y datos de contacto del trabajador."""
        from apps.cargos.infrastructure.models.cargo_models import AsigTrabajoModel
        from apps.personal.infrastructure.models.personal_models import EmployeeModel

        solicitudes = list(
            SolicitudActualizacionModel.objects.filter(proceso_id=proceso_id)
            .values('cedula', 'estado', 'ventana_fin')
        )
        cedulas = [s['cedula'] for s in solicitudes]
        empleados = {
            e.cedulaidentidad: e
            for e in EmployeeModel.objects.filter(cedulaidentidad__in=cedulas)
        }
        dependencias: dict[str, str] = {}
        for asignacion in (
            AsigTrabajoModel.objects.filter(employee_id__in=cedulas)
            .select_related('Dependencia')
            .order_by('employee_id', '-fecha_actualizacion')
        ):
            dependencias.setdefault(asignacion.employee_id, asignacion.Dependencia.dependencia if asignacion.Dependencia else '')

        filas = []
        for s in solicitudes:
            empleado = empleados.get(s['cedula'])
            filas.append({
                'cedula': s['cedula'],
                'estado': s['estado'],
                'ventana_fin': s['ventana_fin'],
                'nombres': getattr(empleado, 'nombres', '') or '',
                'apellidos': getattr(empleado, 'apellidos', '') or '',
                'correo': getattr(empleado, 'correo', '') or '',
                'telefono': getattr(empleado, 'telefono_movil', '') or '',
                'dependencia': dependencias.get(s['cedula'], ''),
            })
        return sorted(filas, key=lambda f: (f['apellidos'].lower(), f['nombres'].lower()))

    def listar_habilitadas_vencidas(self, ahora: datetime) -> list[SolicitudActualizacion]:
        qs = SolicitudActualizacionModel.objects.filter(
            estado__in=[e.value for e in ESTADOS_EDITABLES], ventana_fin__lt=ahora,
        )
        return [solicitud_a_entidad(m) for m in qs]

    def listar_habilitadas_por_vencer(self, ahora: datetime, hasta: datetime) -> list[SolicitudActualizacion]:
        qs = SolicitudActualizacionModel.objects.filter(
            estado__in=[e.value for e in ESTADOS_EDITABLES], ventana_fin__gte=ahora, ventana_fin__lte=hasta,
        )
        return [solicitud_a_entidad(m) for m in qs]

    def agregar_prorroga(self, prorroga: ProrrogaVentana) -> ProrrogaVentana:
        m = ProrrogaVentanaModel.objects.create(
            solicitud_id=prorroga.solicitud_id, fecha_fin_anterior=prorroga.fecha_fin_anterior,
            fecha_fin_nueva=prorroga.fecha_fin_nueva, motivo=prorroga.motivo, prorrogada_por=prorroga.prorrogada_por,
        )
        return prorroga_a_entidad(m)

    def listar_prorrogas(self, solicitud_id: str) -> list[ProrrogaVentana]:
        return [prorroga_a_entidad(m) for m in ProrrogaVentanaModel.objects.filter(solicitud_id=solicitud_id)]


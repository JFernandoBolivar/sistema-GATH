"""Repositorio ORM de procesos de actualización y sus prórrogas."""
from datetime import datetime

from django.db import transaction

from apps.autogestion.domain.entities.proceso_actualizacion import (
    ProrrogaProcesoActualizacion,
    ProcesoActualizacion,
)
from apps.autogestion.infrastructure.mappers.mapper_procesos import (
    campos_de_proceso,
    prorroga_a_entidad,
    proceso_a_entidad,
)
from apps.autogestion.infrastructure.models.proceso_actualizacion_models import (
    ProrrogaProcesoActualizacionModel,
    ProcesoActualizacionModel,
)
from core.domain.exceptions import ConflictError


class RepoProcesosActualizacionORM:
    def crear(self, proceso: ProcesoActualizacion) -> ProcesoActualizacion:
        modelo = ProcesoActualizacionModel.objects.create(**campos_de_proceso(proceso))
        return proceso_a_entidad(modelo)

    def obtener(self, proceso_id: str, bloquear: bool = False) -> ProcesoActualizacion | None:
        qs = ProcesoActualizacionModel.objects
        if bloquear:
            qs = qs.select_for_update()
        try:
            fila = qs.filter(pk=proceso_id).first()
        except (ValueError, TypeError):
            return None
        return proceso_a_entidad(fila) if fila else None

    def guardar(self, proceso: ProcesoActualizacion, version_esperada: int) -> ProcesoActualizacion:
        actualizadas = ProcesoActualizacionModel.objects.filter(
            pk=proceso.id, version=version_esperada,
        ).update(version=version_esperada + 1, **campos_de_proceso(proceso))
        if not actualizadas:
            raise ConflictError("El proceso fue modificado por otra persona. Recargue e intente de nuevo.")
        return proceso_a_entidad(ProcesoActualizacionModel.objects.get(pk=proceso.id))

    def listar(
        self, estado: str | None, limite: int, desplazamiento: int, texto: str | None = None,
    ) -> tuple[list[ProcesoActualizacion], int]:
        qs = ProcesoActualizacionModel.objects.all()
        if estado:
            qs = qs.filter(estado=estado)
        if texto:
            qs = qs.filter(nombre__icontains=texto.strip())
        total = qs.count()
        filas = qs[desplazamiento:desplazamiento + limite]
        return [proceso_a_entidad(m) for m in filas], total

    def listar_abiertos(self) -> list[ProcesoActualizacion]:
        return [proceso_a_entidad(m) for m in ProcesoActualizacionModel.objects.filter(estado='ABIERTO')]

    def listar_abiertos_vencidos(self, ahora: datetime) -> list[ProcesoActualizacion]:
        return [
            proceso_a_entidad(m) for m in
            ProcesoActualizacionModel.objects.filter(estado='ABIERTO', fecha_cierre__lt=ahora)
        ]

    def listar_borradores_programados(self, ahora: datetime) -> list[ProcesoActualizacion]:
        return [
            proceso_a_entidad(m) for m in
            ProcesoActualizacionModel.objects.filter(estado='BORRADOR', fecha_apertura__lte=ahora)
        ]

    def agregar_prorroga(self, prorroga: ProrrogaProcesoActualizacion) -> ProrrogaProcesoActualizacion:
        modelo = ProrrogaProcesoActualizacionModel.objects.create(
            proceso_id=prorroga.proceso_id, cedula=prorroga.cedula,
            nueva_fecha_limite=prorroga.nueva_fecha_limite, motivo=prorroga.motivo,
            concedida_por=prorroga.concedida_por,
        )
        return prorroga_a_entidad(modelo)

    def obtener_prorroga(self, prorroga_id: str) -> ProrrogaProcesoActualizacion | None:
        try:
            fila = ProrrogaProcesoActualizacionModel.objects.filter(pk=prorroga_id).first()
        except (ValueError, TypeError):
            return None
        return prorroga_a_entidad(fila) if fila else None

    def marcar_prorroga_reemplazada(self, prorroga_id: str, reemplazada_por: str, ahora: datetime) -> None:
        with transaction.atomic():
            ProrrogaProcesoActualizacionModel.objects.filter(pk=prorroga_id).update(
                reemplazada_por_id=reemplazada_por, reemplazada_en=ahora,
            )

    def listar_prorrogas(self, proceso_id: str) -> list[ProrrogaProcesoActualizacion]:
        return [
            prorroga_a_entidad(m) for m in
            ProrrogaProcesoActualizacionModel.objects.filter(proceso_id=proceso_id)
        ]

    def eliminar(self, proceso_id: str) -> None:
        ProcesoActualizacionModel.objects.filter(pk=proceso_id).delete()

"""Repositorio ORM de períodos de captación, cargos, requisitos y documentos."""
from dataclasses import replace
from datetime import datetime

from django.db import transaction
from django.db.models import Count, Q

from apps.postulacion.domain.entities.periodo import (
    DocumentoRequerido,
    ExcepcionDocumental,
    PeriodoCaptacion,
    PostulacionCargo,
    PuestoConvocado,
    RequisitoCargo,
    TareaIncorporacion,
    VerificacionDocumento,
)
from apps.postulacion.infrastructure.mappers.mapper_periodos import (
    documento_a_entidad,
    excepcion_a_entidad,
    periodo_a_entidad,
    postulacion_cargo_a_entidad,
    puesto_a_entidad,
    requisito_a_entidad,
    tarea_a_entidad,
    verificacion_a_entidad,
)
from apps.postulacion.infrastructure.models.cierre_models import (
    ExcepcionDocumentalModel,
    TareaIncorporacionModel,
    VerificacionDocumentoModel,
)
from apps.postulacion.infrastructure.models.periodo_models import (
    DocumentoRequeridoModel,
    PeriodoCaptacionModel,
    PostulacionCargoModel,
    PuestoConvocadoModel,
    RequisitoCargoModel,
)
from core.domain.exceptions import NotFoundError


def _campos_periodo(p: PeriodoCaptacion) -> dict:
    return {
        'nombre': p.nombre, 'descripcion': p.descripcion, 'fecha_apertura': p.fecha_apertura,
        'fecha_cierre': p.fecha_cierre, 'estado': p.estado.value, 'permite_alternativas': p.permite_alternativas,
        'permite_postulante_elegir': p.permite_postulante_elegir,
        'exigir_cargo_principal': p.exigir_cargo_principal,
        'max_alternativas': p.max_alternativas, 'bloques_ventana1': p.bloques_ventana1, 'snapshot': p.snapshot,
        'creado_por': p.creado_por,
        'abierto_por': p.abierto_por, 'cerrado_por': p.cerrado_por, 'fecha_cierre_real': p.fecha_cierre_real,
    }


def _campos_puesto(p: PuestoConvocado) -> dict:
    return {
        'periodo_id': p.periodo_id, 'titulo': p.titulo, 'codigo': p.codigo, 'cargo_id': p.cargo_id,
        'cargo_especifico_id': p.cargo_especifico_id, 'tipo_nomina_id': p.tipo_nomina_id,
        'direccion_general_id': p.direccion_general_id, 'direccion_linea_id': p.direccion_linea_id,
        'coordinacion_id': p.coordinacion_id, 'dependencia_id': p.dependencia_id, 'plazas': p.plazas,
        'ubicacion': p.ubicacion, 'modalidad': p.modalidad, 'activo': p.activo,
    }


def _campos_requisito(r: RequisitoCargo) -> dict:
    return {
        'puesto_id': r.puesto_id, 'categoria': r.categoria.value, 'campo': r.campo, 'operador': r.operador,
        'valor': r.valor, 'descripcion': r.descripcion, 'justificacion': r.justificacion, 'orden': r.orden,
        'activo': r.activo,
    }


def _campos_documento(d: DocumentoRequerido) -> dict:
    return {
        'periodo_id': d.periodo_id, 'puesto_id': d.puesto_id, 'tipo': d.tipo, 'nombre': d.nombre,
        'obligatorio': d.obligatorio, 'etapa': d.etapa.value, 'formatos': d.formatos, 'tamano_max': d.tamano_max,
        'activo': d.activo, 'requiere_juridica': d.requiere_juridica,
    }


def _campos_postulacion(p: PostulacionCargo) -> dict:
    return {
        'expediente_id': p.expediente_id, 'puesto_id': p.puesto_id, 'prioridad': p.prioridad.value,
        'estado': p.estado.value, 'elegibilidad': p.elegibilidad.value, 'observaciones': p.observaciones,
        'resultado_sugerido': p.resultado_sugerido, 'evaluacion': p.evaluacion,
        'evaluacion_calculada_en': p.evaluacion_calculada_en,
        'motivo': p.motivo, 'puesto_snapshot': p.puesto_snapshot, 'evaluado_por': p.evaluado_por,
        'evaluado_en': p.evaluado_en,
    }


def _campos_verificacion(v: VerificacionDocumento) -> dict:
    return {
        'expediente_id': v.expediente_id, 'documento_requerido_id': v.documento_requerido_id,
        'estado': v.estado.value, 'observaciones': v.observaciones, 'verificado_por': v.verificado_por,
        'verificado_en': v.verificado_en,
    }


def _campos_tarea(t: TareaIncorporacion) -> dict:
    return {
        'expediente_id': t.expediente_id, 'titulo': t.titulo, 'descripcion': t.descripcion,
        'responsable': t.responsable, 'estado': t.estado.value, 'evidencia': t.evidencia, 'orden': t.orden,
        'fecha_limite': t.fecha_limite, 'completada_por': t.completada_por, 'completada_en': t.completada_en,
        'empleado_cedula': t.empleado_cedula,
    }


def _campos_excepcion(e: ExcepcionDocumental) -> dict:
    return {
        'expediente_id': e.expediente_id, 'motivo': e.motivo, 'autoridad': e.autoridad, 'referencia': e.referencia,
        'documentos': e.documentos, 'estado': e.estado.value, 'solicitada_por': e.solicitada_por,
        'solicitada_en': e.solicitada_en, 'autorizada_por': e.autorizada_por, 'autorizada_en': e.autorizada_en,
        'aprobacion_juridica': e.aprobacion_juridica, 'referencia_juridica': e.referencia_juridica,
        'revocada_por': e.revocada_por, 'revocada_en': e.revocada_en, 'motivo_revocacion': e.motivo_revocacion,
    }


class RepoPeriodosCaptacionORM:
    def transaccion(self):
        return transaction.atomic()

    # ------------------------------------------------------------------------------------------------ períodos
    def listar_periodos(
        self, *, estado: str | None = None, texto: str = '', limite: int = 20, desplazamiento: int = 0,
    ) -> tuple[list[PeriodoCaptacion], int]:
        qs = PeriodoCaptacionModel.objects.annotate(puestos_count=Count('puestos', distinct=True))
        if estado:
            qs = qs.filter(estado=estado)
        if texto:
            qs = qs.filter(Q(nombre__icontains=texto) | Q(descripcion__icontains=texto))
        total = qs.count()
        filas = qs.order_by('-fecha_apertura', '-created_at')[desplazamiento:desplazamiento + limite]
        return [periodo_a_entidad(m) for m in filas], total

    def obtener_periodo(self, periodo_id: str, bloquear: bool = False) -> PeriodoCaptacion | None:
        if bloquear:
            # `select_for_update` no admite el GROUP BY del conteo: se bloquea la fila y el conteo va aparte.
            try:
                m = PeriodoCaptacionModel.objects.select_for_update().filter(pk=periodo_id).first()
            except (ValueError, TypeError):
                return None
            if m is None:
                return None
            return replace(periodo_a_entidad(m), puestos=m.puestos.count())
        try:
            m = PeriodoCaptacionModel.objects.annotate(puestos_count=Count('puestos', distinct=True)).filter(pk=periodo_id).first()
        except (ValueError, TypeError):
            return None
        return periodo_a_entidad(m) if m else None

    def crear_periodo(self, periodo: PeriodoCaptacion) -> PeriodoCaptacion:
        return periodo_a_entidad(PeriodoCaptacionModel.objects.create(**_campos_periodo(periodo)))

    def guardar_periodo(self, periodo: PeriodoCaptacion) -> PeriodoCaptacion:
        actualizadas = PeriodoCaptacionModel.objects.filter(pk=periodo.id).update(**_campos_periodo(periodo))
        if not actualizadas:
            raise NotFoundError("El período de captación no existe.")
        return self.obtener_periodo(periodo.id)

    def listar_abiertos_vencidos(self, ahora: datetime) -> list[PeriodoCaptacion]:
        qs = PeriodoCaptacionModel.objects.filter(estado='ABIERTO', fecha_cierre__lt=ahora)
        return [periodo_a_entidad(m) for m in qs]

    def metricas_periodo(self, periodo_id: str) -> dict:
        from django.db.models import Count

        from apps.postulacion.infrastructure.models.expediente_models import (
            ExpedientePostulacionModel,
        )
        expedientes = ExpedientePostulacionModel.objects.filter(periodo_id=periodo_id)
        ids = list(expedientes.values_list('pk', flat=True))
        postulaciones = PostulacionCargoModel.objects.filter(expediente_id__in=ids)
        puestos = self.listar_puestos(periodo_id)
        return {
            'expedientes': len(ids),
            'por_estado': dict(expedientes.values_list('estado').annotate(n=Count('id')).values_list('estado', 'n')),
            'postulaciones': postulaciones.count(),
            'principales': postulaciones.filter(prioridad='PRINCIPAL', estado='ACTIVA').count(),
            'alternativas': postulaciones.filter(prioridad='ALTERNATIVA', estado='ACTIVA').count(),
            'reasignadas': postulaciones.filter(prioridad='REASIGNADA', estado='ACTIVA').count(),
            'elegibilidad': dict(postulaciones.values_list('elegibilidad').annotate(n=Count('id')).values_list('elegibilidad', 'n')),
            'resultado_sugerido': dict(postulaciones.values_list('resultado_sugerido').annotate(n=Count('id')).values_list('resultado_sugerido', 'n')),
            'puestos': len(puestos),
            'plazas': sum(p.plazas for p in puestos if p.activo),
        }

    def reporte_periodo(self, periodo_id: str) -> dict:
        """Filas del reporte exportable: postulaciones, resumen por cargo y reasignaciones (A8)."""
        from apps.postulacion.infrastructure.models.expediente_models import (
            ExpedientePostulacionModel,
        )

        expedientes = list(
            ExpedientePostulacionModel.objects.filter(periodo_id=periodo_id)
            .select_related('postulante').order_by('numero')
        )
        postulaciones = list(
            PostulacionCargoModel.objects.filter(expediente__periodo_id=periodo_id)
            .select_related('puesto', 'expediente__postulante')
            .order_by('expediente__numero', 'puesto__titulo')
        )
        por_expediente: dict[str, list] = {}
        for postulacion in postulaciones:
            por_expediente.setdefault(postulacion.expediente_id, []).append(postulacion)

        filas: list[dict] = []
        for expediente in expedientes:
            base = {
                'numero': expediente.numero, 'cedula': expediente.postulante.cedula,
                'nombres': expediente.postulante.nombres, 'apellidos': expediente.postulante.apellidos,
                'estado_expediente': expediente.estado, 'registrado_en': expediente.created_at,
            }
            del_expediente = por_expediente.get(expediente.pk, [])
            if not del_expediente:
                filas.append({
                    **base, 'cargo': '', 'codigo_cargo': '', 'prioridad': '', 'estado_postulacion': '',
                    'elegibilidad': '', 'resultado_sugerido': '', 'observaciones': '', 'motivo': '',
                    'evaluado_por': '', 'evaluado_en': None,
                })
                continue
            for postulacion in del_expediente:
                filas.append({
                    **base, 'cargo': postulacion.puesto.titulo, 'codigo_cargo': postulacion.puesto.codigo,
                    'prioridad': postulacion.prioridad, 'estado_postulacion': postulacion.estado,
                    'elegibilidad': postulacion.elegibilidad, 'resultado_sugerido': postulacion.resultado_sugerido,
                    'observaciones': postulacion.observaciones, 'motivo': postulacion.motivo,
                    'evaluado_por': postulacion.evaluado_por, 'evaluado_en': postulacion.evaluado_en,
                })

        puestos = self.listar_puestos(periodo_id)
        por_cargo: list[dict] = []
        for puesto in puestos:
            del_puesto = [p for p in postulaciones if str(p.puesto_id) == puesto.id]
            activas = [p for p in del_puesto if p.estado == 'ACTIVA']
            por_cargo.append({
                'cargo': puesto.titulo, 'codigo': puesto.codigo, 'plazas': puesto.plazas, 'activo': puesto.activo,
                'postulaciones': len(activas),
                'principales': sum(1 for p in activas if p.prioridad == 'PRINCIPAL'),
                'alternativas': sum(1 for p in activas if p.prioridad == 'ALTERNATIVA'),
                'reasignadas': sum(1 for p in activas if p.prioridad == 'REASIGNADA'),
                'cumple': sum(1 for p in del_puesto if p.elegibilidad == 'CUMPLE'),
                'no_cumple': sum(1 for p in del_puesto if p.elegibilidad == 'NO_CUMPLE'),
                'no_evaluable': sum(1 for p in del_puesto if p.elegibilidad == 'NO_EVALUABLE'),
                'pendiente': sum(1 for p in del_puesto if p.elegibilidad == 'PENDIENTE'),
            })

        # Destino de cada reasignación: la postulación creada con la misma persona y motivo.
        destinos = {
            (p.expediente_id, p.motivo): p.puesto.titulo
            for p in postulaciones if p.estado == 'ACTIVA' and p.motivo
        }
        reasignaciones = [
            {
                'numero': p.expediente.numero, 'cedula': p.expediente.postulante.cedula,
                'nombres': p.expediente.postulante.nombres, 'apellidos': p.expediente.postulante.apellidos,
                'cargo_origen': p.puesto.titulo,
                'cargo_destino': destinos.get((p.expediente_id, p.motivo), ''),
                'motivo': p.motivo, 'actor': p.evaluado_por, 'fecha': p.updated_at,
            }
            for p in postulaciones
            if p.estado == 'REASIGNADA' and p.motivo
        ]
        return {'postulaciones': filas, 'por_cargo': por_cargo, 'reasignaciones': reasignaciones}

    # ------------------------------------------------------------------------------------------------ puestos
    def listar_puestos(self, periodo_id: str) -> list[PuestoConvocado]:
        qs = PuestoConvocadoModel.objects.filter(periodo_id=periodo_id).annotate(
            requisitos_count=Count('requisitos', distinct=True),
        )
        return [puesto_a_entidad(m) for m in qs]

    def obtener_puesto(self, puesto_id: str, bloquear: bool = False) -> PuestoConvocado | None:
        if bloquear:
            try:
                m = PuestoConvocadoModel.objects.select_for_update().filter(pk=puesto_id).first()
            except (ValueError, TypeError):
                return None
            if m is None:
                return None
            return replace(puesto_a_entidad(m), requisitos=m.requisitos.count())
        try:
            m = PuestoConvocadoModel.objects.annotate(requisitos_count=Count('requisitos', distinct=True)).filter(pk=puesto_id).first()
        except (ValueError, TypeError):
            return None
        return puesto_a_entidad(m) if m else None

    def crear_puesto(self, puesto: PuestoConvocado) -> PuestoConvocado:
        return puesto_a_entidad(PuestoConvocadoModel.objects.create(**_campos_puesto(puesto)))

    def guardar_puesto(self, puesto: PuestoConvocado) -> PuestoConvocado:
        actualizadas = PuestoConvocadoModel.objects.filter(pk=puesto.id).update(**_campos_puesto(puesto))
        if not actualizadas:
            raise NotFoundError("El puesto convocado no existe.")
        return self.obtener_puesto(puesto.id)

    def eliminar_puesto(self, puesto_id: str) -> None:
        PuestoConvocadoModel.objects.filter(pk=puesto_id).delete()

    # ------------------------------------------------------------------------------------------------ requisitos
    def listar_requisitos(self, puesto_id: str) -> list[RequisitoCargo]:
        return [requisito_a_entidad(m) for m in RequisitoCargoModel.objects.filter(puesto_id=puesto_id)]

    def listar_requisitos_de_puestos(self, puesto_ids: list[str]) -> dict[str, list[RequisitoCargo]]:
        """Requisitos de varios puestos en una sola consulta (mapa puesto_id -> requisitos)."""
        ids = [str(pid) for pid in puesto_ids if pid]
        if not ids:
            return {}
        agrupados: dict[str, list[RequisitoCargo]] = {pid: [] for pid in ids}
        for m in RequisitoCargoModel.objects.filter(puesto_id__in=ids):
            requisito = requisito_a_entidad(m)
            agrupados.setdefault(requisito.puesto_id, []).append(requisito)
        return agrupados

    def obtener_requisito(self, requisito_id: str, bloquear: bool = False) -> RequisitoCargo | None:
        qs = RequisitoCargoModel.objects.select_for_update() if bloquear else RequisitoCargoModel.objects
        try:
            m = qs.filter(pk=requisito_id).first()
        except (ValueError, TypeError):
            return None
        return requisito_a_entidad(m) if m else None

    def crear_requisito(self, requisito: RequisitoCargo) -> RequisitoCargo:
        return requisito_a_entidad(RequisitoCargoModel.objects.create(**_campos_requisito(requisito)))

    def guardar_requisito(self, requisito: RequisitoCargo) -> RequisitoCargo:
        actualizadas = RequisitoCargoModel.objects.filter(pk=requisito.id).update(**_campos_requisito(requisito))
        if not actualizadas:
            raise NotFoundError("El requisito no existe.")
        return self.obtener_requisito(requisito.id)

    def eliminar_requisito(self, requisito_id: str) -> None:
        RequisitoCargoModel.objects.filter(pk=requisito_id).delete()

    # ------------------------------------------------------------------------------------------------ documentos
    def listar_documentos(self, periodo_id: str) -> list[DocumentoRequerido]:
        return [documento_a_entidad(m) for m in DocumentoRequeridoModel.objects.filter(periodo_id=periodo_id)]

    def obtener_documento(self, documento_id: str, bloquear: bool = False) -> DocumentoRequerido | None:
        qs = DocumentoRequeridoModel.objects.select_for_update() if bloquear else DocumentoRequeridoModel.objects
        try:
            m = qs.filter(pk=documento_id).first()
        except (ValueError, TypeError):
            return None
        return documento_a_entidad(m) if m else None

    def crear_documento(self, documento: DocumentoRequerido) -> DocumentoRequerido:
        return documento_a_entidad(DocumentoRequeridoModel.objects.create(**_campos_documento(documento)))

    def guardar_documento(self, documento: DocumentoRequerido) -> DocumentoRequerido:
        actualizadas = DocumentoRequeridoModel.objects.filter(pk=documento.id).update(**_campos_documento(documento))
        if not actualizadas:
            raise NotFoundError("El documento requerido no existe.")
        return self.obtener_documento(documento.id)

    def eliminar_documento(self, documento_id: str) -> None:
        DocumentoRequeridoModel.objects.filter(pk=documento_id).delete()

    # ------------------------------------------------------------------------------------------------ postulaciones
    def listar_postulaciones(self, expediente_id: str) -> list[PostulacionCargo]:
        qs = PostulacionCargoModel.objects.select_related('puesto__periodo').filter(expediente_id=expediente_id)
        return [postulacion_cargo_a_entidad(m) for m in qs]

    def obtener_postulacion(self, postulacion_id: str, bloquear: bool = False) -> PostulacionCargo | None:
        qs = PostulacionCargoModel.objects.select_related('puesto__periodo')
        if bloquear:
            qs = qs.select_for_update()
        try:
            m = qs.filter(pk=postulacion_id).first()
        except (ValueError, TypeError):
            return None
        return postulacion_cargo_a_entidad(m) if m else None

    def crear_postulacion(self, postulacion: PostulacionCargo) -> PostulacionCargo:
        m = PostulacionCargoModel.objects.create(**_campos_postulacion(postulacion))
        return postulacion_cargo_a_entidad(
            PostulacionCargoModel.objects.select_related('puesto__periodo').get(pk=m.pk),
        )

    def guardar_postulacion(self, postulacion: PostulacionCargo) -> PostulacionCargo:
        actualizadas = PostulacionCargoModel.objects.filter(pk=postulacion.id).update(**_campos_postulacion(postulacion))
        if not actualizadas:
            raise NotFoundError("La postulación a cargo no existe.")
        return self.obtener_postulacion(postulacion.id)

    # ------------------------------------------------------------------------------------------------ verificación / onboarding
    def listar_verificaciones(self, expediente_id: str) -> list[VerificacionDocumento]:
        qs = VerificacionDocumentoModel.objects.select_related('documento_requerido').filter(expediente_id=expediente_id)
        return [verificacion_a_entidad(m) for m in qs]

    def crear_verificacion(self, verificacion: VerificacionDocumento) -> VerificacionDocumento:
        m = VerificacionDocumentoModel.objects.create(**_campos_verificacion(verificacion))
        return verificacion_a_entidad(
            VerificacionDocumentoModel.objects.select_related('documento_requerido').get(pk=m.pk),
        )

    def guardar_verificacion(self, verificacion: VerificacionDocumento) -> VerificacionDocumento:
        actualizadas = VerificacionDocumentoModel.objects.filter(pk=verificacion.id).update(
            **_campos_verificacion(verificacion),
        )
        if not actualizadas:
            raise NotFoundError("La verificación no existe.")
        return verificacion_a_entidad(
            VerificacionDocumentoModel.objects.select_related('documento_requerido').get(pk=verificacion.id),
        )

    def listar_tareas(self, expediente_id: str) -> list[TareaIncorporacion]:
        return [
            tarea_a_entidad(m) for m in TareaIncorporacionModel.objects.filter(expediente_id=expediente_id)
        ]

    def obtener_tarea(self, tarea_id: str, bloquear: bool = False) -> TareaIncorporacion | None:
        qs = TareaIncorporacionModel.objects.select_for_update() if bloquear else TareaIncorporacionModel.objects
        try:
            m = qs.filter(pk=tarea_id).first()
        except (ValueError, TypeError):
            return None
        return tarea_a_entidad(m) if m else None

    def crear_tarea(self, tarea: TareaIncorporacion) -> TareaIncorporacion:
        return tarea_a_entidad(TareaIncorporacionModel.objects.create(**_campos_tarea(tarea)))

    def guardar_tarea(self, tarea: TareaIncorporacion) -> TareaIncorporacion:
        actualizadas = TareaIncorporacionModel.objects.filter(pk=tarea.id).update(**_campos_tarea(tarea))
        if not actualizadas:
            raise NotFoundError("La tarea de incorporación no existe.")
        return self.obtener_tarea(tarea.id)

    def eliminar_tarea(self, tarea_id: str) -> None:
        TareaIncorporacionModel.objects.filter(pk=tarea_id).delete()

    def vincular_empleado(self, expediente_id: str, cedula: str) -> int:
        """Marca las tareas del expediente con la cédula del trabajador. Idempotente: solo toca las que faltan."""
        return TareaIncorporacionModel.objects.filter(
            expediente_id=expediente_id, empleado_cedula='',
        ).update(empleado_cedula=cedula)

    def listar_tareas_empleado(self, cedula: str) -> list[TareaIncorporacion]:
        return [tarea_a_entidad(m) for m in TareaIncorporacionModel.objects.filter(empleado_cedula=cedula)]

    # ------------------------------------------------------------------------------------------------ excepciones documentales
    def documentos_pendientes(self, expediente_id: str) -> list[dict]:
        """Documentos obligatorios del período/puestos activos que aún no están verificados ni marcados «no aplica»."""
        from apps.postulacion.infrastructure.models.expediente_models import (
            ExpedientePostulacionModel,
        )
        exp = ExpedientePostulacionModel.objects.filter(pk=expediente_id).values('periodo_id').first()
        if not exp or not exp['periodo_id']:
            return []
        puestos = list(
            PostulacionCargoModel.objects.filter(expediente_id=expediente_id, estado='ACTIVA').values_list(
                'puesto_id', flat=True,
            )
        )
        requeridos = DocumentoRequeridoModel.objects.filter(
            periodo_id=exp['periodo_id'], activo=True, obligatorio=True,
        ).filter(Q(puesto_id__isnull=True) | Q(puesto_id__in=puestos))
        estados = {
            str(documento_id): estado
            for documento_id, estado in VerificacionDocumentoModel.objects.filter(
                expediente_id=expediente_id,
            ).values_list('documento_requerido_id', 'estado')
        }
        return [
            {
                'id': str(d.pk), 'nombre': d.nombre, 'tipo': d.tipo, 'etapa': d.etapa,
                'estado': estados.get(str(d.pk), 'PENDIENTE'), 'requiere_juridica': d.requiere_juridica,
            }
            for d in requeridos
            if estados.get(str(d.pk), 'PENDIENTE') not in ('VERIFICADO', 'NO_APLICA')
        ]

    def pendientes_para_contratar(self, expediente_id: str) -> list[dict]:
        cubiertos = set()
        for e in ExcepcionDocumentalModel.objects.filter(expediente_id=expediente_id, estado='VIGENTE'):
            cubiertos.update(str(d) for d in (e.documentos or []))
        return [p for p in self.documentos_pendientes(expediente_id) if p['id'] not in cubiertos]

    def listar_excepciones(self, expediente_id: str) -> list[ExcepcionDocumental]:
        return [
            excepcion_a_entidad(m)
            for m in ExcepcionDocumentalModel.objects.filter(expediente_id=expediente_id)
        ]

    def obtener_excepcion(self, excepcion_id: str, bloquear: bool = False) -> ExcepcionDocumental | None:
        qs = ExcepcionDocumentalModel.objects.select_for_update() if bloquear else ExcepcionDocumentalModel.objects
        try:
            m = qs.filter(pk=excepcion_id).first()
        except (ValueError, TypeError):
            return None
        return excepcion_a_entidad(m) if m else None

    def crear_excepcion(self, excepcion: ExcepcionDocumental) -> ExcepcionDocumental:
        return excepcion_a_entidad(ExcepcionDocumentalModel.objects.create(**_campos_excepcion(excepcion)))

    def guardar_excepcion(self, excepcion: ExcepcionDocumental) -> ExcepcionDocumental:
        actualizadas = ExcepcionDocumentalModel.objects.filter(pk=excepcion.id).update(**_campos_excepcion(excepcion))
        if not actualizadas:
            raise NotFoundError("La excepción documental no existe.")
        return self.obtener_excepcion(excepcion.id)

"""Vistas de períodos de captación, cargos, requisitos y documentos (A2/A3)."""
import json
import uuid

from django.http import HttpResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.utils.encoders import JSONEncoder
from rest_framework.views import APIView

from apps.postulacion.application.use_cases.cierre_expediente import (
    actualizar_tarea,
    crear_checklist_estandar,
    crear_tarea,
    documentos_a_verificar,
    eliminar_tarea,
    listar_tareas,
    marcar_verificacion,
)
from apps.postulacion.application.use_cases.excepciones_documentales import (
    autorizar_excepcion,
    listar_excepciones,
    revocar_excepcion,
    solicitar_excepcion,
)
from apps.postulacion.application.use_cases.periodos import (
    abrir_periodo,
    cerrar_periodo,
    copiar_periodo,
    crear_documento,
    crear_periodo,
    crear_puesto,
    crear_requisito,
    editar_documento,
    editar_periodo,
    editar_puesto,
    editar_requisito,
    eliminar_documento,
    eliminar_puesto,
    eliminar_requisito,
)
from apps.postulacion.application.use_cases.postulaciones_cargo import (
    agregar_postulacion,
    asignar_periodo,
    editar_postulacion,
    evaluacion_postulacion,
    listar_postulaciones,
    reasignar_postulacion,
)
from apps.postulacion.infrastructure.documentos_expediente_orm import (
    DocumentosExpedienteORM,
)
from apps.postulacion.infrastructure.exportacion_reporte_periodo import (
    generar_reporte_periodo_xlsx,
    nombre_archivo,
)
from apps.postulacion.infrastructure.repositories.repo_periodos_orm import (
    RepoPeriodosCaptacionORM,
)
from apps.postulacion.infrastructure.repositories.repo_postulacion_orm import (
    CatalogoPropuestaORM,
    RepoPostulacionORM,
)
from apps.postulacion.application.use_cases.lecturas_presentacion import nombres_de_puestos_convocados
from apps.postulacion.presentation.serializers.periodo_serializers import (
    ActualizarTareaSerializer,
    AsignarPeriodoSerializer,
    AutorizarExcepcionSerializer,
    CopiarPeriodoSerializer,
    CrearPeriodoSerializer,
    CrearPostulacionCargoSerializer,
    DocumentoSerializer,
    EditarPeriodoSerializer,
    EditarPostulacionCargoSerializer,
    FiltroPeriodosSerializer,
    MarcarVerificacionSerializer,
    PuestoSerializer,
    ReasignarPostulacionCargoSerializer,
    RequisitoSerializer,
    RevocarExcepcionSerializer,
    SolicitarExcepcionSerializer,
    TareaSerializer,
    a_dict_documento,
    a_dict_evaluacion,
    a_dict_excepcion,
    a_dict_periodo,
    a_dict_postulacion,
    a_dict_puesto,
    a_dict_requisito,
    a_dict_tarea,
    a_dict_verificacion,
)
from apps.postulacion.presentation.views._comun import ahora, validar_entrada
from core.infrastructure.models.auditoria import AuditoriaLog
from core.presentation.audit import origen_de_peticion, registrar_auditoria
from core.presentation.envelope import ok
from core.presentation.permissions import HasAnyPermission, HasPermission

VER = 'postulacion.ver_periodos'
GESTIONAR = 'postulacion.gestionar_periodos'


def _puesto_con_nombres(
    p, catalogo: CatalogoPropuestaORM, nombres: dict[str, dict[str, str]] | None = None,
) -> dict:
    """Datos del puesto convocado más los nombres de catálogo del cargo y la oficina."""
    if nombres is None:
        nombres = nombres_de_puestos_convocados([p], catalogo)
    return {**a_dict_puesto(p), 'nombres': nombres.get(p.id, {})}

def _actor(request) -> str:
    return str(getattr(request.user, 'cedula_id', '') or getattr(request.user, 'pk', '') or '')


def _auditar(request, accion: str, recurso_tipo: str, recurso_id: str, nuevo=None, anterior=None) -> None:
    def jsonable(valor):
        return json.loads(json.dumps(valor, cls=JSONEncoder)) if valor is not None else None

    registrar_auditoria(
        trace_id=getattr(request, 'trace_id', None) or uuid.uuid4().hex, actor_id=getattr(request.user, 'pk', None),
        actor_cedula=_actor(request), actor_rol=getattr(getattr(request.user, 'rol', None), 'nombre_rol', '') or '',
        accion=accion, modulo='postulacion', recurso_tipo=recurso_tipo, recurso_id=str(recurso_id),
        estado_previo=jsonable(anterior), estado_nuevo=jsonable(nuevo), resultado=AuditoriaLog.Resultado.SUCCESS,
        **origen_de_peticion(request),
    )


class PeriodosView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(GESTIONAR)()]
        return [IsAuthenticated(), HasAnyPermission(VER, GESTIONAR)()]

    def get(self, request):
        filtros = validar_entrada(FiltroPeriodosSerializer, request.query_params)
        repo = RepoPeriodosCaptacionORM()
        periodos, total = repo.listar_periodos(
            estado=filtros.get('estado'), texto=filtros.get('texto', ''), limite=filtros['limit'],
            desplazamiento=filtros['offset'],
        )
        return ok({
            'results': [a_dict_periodo(p) for p in periodos], 'total': total,
            'limit': filtros['limit'], 'offset': filtros['offset'],
        })

    def post(self, request):
        datos = validar_entrada(CrearPeriodoSerializer, request.data)
        periodo = crear_periodo(
            RepoPeriodosCaptacionORM(), nombre=datos['nombre'], descripcion=datos.get('descripcion', ''),
            fecha_apertura=datos['fecha_apertura'], fecha_cierre=datos['fecha_cierre'],
            permite_alternativas=datos.get('permite_alternativas', False),
            permite_postulante_elegir=datos.get('permite_postulante_elegir', False),
            exigir_cargo_principal=datos.get('exigir_cargo_principal', True),
            max_alternativas=datos.get('max_alternativas', 0),
            bloques_ventana1=datos.get('bloques_ventana1', {}), actor=_actor(request),
        )
        _auditar(request, 'PERIODO_CREADO', 'PeriodoCaptacion', periodo.id, nuevo=a_dict_periodo(periodo))
        return ok(a_dict_periodo(periodo), 'Período creado.', status=201)


class PeriodoDetalleView(APIView):
    def get_permissions(self):
        if self.request.method == 'PATCH':
            return [IsAuthenticated(), HasPermission(GESTIONAR)()]
        return [IsAuthenticated(), HasAnyPermission(VER, GESTIONAR)()]

    def get(self, request, periodo_id):
        repo = RepoPeriodosCaptacionORM()
        periodo = repo.obtener_periodo(str(periodo_id))
        if periodo is None:
            from core.domain.exceptions import NotFoundError
            raise NotFoundError("El período de captación no existe.")
        lista_puestos = repo.listar_puestos(periodo.id)
        catalogo = CatalogoPropuestaORM()
        nombres_por_puesto = nombres_de_puestos_convocados(lista_puestos, catalogo)
        requisitos_por_puesto = repo.listar_requisitos_de_puestos([p.id for p in lista_puestos])
        puestos = []
        for p in lista_puestos:
            item = _puesto_con_nombres(p, catalogo, nombres_por_puesto)
            item['requisitos'] = [a_dict_requisito(r) for r in requisitos_por_puesto.get(p.id, [])]
            puestos.append(item)
        return ok({
            **a_dict_periodo(periodo),
            'puestos_detalle': puestos,
            'documentos': [a_dict_documento(d) for d in repo.listar_documentos(periodo.id)],
        })

    def patch(self, request, periodo_id):
        datos = EditarPeriodoSerializer(data=request.data, partial=True)
        datos.is_valid(raise_exception=True)
        periodo = editar_periodo(
            RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), cambios=dict(datos.validated_data),
        )
        return ok(a_dict_periodo(periodo), 'Período actualizado.')


class MetricasPeriodoView(APIView):
    permission_classes = [IsAuthenticated, HasAnyPermission(VER, GESTIONAR)]

    def get(self, request, periodo_id):
        repo = RepoPeriodosCaptacionORM()
        periodo = repo.obtener_periodo(str(periodo_id))
        if periodo is None:
            from core.domain.exceptions import NotFoundError
            raise NotFoundError("El período de captación no existe.")
        return ok(repo.metricas_periodo(periodo.id))


class ExportarPeriodoView(APIView):
    """Reporte XLSX del período: resumen, por cargo, postulaciones y reasignaciones (A8)."""

    permission_classes = [IsAuthenticated, HasAnyPermission(VER, GESTIONAR)]

    def get(self, request, periodo_id):
        repo = RepoPeriodosCaptacionORM()
        periodo = repo.obtener_periodo(str(periodo_id))
        if periodo is None:
            from core.domain.exceptions import NotFoundError
            raise NotFoundError("El período de captación no existe.")
        contenido = generar_reporte_periodo_xlsx(periodo, repo.metricas_periodo(periodo.id), repo.reporte_periodo(periodo.id))
        _auditar(request, 'PERIODO_EXPORTADO', 'PeriodoCaptacion', periodo.id, nuevo={'formato': 'xlsx'})
        respuesta = HttpResponse(
            contenido, content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        respuesta['Content-Disposition'] = f'attachment; filename="{nombre_archivo(periodo)}"'
        respuesta['Cache-Control'] = 'private, no-store'
        respuesta['X-Content-Type-Options'] = 'nosniff'
        return respuesta


class AbrirPeriodoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def post(self, request, periodo_id):
        periodo = abrir_periodo(
            RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'PERIODO_ABIERTO', 'PeriodoCaptacion', periodo.id, nuevo={'estado': periodo.estado.value})
        return ok(a_dict_periodo(periodo), 'Período abierto.')


class CerrarPeriodoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def post(self, request, periodo_id):
        periodo = cerrar_periodo(
            RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'PERIODO_CERRADO', 'PeriodoCaptacion', periodo.id, nuevo={'estado': periodo.estado.value})
        return ok(a_dict_periodo(periodo), 'Período cerrado.')


class CopiarPeriodoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def post(self, request, periodo_id):
        datos = validar_entrada(CopiarPeriodoSerializer, request.data)
        periodo = copiar_periodo(
            RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), nombre=datos.get('nombre', ''),
            fecha_apertura=datos['fecha_apertura'], fecha_cierre=datos['fecha_cierre'], actor=_actor(request),
        )
        return ok(a_dict_periodo(periodo), 'Período copiado.', status=201)


class PuestosView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(GESTIONAR)()]
        return [IsAuthenticated(), HasAnyPermission(VER, GESTIONAR)()]

    def get(self, request, periodo_id):
        repo = RepoPeriodosCaptacionORM()
        lista_puestos = repo.listar_puestos(str(periodo_id))
        catalogo = CatalogoPropuestaORM()
        nombres_por_puesto = nombres_de_puestos_convocados(lista_puestos, catalogo)
        requisitos_por_puesto = repo.listar_requisitos_de_puestos([p.id for p in lista_puestos])
        return ok([
            {
                **_puesto_con_nombres(p, catalogo, nombres_por_puesto),
                'requisitos': [
                    a_dict_requisito(r) for r in requisitos_por_puesto.get(p.id, [])
                ],
            }
            for p in lista_puestos
        ])

    def post(self, request, periodo_id):
        datos = validar_entrada(PuestoSerializer, request.data)
        puesto = crear_puesto(RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), **datos)
        return ok(_puesto_con_nombres(puesto, CatalogoPropuestaORM()), 'Cargo agregado.', status=201)


class PuestoDetalleView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def patch(self, request, puesto_id):
        datos = PuestoSerializer(data=request.data, partial=True)
        datos.is_valid(raise_exception=True)
        puesto = editar_puesto(RepoPeriodosCaptacionORM(), puesto_id=str(puesto_id), cambios=dict(datos.validated_data))
        return ok(_puesto_con_nombres(puesto, CatalogoPropuestaORM()), 'Cargo actualizado.')

    def delete(self, request, puesto_id):
        eliminar_puesto(RepoPeriodosCaptacionORM(), puesto_id=str(puesto_id))
        return ok(None, 'Cargo eliminado.')


class RequisitosView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(GESTIONAR)()]
        return [IsAuthenticated(), HasAnyPermission(VER, GESTIONAR)()]

    def get(self, request, puesto_id):
        return ok([a_dict_requisito(r) for r in RepoPeriodosCaptacionORM().listar_requisitos(str(puesto_id))])

    def post(self, request, puesto_id):
        datos = validar_entrada(RequisitoSerializer, request.data)
        requisito = crear_requisito(RepoPeriodosCaptacionORM(), puesto_id=str(puesto_id), **datos)
        return ok(a_dict_requisito(requisito), 'Requisito agregado.', status=201)


class RequisitoDetalleView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def patch(self, request, requisito_id):
        datos = RequisitoSerializer(data=request.data, partial=True)
        datos.is_valid(raise_exception=True)
        requisito = editar_requisito(
            RepoPeriodosCaptacionORM(), requisito_id=str(requisito_id), cambios=dict(datos.validated_data),
        )
        return ok(a_dict_requisito(requisito), 'Requisito actualizado.')

    def delete(self, request, requisito_id):
        eliminar_requisito(RepoPeriodosCaptacionORM(), requisito_id=str(requisito_id))
        return ok(None, 'Requisito eliminado.')


class DocumentosView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(GESTIONAR)()]
        return [IsAuthenticated(), HasAnyPermission(VER, GESTIONAR)()]

    def get(self, request, periodo_id):
        return ok([a_dict_documento(d) for d in RepoPeriodosCaptacionORM().listar_documentos(str(periodo_id))])

    def post(self, request, periodo_id):
        datos = validar_entrada(DocumentoSerializer, request.data)
        documento = crear_documento(RepoPeriodosCaptacionORM(), periodo_id=str(periodo_id), **datos)
        return ok(a_dict_documento(documento), 'Documento agregado.', status=201)


class DocumentoDetalleView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    def patch(self, request, documento_id):
        datos = DocumentoSerializer(data=request.data, partial=True)
        datos.is_valid(raise_exception=True)
        documento = editar_documento(
            RepoPeriodosCaptacionORM(), documento_id=str(documento_id), cambios=dict(datos.validated_data),
        )
        return ok(a_dict_documento(documento), 'Documento actualizado.')

    def delete(self, request, documento_id):
        eliminar_documento(RepoPeriodosCaptacionORM(), documento_id=str(documento_id))
        return ok(None, 'Documento eliminado.')


VER_POSTULACIONES = 'postulacion.ver_bandeja'
GESTIONAR_POSTULACIONES = 'postulacion.verificar'


class PostulacionesExpedienteView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(GESTIONAR_POSTULACIONES)()]
        return [IsAuthenticated(), HasPermission(VER_POSTULACIONES)()]

    def get(self, request, expediente_id):
        return ok([
            a_dict_postulacion(p)
            for p in listar_postulaciones(RepoPeriodosCaptacionORM(), expediente_id=str(expediente_id))
        ])

    def post(self, request, expediente_id):
        datos = validar_entrada(CrearPostulacionCargoSerializer, request.data)
        postulacion = agregar_postulacion(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id),
            puesto_id=str(datos['puesto_id']), prioridad=datos.get('prioridad', 'ALTERNATIVA'), actor=_actor(request),
        )
        _auditar(request, 'POSTULACION_CARGO_AGREGADA', 'PostulacionCargo', postulacion.id, nuevo=a_dict_postulacion(postulacion))
        return ok(a_dict_postulacion(postulacion), 'Cargo agregado a la postulación.', status=201)


class PostulacionCargoDetalleView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def patch(self, request, postulacion_id):
        datos = validar_entrada(EditarPostulacionCargoSerializer, request.data)
        postulacion = editar_postulacion(
            RepoPeriodosCaptacionORM(), postulacion_id=str(postulacion_id),
            elegibilidad=datos.get('elegibilidad'), observaciones=datos.get('observaciones'),
            actor=_actor(request), ahora=ahora(),
        )
        return ok(a_dict_postulacion(postulacion), 'Postulación actualizada.')


class AsignarPeriodoExpedienteView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def post(self, request, expediente_id):
        datos = validar_entrada(AsignarPeriodoSerializer, request.data)
        periodo_id = asignar_periodo(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id),
            periodo_id=str(datos['periodo_id']),
        )
        return ok({'periodo_id': periodo_id}, 'Período asignado al expediente.')


class EvaluacionPostulacionView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def get(self, request, postulacion_id):
        postulacion, evaluacion = evaluacion_postulacion(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), postulacion_id=str(postulacion_id),
            ahora=ahora(),
        )
        return ok(a_dict_evaluacion(postulacion, evaluacion))


class VerificacionDocumentalView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def get(self, request, expediente_id):
        return ok([
            a_dict_verificacion(v)
            for v in documentos_a_verificar(
                RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id),
                documentos=DocumentosExpedienteORM(),
            )
        ])

    def post(self, request, expediente_id):
        datos = validar_entrada(MarcarVerificacionSerializer, request.data)
        verificacion = marcar_verificacion(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id),
            documento_requerido_id=str(datos['documento_requerido_id']), estado=datos['estado'],
            observaciones=datos.get('observaciones', ''), actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'VERIFICACION_DOCUMENTO', 'VerificacionDocumento', verificacion.id, nuevo=a_dict_verificacion(verificacion))
        return ok(a_dict_verificacion(verificacion), 'Verificación guardada.')


class OnboardingView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def get(self, request, expediente_id):
        return ok([a_dict_tarea(t) for t in listar_tareas(RepoPeriodosCaptacionORM(), expediente_id=str(expediente_id))])

    def post(self, request, expediente_id):
        datos = validar_entrada(TareaSerializer, request.data)
        tarea = crear_tarea(
            RepoPeriodosCaptacionORM(), expediente_id=str(expediente_id), titulo=datos['titulo'],
            descripcion=datos.get('descripcion', ''), responsable=datos.get('responsable', ''),
            orden=datos.get('orden', 0), fecha_limite=datos.get('fecha_limite'),
        )
        _auditar(request, 'TAREA_ONBOARDING_CREADA', 'TareaIncorporacion', tarea.id, nuevo=a_dict_tarea(tarea))
        return ok(a_dict_tarea(tarea), 'Tarea agregada.', status=201)


class OnboardingEmpleadoView(APIView):
    """Onboarding pendiente de un trabajador ya contratado (tareas vinculadas por cédula)."""

    permission_classes = [IsAuthenticated, HasAnyPermission('postulacion.ver_bandeja', 'personal.ver_detalle')]

    def get(self, request, cedula):
        return ok([a_dict_tarea(t) for t in RepoPeriodosCaptacionORM().listar_tareas_empleado(str(cedula))])


class OnboardingEstandarView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def post(self, request, expediente_id):
        tareas = crear_checklist_estandar(RepoPeriodosCaptacionORM(), expediente_id=str(expediente_id))
        return ok([a_dict_tarea(t) for t in tareas], 'Checklist estándar listo.')


class TareaIncorporacionView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def patch(self, request, tarea_id):
        datos = validar_entrada(ActualizarTareaSerializer, request.data)
        tarea = actualizar_tarea(
            RepoPeriodosCaptacionORM(), tarea_id=str(tarea_id), estado=datos.get('estado'),
            evidencia=datos.get('evidencia'), responsable=datos.get('responsable'), ahora=ahora(), actor=_actor(request),
        )
        _auditar(request, 'TAREA_ONBOARDING_ACTUALIZADA', 'TareaIncorporacion', tarea.id, nuevo=a_dict_tarea(tarea))
        return ok(a_dict_tarea(tarea), 'Tarea actualizada.')

    def delete(self, request, tarea_id):
        eliminar_tarea(RepoPeriodosCaptacionORM(), tarea_id=str(tarea_id))
        return ok(None, 'Tarea eliminada.')


class ReasignarPostulacionCargoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR_POSTULACIONES)]

    def post(self, request, postulacion_id):
        datos = validar_entrada(ReasignarPostulacionCargoSerializer, request.data)
        postulacion = reasignar_postulacion(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), postulacion_id=str(postulacion_id),
            puesto_id=str(datos['puesto_id']), motivo=datos['motivo'], actor=_actor(request),
        )
        _auditar(request, 'POSTULACION_CARGO_REASIGNADA', 'PostulacionCargo', postulacion.id, nuevo=a_dict_postulacion(postulacion))
        return ok(a_dict_postulacion(postulacion), 'Cargo reasignado.', status=201)


VER_EXCEPCIONES = 'postulacion.ver_bandeja'
SOLICITAR_EXCEPCION = 'postulacion.solicitar_excepcion_documental'
AUTORIZAR_EXCEPCION = 'postulacion.autorizar_excepcion_documental'


class ExcepcionesDocumentalesView(APIView):
    """Excepción documental: Captación solicita; Dirección/Administración autoriza (A7)."""

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(SOLICITAR_EXCEPCION)()]
        return [IsAuthenticated(), HasAnyPermission(VER_EXCEPCIONES, AUTORIZAR_EXCEPCION)()]

    def get(self, request, expediente_id):
        return ok([
            a_dict_excepcion(e)
            for e in listar_excepciones(RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id))
        ])

    def post(self, request, expediente_id):
        datos = validar_entrada(SolicitarExcepcionSerializer, request.data)
        excepcion = solicitar_excepcion(
            RepoPeriodosCaptacionORM(), RepoPostulacionORM(), expediente_id=str(expediente_id),
            motivo=datos['motivo'], autoridad=datos['autoridad'], referencia=datos['referencia'],
            documentos=[str(d) for d in datos['documentos']], actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'EXCEPCION_DOCUMENTAL_SOLICITADA', 'ExcepcionDocumental', excepcion.id, nuevo=a_dict_excepcion(excepcion))
        return ok(a_dict_excepcion(excepcion), 'Excepción documental solicitada.', status=201)


class AutorizarExcepcionView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(AUTORIZAR_EXCEPCION)]

    def post(self, request, excepcion_id):
        datos = validar_entrada(AutorizarExcepcionSerializer, request.data)
        excepcion = autorizar_excepcion(
            RepoPeriodosCaptacionORM(), excepcion_id=str(excepcion_id),
            aprobacion_juridica=datos.get('aprobacion_juridica', False),
            referencia_juridica=datos.get('referencia_juridica', ''), actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'EXCEPCION_DOCUMENTAL_AUTORIZADA', 'ExcepcionDocumental', excepcion.id, nuevo=a_dict_excepcion(excepcion))
        return ok(a_dict_excepcion(excepcion), 'Excepción documental autorizada.')


class RevocarExcepcionView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(AUTORIZAR_EXCEPCION)]

    def post(self, request, excepcion_id):
        datos = validar_entrada(RevocarExcepcionSerializer, request.data)
        excepcion = revocar_excepcion(
            RepoPeriodosCaptacionORM(), excepcion_id=str(excepcion_id), motivo=datos['motivo'],
            actor=_actor(request), ahora=ahora(),
        )
        _auditar(request, 'EXCEPCION_DOCUMENTAL_REVOCADA', 'ExcepcionDocumental', excepcion.id, nuevo=a_dict_excepcion(excepcion))
        return ok(a_dict_excepcion(excepcion), 'Excepción documental revocada.')

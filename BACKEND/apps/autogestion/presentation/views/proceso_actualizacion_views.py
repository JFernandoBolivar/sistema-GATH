"""
Vistas de los procesos de actualización iniciados por RRHH.

Vistas delgadas: validan entrada, invocan casos de uso con repositorios inyectados y responden
por el sobre C-1. Los permisos son por código, nunca por nombre de rol.
"""
import uuid

from django.db import transaction
from django.http import HttpResponse
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.autogestion.application.use_cases.procesos_actualizacion import (
    abrir_proceso,
    anular_proceso,
    cerrar_proceso,
    crear_proceso,
    editar_proceso,
    eliminar_proceso,
    extender_prorroga,
    listar_participantes_prorroga,
    obtener_proceso,
    prorrogar_proceso,
    prorrogar_proceso_varias,
)
from apps.autogestion.domain.entities.proceso_actualizacion import AlcanceProceso
from apps.autogestion.infrastructure.exportacion_cobertura import (
    generar_cobertura_xlsx,
    nombre_archivo,
)
from apps.autogestion.infrastructure.repositories.lector_alcance_trabajadores_orm import (
    LectorAlcanceTrabajadoresORM,
)
from apps.autogestion.infrastructure.repositories.repo_procesos_actualizacion_orm import (
    RepoProcesosActualizacionORM,
)
from apps.autogestion.infrastructure.repositories.repo_secciones_complementarios_orm import RepoSeccionesORM
from apps.autogestion.infrastructure.repositories.repo_solicitudes_orm import RepoSolicitudesORM
from apps.autogestion.infrastructure.signals import PublicadorSenales
from apps.autogestion.presentation.serializers.proceso_actualizacion_serializers import (
    AnularProcesoSerializer,
    CoberturaSerializer,
    CrearProcesoSerializer,
    EditarProcesoSerializer,
    ExtenderProrrogaSerializer,
    FiltroParticipantesSerializer,
    FiltroProcesosSerializer,
    FiltroTrabajadoresAlcanceSerializer,
    ParticipanteProcesoSerializer,
    ProrrogaProcesoSerializer,
    ProrrogasLoteSerializer,
    ProrrogaSerializer,
    ProcesoSerializer,
    TrabajadorAlcanceSerializer,
    a_dict_proceso,
    a_dict_prorroga,
)
from apps.autogestion.presentation.views._comun import ahora, cedula_de_sesion, validar_entrada
from core.presentation.audit import origen_de_peticion, registrar_auditoria
from core.presentation.envelope import ok
from core.presentation.permissions import HasAnyPermission, HasPermission
from core.presentation.schema import MensajeRespuestaSerializer

TAG = ['Bienestar · Procesos de actualización']
GESTIONAR = 'bienestar.gestionar_procesos_actualizacion'
PRORROGAR = 'bienestar.prorrogar_proceso_actualizacion'
VER_COBERTURA = 'bienestar.ver_cobertura_proceso'
RECURSO = 'ProcesoActualizacion'
MODULO = 'autogestion'
ERRORES = {400: MensajeRespuestaSerializer, 403: MensajeRespuestaSerializer, 404: MensajeRespuestaSerializer,
           409: MensajeRespuestaSerializer}


def _auditar(request, accion: str, proceso_id: str, previo: dict | None = None, nuevo: dict | None = None) -> None:
    user = request.user
    rol = getattr(getattr(user, 'rol', None), 'nombre_rol', '') or ''
    registrar_auditoria(
        trace_id=getattr(request, 'trace_id', None) or uuid.uuid4().hex,
        actor_id=getattr(user, 'pk', None), actor_cedula=str(getattr(user, 'cedula_id', '') or ''), actor_rol=rol,
        accion=accion, modulo=MODULO, recurso_tipo=RECURSO, recurso_id=str(proceso_id),
        estado_previo=previo, estado_nuevo=nuevo, **origen_de_peticion(request),
    )


def _prorrogas_dict(proceso, momento):
    repo = RepoProcesosActualizacionORM()
    return [a_dict_prorroga(p, momento) for p in repo.listar_prorrogas(proceso.id)]


class ProcesosView(APIView):
    """GET lista paginada; POST crea el proceso (queda en BORRADOR)."""

    def get_permissions(self):
        codigos = (GESTIONAR,) if self.request.method == 'POST' else (GESTIONAR, PRORROGAR, VER_COBERTURA)
        return [IsAuthenticated(), HasAnyPermission(*codigos)()]

    @extend_schema(
        tags=TAG, summary='Procesos de actualización de expedientes',
        parameters=[
            OpenApiParameter('estado', str, description='BORRADOR, ABIERTO, CERRADO o ANULADO'),
            OpenApiParameter('q', str, description='Busca por nombre del proceso.'),
            OpenApiParameter('limit', int, description='Por defecto 10, máximo 50'),
            OpenApiParameter('offset', int),
        ],
        responses={200: ProcesoSerializer(many=True), 400: MensajeRespuestaSerializer},
    )
    def get(self, request):
        datos = validar_entrada(FiltroProcesosSerializer, request.query_params)
        limite = max(1, min(int(datos.get('limit', 10)), 50))
        desplazamiento = max(0, int(datos.get('offset', 0)))
        procesos, total = RepoProcesosActualizacionORM().listar(
            datos.get('estado') or None, limite, desplazamiento, datos.get('q') or None,
        )
        momento = ahora()
        return ok({
            'count': total, 'limit': limite, 'offset': desplazamiento,
            'results': [a_dict_proceso(p, RepoProcesosActualizacionORM().listar_prorrogas(p.id), momento) for p in procesos],
        })

    @extend_schema(tags=TAG, summary='Crear un proceso (BORRADOR)', request=CrearProcesoSerializer,
                   responses={201: ProcesoSerializer, **ERRORES})
    def post(self, request):
        datos = validar_entrada(CrearProcesoSerializer, request.data)
        with transaction.atomic():
            proceso = crear_proceso(
                RepoProcesosActualizacionORM(), RepoSeccionesORM(),
                nombre=datos['nombre'], descripcion=datos.get('descripcion', ''),
                fecha_apertura=datos['fecha_apertura'], fecha_cierre=datos['fecha_cierre'],
                alcance=AlcanceProceso.desde_dict(datos['alcance']),
                campos=tuple(datos['campos']), actor=cedula_de_sesion(request),
                obligatorio=datos.get('obligatorio', True),
                dias_recordatorio=tuple(datos.get('dias_recordatorio', ())),
                notificar_al_abrir=datos.get('notificar_al_abrir', False),
                notificar_recordatorios=datos.get('notificar_recordatorios', False),
                notificar_prorrogas=datos.get('notificar_prorrogas', False),
                notificar_al_cerrar=datos.get('notificar_al_cerrar', False),
            )
            _auditar(request, 'PROCESO_CREADO', proceso.id, None, {
                'nombre': proceso.nombre, 'apertura': proceso.fecha_apertura.isoformat(),
                'cierre': proceso.fecha_cierre.isoformat(), 'campos': list(proceso.campos),
            })
        return ok(a_dict_proceso(proceso, _prorrogas_dict(proceso, ahora()), ahora()), 'Proceso creado.', status=201)


class ProcesoView(APIView):
    """GET detalle; PATCH edita (borrador: todo; abierto: descripción/recordatorios)."""

    def get_permissions(self):
        codigos = (
            (GESTIONAR,) if self.request.method in ('PATCH', 'DELETE')
            else (GESTIONAR, PRORROGAR, VER_COBERTURA)
        )
        return [IsAuthenticated(), HasAnyPermission(*codigos)()]

    @extend_schema(tags=TAG, summary='Detalle del proceso', responses={200: ProcesoSerializer, 404: MensajeRespuestaSerializer})
    def get(self, request, proceso_id):
        proceso = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id))
        momento = ahora()
        return ok(a_dict_proceso(proceso, RepoProcesosActualizacionORM().listar_prorrogas(proceso.id), momento))

    @extend_schema(tags=TAG, summary='Editar el proceso', request=EditarProcesoSerializer,
                   responses={200: ProcesoSerializer, **ERRORES})
    def patch(self, request, proceso_id):
        datos = validar_entrada(EditarProcesoSerializer, request.data)
        cambios = dict(datos)
        if 'alcance' in cambios:
            cambios['alcance'] = AlcanceProceso.desde_dict(cambios['alcance'])
        with transaction.atomic():
            previo = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id))
            proceso = editar_proceso(
                RepoProcesosActualizacionORM(), RepoSeccionesORM(),
                proceso_id=str(proceso_id), cambios=cambios,
            )
            _auditar(request, 'PROCESO_EDITADO', proceso.id,
                     {'estado': previo.estado.value, 'campos': list(previo.campos)},
                     {'estado': proceso.estado.value, 'campos': list(proceso.campos)})
        momento = ahora()
        return ok(a_dict_proceso(proceso, RepoProcesosActualizacionORM().listar_prorrogas(proceso.id), momento),
                  'Proceso actualizado.')

    @extend_schema(tags=TAG, summary='Eliminar un proceso en BORRADOR', responses={200: None, **ERRORES})
    def delete(self, request, proceso_id):
        with transaction.atomic():
            previo = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id), bloquear=True)
            eliminar_proceso(RepoProcesosActualizacionORM(), proceso_id=str(proceso_id))
            _auditar(request, 'PROCESO_ELIMINADO', str(proceso_id),
                     {'nombre': previo.nombre, 'estado': previo.estado.value}, None)
        return ok({'eliminado': True}, 'Proceso eliminado.')


class AbrirProcesoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    @extend_schema(tags=TAG, summary='Abrir el proceso y habilitar a los trabajadores',
                   description='Materializa una solicitud HABILITADA por trabajador del alcance; no duplica.',
                   request=None, responses={200: ProcesoSerializer, **ERRORES})
    def post(self, request, proceso_id):
        with transaction.atomic():
            proceso, creadas, fusionadas = abrir_proceso(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), LectorAlcanceTrabajadoresORM(),
                PublicadorSenales(), proceso_id=str(proceso_id), actor=cedula_de_sesion(request), ahora=ahora(),
            )
            _auditar(request, 'PROCESO_ABIERTO', proceso.id, {'estado': 'BORRADOR'},
                     {'estado': proceso.estado.value, 'creadas': creadas, 'fusionadas': fusionadas,
                      'total_alcance': proceso.total_alcance})
        momento = ahora()
        return ok(a_dict_proceso(proceso, RepoProcesosActualizacionORM().listar_prorrogas(proceso.id), momento),
                  f'Proceso abierto: {creadas} ventana(s) creada(s) y {fusionadas} fusionada(s).')


class CerrarProcesoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    @extend_schema(tags=TAG, summary='Cerrar el proceso',
                   description='Las solicitudes sin enviar y sin prórroga vigente pasan a EXPIRADA.',
                   request=None, responses={200: ProcesoSerializer, **ERRORES})
    def post(self, request, proceso_id):
        with transaction.atomic():
            proceso, expiradas = cerrar_proceso(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
                proceso_id=str(proceso_id), actor=cedula_de_sesion(request), ahora=ahora(),
            )
            _auditar(request, 'PROCESO_CERRADO', proceso.id, {'estado': 'ABIERTO'},
                     {'estado': proceso.estado.value, 'expiradas': expiradas})
        momento = ahora()
        return ok(a_dict_proceso(proceso, RepoProcesosActualizacionORM().listar_prorrogas(proceso.id), momento),
                  f'Proceso cerrado. {expiradas} solicitud(es) vencida(s).')


class AnularProcesoView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    @extend_schema(
        tags=TAG, summary='Anular el proceso (cierre anticipado con motivo)',
        description='Conserva el historial. Las solicitudes pendientes pasan a EXPIRADA; las enviadas siguen su revisión.',
        request=AnularProcesoSerializer, responses={200: ProcesoSerializer, **ERRORES},
    )
    def post(self, request, proceso_id):
        datos = validar_entrada(AnularProcesoSerializer, request.data)
        with transaction.atomic():
            proceso, expiradas = anular_proceso(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
                proceso_id=str(proceso_id), motivo=datos['motivo'], actor=cedula_de_sesion(request), ahora=ahora(),
            )
            _auditar(request, 'PROCESO_ANULADO', proceso.id, {'estado': 'ABIERTO'},
                     {'estado': proceso.estado.value, 'expiradas': expiradas, 'motivo': proceso.motivo_anulacion})
        momento = ahora()
        return ok(a_dict_proceso(proceso, RepoProcesosActualizacionORM().listar_prorrogas(proceso.id), momento),
                  f'Proceso anulado. {expiradas} solicitud(es) vencida(s).')


class ProrrogasView(APIView):
    def get_permissions(self):
        codigos = (PRORROGAR, GESTIONAR) if self.request.method == 'POST' else (PRORROGAR, GESTIONAR, VER_COBERTURA)
        return [IsAuthenticated(), HasAnyPermission(*codigos)()]

    @extend_schema(tags=TAG, summary='Prórrogas del proceso', responses={200: ProrrogaProcesoSerializer(many=True)})
    def get(self, request, proceso_id):
        proceso = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id))
        momento = ahora()
        return ok([a_dict_prorroga(p, momento) for p in RepoProcesosActualizacionORM().listar_prorrogas(proceso.id)])

    @extend_schema(tags=TAG, summary='Conceder prórroga general o individual', request=ProrrogaSerializer,
                   responses={201: ProrrogaProcesoSerializer, **ERRORES})
    def post(self, request, proceso_id):
        datos = validar_entrada(ProrrogaSerializer, request.data)
        with transaction.atomic():
            prorroga = prorrogar_proceso(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
                proceso_id=str(proceso_id), nueva_fecha_limite=datos['nueva_fecha_limite'],
                motivo=datos['motivo'], actor=cedula_de_sesion(request), ahora=ahora(),
                cedula=datos.get('cedula') or None,
            )
            _auditar(request, 'PRORROGA_CONCEDIDA', str(proceso_id), None, {
                'general': prorroga.general, 'cedula': prorroga.cedula,
                'hasta': prorroga.nueva_fecha_limite.isoformat(), 'motivo': prorroga.motivo,
            })
        return ok(a_dict_prorroga(prorroga, ahora()), 'Prórroga concedida.', status=201)


class ParticipantesProcesoView(APIView):
    permission_classes = [IsAuthenticated, HasAnyPermission(PRORROGAR, GESTIONAR)]

    @extend_schema(
        tags=TAG, summary='Trabajadores del proceso para una prórroga individual',
        parameters=[
            OpenApiParameter('q', str, description='Cédula, nombres o apellidos.'),
            OpenApiParameter('limit', int, description='Por defecto 20, máximo 50.'),
        ],
        responses={200: ParticipanteProcesoSerializer(many=True), **ERRORES},
    )
    def get(self, request, proceso_id):
        datos = validar_entrada(FiltroParticipantesSerializer, request.query_params)
        filas = listar_participantes_prorroga(
            RepoProcesosActualizacionORM(), RepoSolicitudesORM(),
            proceso_id=str(proceso_id), texto=datos.get('q', ''),
            limite=datos.get('limit', 20), ahora=ahora(),
        )
        return ok(filas)


class ProrrogasLoteView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(PRORROGAR)]

    @extend_schema(
        tags=TAG, summary='Conceder prórroga individual a varios trabajadores',
        request=ProrrogasLoteSerializer, responses={201: ProrrogaProcesoSerializer(many=True), **ERRORES},
    )
    def post(self, request, proceso_id):
        datos = validar_entrada(ProrrogasLoteSerializer, request.data)
        with transaction.atomic():
            creadas = prorrogar_proceso_varias(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
                proceso_id=str(proceso_id), cedulas=datos['cedulas'],
                nueva_fecha_limite=datos['nueva_fecha_limite'], motivo=datos['motivo'],
                actor=cedula_de_sesion(request), ahora=ahora(),
            )
            _auditar(request, 'PRORROGA_CONCEDIDA', str(proceso_id), None, {
                'cedulas': list(dict.fromkeys(datos['cedulas'])),
                'hasta': datos['nueva_fecha_limite'].isoformat(), 'motivo': datos['motivo'],
            })
        return ok(
            [a_dict_prorroga(p, ahora()) for p in creadas],
            f'{len(creadas)} prórroga(s) concedida(s).', status=201,
        )


class ExtenderProrrogaView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(PRORROGAR)]

    @extend_schema(tags=TAG, summary='Extender una prórroga vigente', request=ExtenderProrrogaSerializer,
                   responses={200: ProrrogaProcesoSerializer, **ERRORES})
    def post(self, request, proceso_id, prorroga_id):
        datos = validar_entrada(ExtenderProrrogaSerializer, request.data)
        with transaction.atomic():
            prorroga = extender_prorroga(
                RepoProcesosActualizacionORM(), RepoSolicitudesORM(), PublicadorSenales(),
                proceso_id=str(proceso_id), prorroga_id=str(prorroga_id),
                nueva_fecha_limite=datos['nueva_fecha_limite'], motivo=datos['motivo'],
                actor=cedula_de_sesion(request), ahora=ahora(),
            )
            _auditar(request, 'PRORROGA_EXTENDIDA', str(proceso_id), None,
                     {'hasta': prorroga.nueva_fecha_limite.isoformat()})
        return ok(a_dict_prorroga(prorroga, ahora()), 'Prórroga extendida.')


class TrabajadoresAlcanceView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(GESTIONAR)]

    @extend_schema(
        tags=TAG, summary='Buscar trabajadores reales para el alcance',
        description='Filtra por cédula o nombre y por condición; solo devuelve cuentas existentes.',
        parameters=[
            OpenApiParameter('q', str, description='Cédula, nombres o apellidos.'),
            OpenApiParameter('condiciones', str, description='ACTIVO,PASIVO'),
            OpenApiParameter('cedulas', str, description='Cédulas ya seleccionadas para resolver sus nombres.'),
            OpenApiParameter('limit', int, description='Por defecto 20, máximo 50.'),
        ],
        responses={200: TrabajadorAlcanceSerializer(many=True), **ERRORES},
    )
    def get(self, request):
        datos = validar_entrada(FiltroTrabajadoresAlcanceSerializer, request.query_params)
        condiciones = tuple(
            parte.strip().upper()
            for parte in (datos.get('condiciones') or 'ACTIVO,PASIVO').split(',')
            if parte.strip()
        )
        cedulas = tuple(
            parte.strip() for parte in (datos.get('cedulas') or '').split(',') if parte.strip()
        )
        filas = LectorAlcanceTrabajadoresORM().buscar_trabajadores(
            texto=datos.get('q', ''), condiciones=condiciones,
            cedulas=cedulas, limite=datos.get('limit', 20),
        )
        return ok(filas)


class CoberturaView(APIView):
    permission_classes = [IsAuthenticated, HasAnyPermission(GESTIONAR, VER_COBERTURA)]

    @extend_schema(tags=TAG, summary='Cobertura del proceso', responses={200: CoberturaSerializer, **ERRORES})
    def get(self, request, proceso_id):
        proceso = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id))
        cobertura = RepoSolicitudesORM().cobertura_de_proceso(proceso.id)
        total = sum(cobertura['por_estado'].values())
        return ok({'total': total, **cobertura})


class CatalogoAlcanceView(APIView):
    permission_classes = [IsAuthenticated, HasAnyPermission(GESTIONAR, VER_COBERTURA)]

    @extend_schema(tags=TAG, summary='Unidades organizativas para el alcance')
    def get(self, request):
        return ok(LectorAlcanceTrabajadoresORM().catalogo_unidades())


class CoberturaExportView(APIView):
    """Descarga XLSX con resumen, desglose por dependencia y detalle con contacto."""

    permission_classes = [IsAuthenticated, HasAnyPermission(GESTIONAR, VER_COBERTURA)]

    @extend_schema(
        tags=TAG, summary='Exportar la cobertura del proceso (XLSX)',
        responses={(200, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'): None,
                   **ERRORES},
    )
    def get(self, request, proceso_id):
        proceso = obtener_proceso(RepoProcesosActualizacionORM(), str(proceso_id))
        repo = RepoSolicitudesORM()
        contenido = generar_cobertura_xlsx(
            proceso, repo.cobertura_de_proceso(proceso.id), repo.detalle_de_proceso(proceso.id),
        )
        _auditar(request, 'COBERTURA_EXPORTADA', proceso.id, None, {'formato': 'xlsx'})
        respuesta = HttpResponse(
            contenido,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        respuesta['Content-Disposition'] = f'attachment; filename="{nombre_archivo(proceso)}"'
        return respuesta

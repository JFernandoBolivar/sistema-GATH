"""Vistas de Captación (personal con permiso, token normal de empleado): alta del postulante y reposición de clave."""
import hashlib

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.postulacion.application.use_cases.bandeja import (
    construir_filtros,
    detalle_para_captacion,
    listar_bandeja,
)
from apps.postulacion.application.use_cases.captacion_ingreso import (
    PREFIJO_CLAVE_PDF_FIRMADO,
    PdfSubido,
    adjuntar_pdf_firmado,
    generar_punto_cuenta_captacion,
    obtener_pdf_firmado,
    registrar_aprobacion_captacion,
)
from apps.postulacion.application.use_cases.documentos_expediente import (
    documento_para_captacion,
    documentos_para_captacion,
)
from apps.postulacion.application.use_cases.enlace_activacion import enviar_enlace_activacion
from apps.postulacion.application.use_cases.captacion import registrar_contacto, transicionar_captacion
from apps.postulacion.application.use_cases.promocion import promover_postulante
from apps.postulacion.application.use_cases.reservas import (
    FiltrosVacantesEntrada,
    liberar_reserva,
    reservar_puesto,
    vacantes_del_expediente,
)
from apps.postulacion.application.use_cases.ventana2 import foto_de_expediente
from apps.postulacion.application.use_cases.lecturas_presentacion import (
    nombres_de_propuesta_expediente,
    resolver_nombres_historial,
)
from apps.postulacion.application.use_cases.credenciales import alta_postulante_con_credencial, emitir_credencial
from apps.postulacion.application.use_cases.psicofisico import (
    PREFIJO_CLAVE_INFORME,
    InformeSubido,
    consultar_psicofisico,
    informe_de,
    registrar_psicofisico,
)
from apps.postulacion.infrastructure.catalogos_ventana2_orm import CatalogosVentana2ORM
from apps.postulacion.infrastructure.documentos_expediente_orm import DocumentosExpedienteORM
from apps.postulacion.infrastructure.emisor_punto_cuenta import EmisorPuntoCuentaORM
from apps.postulacion.infrastructure.hasheador_django import HasheadorDjango
from apps.postulacion.infrastructure.promotor_empleado_orm import PromotorEmpleadoORM
from apps.postulacion.infrastructure.repositories.puestos_vacantes_orm import PuestosVacantesORM
from apps.postulacion.infrastructure.repositories.repo_periodos_orm import RepoPeriodosCaptacionORM
from apps.postulacion.infrastructure.repositories.repo_postulacion_orm import (
    BuscadorEmpleadosORM,
    CatalogoPropuestaORM,
    RepoPostulacionORM,
)
from apps.postulacion.domain.services.maquina_estados import P_ABRIR_EXPEDIENTE, P_REVISION_FINAL
from apps.postulacion.domain.value_objects.estados import EstadoExpediente
from apps.postulacion.presentation.permissions.postulante_permissions import (
    REGISTRAR_PSICOFISICO,
    VER_BANDEJA,
    permisos_captacion,
)
from apps.postulacion.presentation.serializers.postulacion_serializers import (
    AdjuntarPuntoCuentaFirmadoSerializer,
    AltaPostulanteRespuestaSerializer,
    AltaPostulanteSerializer,
    AprobacionCaptacionSerializer,
    BandejaRespuestaSerializer,
    ContactadoSerializer,
    CredencialEmitidaSerializer,
    EnlaceEnviadoSerializer,
    ExpedienteDetalleSerializer,
    FiltrosBandejaSerializer,
    FiltrosVacantesSerializer,
    LiberarReservaSerializer,
    PsicofisicoRespuestaSerializer,
    PsicofisicoSerializer,
    ReservaSerializer,
    TransicionSerializer,
    VacantesRespuestaSerializer,
)
from apps.postulacion.presentation.views._configuracion import configuracion
from apps.postulacion.presentation.views._comun import (
    PERMISOS_DE_CAPTACION,
    RUTA_BASE,
    ErroresConCodigoMixin,
    a_dict_contratacion,
    a_dict_credencial,
    a_dict_detalle_captacion,
    a_dict_enlace_enviado,
    a_dict_expediente_resumen,
    a_dict_fila_bandeja,
    a_dict_psicofisico,
    a_dict_puesto,
    a_dict_reserva,
    actor_de_captacion,
    ahora,
    auditar_captacion,
    quien_actua,
    sin_cache,
    validar_entrada,
)
from apps.postulacion.application.use_cases._comun import leer_horas_escalamiento_contacto
from core.domain.exceptions import NotFoundError, PermissionDeniedError
from core.domain.paginacion import Paginacion
from core.infrastructure.providers import obtener_notificador
from core.infrastructure.storage.seaweedfs_storage import SeaweedFSStorage
from core.infrastructure.storage.validacion_archivo import MAX_BYTES_DOCUMENTO, PDF, clave_segura, validar_archivo
from core.presentation.archivos import registrar_descarga, respuesta_archivo
from core.presentation.envelope import fail, ok
from core.presentation.permissions import HasAnyPermission, HasPermission
from core.presentation.schema import MensajeRespuestaSerializer

TAG = ['Postulación · Captación']
ERRORES = {
    400: MensajeRespuestaSerializer, 401: MensajeRespuestaSerializer, 403: MensajeRespuestaSerializer,
    404: MensajeRespuestaSerializer, 409: MensajeRespuestaSerializer,
}


def _cedula_del_analista(request) -> str:
    cedula = getattr(request.user, 'cedula_id', None)
    if not cedula:
        raise PermissionDeniedError("El usuario autenticado no tiene un expediente de trabajador asociado.")
    return str(cedula)


class AltaPostulanteView(ErroresConCodigoMixin, APIView):
    """`postulacion.crear_postulante`: crea el postulante con su expediente y emite la credencial (clave UNA vez)."""

    permission_classes = permisos_captacion()

    @extend_schema(
        tags=TAG, summary='Alta del postulante con su expediente y credencial de la Ventana 1',
        request=AltaPostulanteSerializer, responses={201: AltaPostulanteRespuestaSerializer, **ERRORES},
    )
    def post(self, request):
        datos = validar_entrada(AltaPostulanteSerializer, request.data)
        periodo = None
        if datos.get('periodo_id'):
            periodo = RepoPeriodosCaptacionORM().obtener_periodo(str(datos['periodo_id']))
            if periodo is None or not periodo.abierto:
                from core.domain.exceptions import ValidationError
                raise ValidationError("El período indicado no existe o no está abierto.", campo='periodo_id')
        alta = alta_postulante_con_credencial(
            RepoPostulacionORM(), BuscadorEmpleadosORM(), configuracion(), HasheadorDjango(),
            cedula=datos['cedula'], nombres=datos['nombres'], apellidos=datos['apellidos'],
            nacionalidad=datos.get('nacionalidad', 'V'),
            correo=datos.get('correo', ''), telefono_movil=datos.get('telefono_movil', ''),
            creado_por=_cedula_del_analista(request), ahora=ahora(), entrega=datos['entrega'],
            notificador=obtener_notificador() if datos['entrega'] == 'correo' else None,
            periodo_id=periodo.id if periodo else None,
            bloques_ventana1=periodo.bloques_ventana1 if periodo else None,
        )
        auditar_captacion(
            request, 'POSTULANTE_CREADO', alta.expediente.id,
            {'cedula': alta.postulante.cedula, 'numero': alta.expediente.numero, 'reingreso': alta.es_reingreso,
             'ventana': alta.emision.credencial.ventana, 'entrega': datos['entrega'],
             'vence_el': alta.emision.credencial.vence_el.isoformat()},
        )
        if alta.emision.enlace is not None:
            _auditar_envio_enlace(request, alta.expediente.id, alta.emision.enlace, 'alta')
        p = alta.postulante
        return sin_cache(ok(
            {
                'postulante': {
                    'id': p.id, 'cedula': p.cedula, 'nombres': p.nombres, 'apellidos': p.apellidos,
                    'correo': p.correo, 'telefono_movil': p.telefono_movil,
                },
                'expediente': a_dict_expediente_resumen(alta.expediente), 'es_reingreso': alta.es_reingreso,
                'credencial': a_dict_credencial(alta.emision),
            },
            (f'Postulante creado. Enviamos el enlace de acceso a {alta.emision.enlace.enviado_a}.'
             if alta.emision.enlace is not None else
             'Postulante creado. Entregue la contraseña temporal en persona: no se volverá a mostrar.'), status=201,
        ))


def _auditar_envio_enlace(request, expediente_id: str, enlace, origen: str) -> None:
    """Quién lo envió y a qué correo (enmascarado) y hasta cuándo sirve. NUNCA el token ni una contraseña."""
    auditar_captacion(
        request, 'ENLACE_ACTIVACION_ENVIADO', expediente_id,
        {'enviado_a': enlace.enviado_a, 'vence_el': enlace.enlace.vence_el.isoformat(), 'origen': origen},
    )


ESTADOS_CON_VENTANA_ABIERTA = frozenset({
    EstadoExpediente.PRE_REGISTRADO, EstadoExpediente.EN_CAPTURA, EstadoExpediente.EN_CORRECCION_DATOS,
    EstadoExpediente.CONSOLIDANDO,
})


class ReponerCredencialView(APIView):
    """`postulacion.crear_postulante`: nueva contraseña temporal; la anterior y las sesiones abiertas quedan invalidadas."""

    permission_classes = permisos_captacion()

    @extend_schema(
        tags=TAG, summary='Reponer la credencial (nueva contraseña temporal, una sola vez)', request=None,
        responses={200: CredencialEmitidaSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        # Solo tiene sentido con una ventana ABIERTA para el postulante: en revisión, en Presupuesto o en Dirección
        # General la credencial está suspendida a propósito y reponerla la reactivaría sin nada que completar.
        exp = RepoPostulacionORM().obtener_expediente(str(expediente_id))
        if exp is not None and exp.estado not in ESTADOS_CON_VENTANA_ABIERTA:
            return fail(
                'El postulante no tiene una ventana abierta en este estado: no hay credencial que reponer.',
                status=409, data={'codigo': 'SIN_VENTANA_ABIERTA'},
            )
        emision = emitir_credencial(
            RepoPostulacionORM(), HasheadorDjango(), expediente_id=str(expediente_id),
            emitida_por=_cedula_del_analista(request), ahora=ahora(),
        )
        auditar_captacion(
            request, 'CREDENCIAL_REPUESTA', emision.credencial.expediente_id,
            {'ventana': emision.credencial.ventana, 'vence_el': emision.credencial.vence_el.isoformat()},
        )
        return sin_cache(ok(
            a_dict_credencial(emision),
            'Credencial repuesta. Entregue la contraseña temporal en persona: no se volverá a mostrar.',
        ))


class EnviarEnlaceView(ErroresConCodigoMixin, APIView):
    """Mismo permiso que reponer la credencial: envía (o reenvía) al correo del postulante el enlace para crear su contraseña."""

    permission_classes = permisos_captacion()

    @extend_schema(
        tags=TAG, summary='Enviar (o reenviar) el enlace de activación al correo del postulante', request=None,
        description=(
            "Anula el enlace anterior y la contraseña temporal previa (y las sesiones abiertas). El correo sale tras confirmar "
            "y NUNCA lleva contraseña. Errores: 409 `SIN_VENTANA_ABIERTA` (estado sin ventana abierta) o `SIN_CORREO`."
        ),
        responses={200: EnlaceEnviadoSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        enlace = enviar_enlace_activacion(
            RepoPostulacionORM(), HasheadorDjango(), configuracion(), obtener_notificador(),
            expediente_id=str(expediente_id), enviado_por=_cedula_del_analista(request), ahora=ahora(),
        )
        _auditar_envio_enlace(request, str(expediente_id), enlace, 'reenvio')
        return sin_cache(ok(a_dict_enlace_enviado(enlace), f'Enlace enviado a {enlace.enviado_a}.'))


# ---------------------------------------------------------------------------------------------------------------
# Bandeja de Captación (D-7) y test psicofísico (D-8)
# ---------------------------------------------------------------------------------------------------------------
class _VistaBandeja(ErroresConCodigoMixin, APIView):
    """Base: empleado autenticado + código de permiso `postulacion.*`; los errores de dominio llevan `data.codigo`."""

    permiso: str = VER_BANDEJA

    def get_permissions(self):
        from rest_framework.permissions import IsAuthenticated
        return [IsAuthenticated(), HasPermission(self.permiso)()]


class BandejaView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='Bandeja de expedientes de Captación (paginada y filtrable)',
        parameters=[
            OpenApiParameter('estado', str, many=True, description='Uno o varios estados (repetido o separado por comas).'),
            OpenApiParameter('q', str, description='Cédula, nombre o número de expediente.'),
            OpenApiParameter('desde', OpenApiTypes.DATE, description='Último cambio desde (inclusive).'),
            OpenApiParameter('hasta', OpenApiTypes.DATE, description='Último cambio hasta (inclusive).'),
            OpenApiParameter('por_contactar', bool, description='Solo los expedientes con el contacto al postulante pendiente (pestaña «Por contactar»).'),
            OpenApiParameter('pagina', int), OpenApiParameter('page_size', int),
        ],
        description=(
            "Orden: primero los contactos con el postulante ATRASADOS (más de `captacion.horas_escalamiento_contacto` horas), "
            "luego los que esperan a Captación (ENVIADO_CAPTACION y EN_REVISION_FINAL) y luego por fecha del "
            "último cambio, el más antiguo primero. Cada fila trae `contacto_pendiente`, `contacto_pendiente_desde` y "
            "`contacto_atrasado`. Respuesta: `{resultados, total, pagina, tamano, total_paginas}`."
        ),
        responses={200: BandejaRespuestaSerializer, **ERRORES},
    )
    def get(self, request):
        params = request.query_params
        entrada = validar_entrada(FiltrosBandejaSerializer, {
            'estado': [e.strip() for valor in params.getlist('estado') for e in valor.split(',') if e.strip()],
            **{k: params[k] for k in ('q', 'desde', 'hasta', 'por_contactar') if k in params},
        })
        filtros = construir_filtros(
            entrada.get('estado'), entrada.get('q'), entrada.get('desde'), entrada.get('hasta'),
            por_contactar=entrada.get('por_contactar', False),
        )
        paginacion = Paginacion.desde_parametros(params)
        config, momento = configuracion(), ahora()
        filas, total = listar_bandeja(RepoPostulacionORM(), filtros, paginacion, config, momento)
        horas = leer_horas_escalamiento_contacto(config)
        return sin_cache(ok(paginacion.envolver([a_dict_fila_bandeja(f, horas, momento) for f in filas], total)))


def _detalle(request, expediente_id: str) -> dict:
    actor = actor_de_captacion(request)
    detalle = detalle_para_captacion(
        RepoPostulacionORM(), configuracion(), expediente_id=expediente_id, permisos=actor.permisos,
        catalogos=CatalogosVentana2ORM(), puestos=PuestosVacantesORM(),
    )
    nombres_actores = resolver_nombres_historial(
        detalle.base.transiciones, detalle.base.postulante, BuscadorEmpleadosORM(),
    )
    propuesta_nombres = nombres_de_propuesta_expediente(detalle.base.expediente, CatalogoPropuestaORM())
    return a_dict_detalle_captacion(
        detalle, nombres_actores=nombres_actores, propuesta_nombres=propuesta_nombres,
    )


class ExpedienteDetalleView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='Detalle del expediente: postulante, Ventana 1 y 2, foto, historial y acciones disponibles',
        description=(
            "`datos_ventana2` son los datos tal como los guardó el postulante (ids) y `datos_ventana2_legible` los mismos con el "
            "nombre de cada catálogo; `ventana2_faltantes` lista lo que aún falta; `foto.url` apunta a `expedientes/<id>/foto/` "
            "(con permiso, sin caché). `expediente` trae `contacto_pendiente`, `contacto_pendiente_desde` y `contacto_atrasado`. "
            "`acciones` sale de la máquina de estados y de los permisos de quien consulta: cada una trae `destino`, "
            "`etiqueta`, `requiere_motivo`, `requiere_propuesta` (cargo y oficina), `bloqueada` + `motivo_bloqueo` "
            "(guarda que hoy no se cumple, p. ej. psicofísico obligatorio) y `sugerida` (NO_APTO sugiere rechazar)."
        ),
        responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def get(self, request, expediente_id):
        return sin_cache(ok(_detalle(request, str(expediente_id))))


class TransicionView(ErroresConCodigoMixin, APIView):
    """Cualquier permiso de Captación abre la puerta; la máquina de estados decide con el permiso EXACTO de la transición."""

    permission_classes = [IsAuthenticated, HasAnyPermission(*PERMISOS_DE_CAPTACION)]

    @extend_schema(
        tags=TAG, summary='Aplicar una transición de Captación al expediente', request=TransicionSerializer,
        description=(
            "Destinos del flujo de Captación: EN_CORRECCION_DATOS (devolver con observaciones, motivo obligatorio), "
            "RECHAZADO_CAPTACION (motivo obligatorio), EN_PRESUPUESTO (abrir/reabrir: `datos` con cargo y oficina; "
            "exige psicofísico si el parámetro es obligatorio), CONSOLIDANDO (reabrir la Ventana 2 o observar "
            "faltantes; este último con motivo) y LISTO_PARA_ASIGNAR (conforme). Reabrir la Ventana 2 (CONSOLIDANDO) devuelve además "
            "`credencial` con la contraseña temporal NUEVA, una sola vez; el correo de cortesía nunca la lleva. Errores: `data.codigo` = "
            "TRANSICION_NO_PERMITIDA, EXPEDIENTE_FINAL, SIN_PERMISO, MOTIVO_OBLIGATORIO, PSICOFISICO_OBLIGATORIO, "
            "CARGO_Y_OFICINA_REQUERIDOS, PROPUESTA_INVALIDA, DESTINO_INVALIDO, NO_ENCONTRADO."
        ),
        responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(TransicionSerializer, request.data)
        exp, asiento, origen, emision = transicionar_captacion(
            RepoPostulacionORM(), configuracion(), CatalogoPropuestaORM(), obtener_notificador(),
            expediente_id=str(expediente_id), destino=datos['destino'], actor=actor_de_captacion(request),
            motivo=datos.get('motivo', ''), datos=datos.get('datos') or {}, ahora=ahora(), hasheador=HasheadorDjango(),
            entrega=datos['entrega'],
        )
        auditar_captacion(
            request, 'EXPEDIENTE_TRANSICION', exp.id,
            {'numero': exp.numero, 'origen': origen, 'destino': exp.estado.value, 'motivo': datos.get('motivo', '')},
        )
        detalle = _detalle(request, exp.id)
        if emision is None:
            return sin_cache(ok(detalle, f'Expediente pasado a {exp.estado.value}.'))
        # Reabrir la Ventana 2: la contraseña temporal nueva viaja UNA vez, aquí (igual que el alta y la reposición).
        auditar_captacion(
            request, 'CREDENCIAL_REPUESTA', exp.id,
            {'ventana': emision.credencial.ventana, 'vence_el': emision.credencial.vence_el.isoformat(), 'origen': 'reapertura',
             'entrega': datos['entrega']},
        )
        if emision.enlace is not None:
            _auditar_envio_enlace(request, exp.id, emision.enlace, 'reapertura')
            return sin_cache(ok(
                {**detalle, 'credencial': a_dict_credencial(emision)},
                f'Ventana 2 reabierta. Enviamos el enlace de acceso a {emision.enlace.enviado_a}.',
            ))
        return sin_cache(ok(
            {**detalle, 'credencial': a_dict_credencial(emision)},
            'Ventana 2 reabierta. Contacte al postulante y entréguele la contraseña temporal: no se volverá a mostrar.',
        ))


class PsicofisicoView(_VistaBandeja):
    """GET con `postulacion.ver_bandeja`; POST (multipart) con `postulacion.registrar_psicofisico`."""

    parser_classes = [MultiPartParser, FormParser]

    def get_permissions(self):
        self.permiso = REGISTRAR_PSICOFISICO if self.request.method == 'POST' else VER_BANDEJA
        return super().get_permissions()

    @extend_schema(
        tags=TAG, summary='Resultado psicofísico del expediente', responses={200: PsicofisicoRespuestaSerializer, **ERRORES},
    )
    def get(self, request, expediente_id):
        r = consultar_psicofisico(RepoPostulacionORM(), expediente_id=str(expediente_id))
        return sin_cache(ok(a_dict_psicofisico(r)))

    @extend_schema(
        tags=TAG, summary='Registrar (o corregir) el resultado psicofísico y su informe PDF opcional',
        request={'multipart/form-data': PsicofisicoSerializer}, responses={200: PsicofisicoRespuestaSerializer, **ERRORES},
        description=(
            "Uno por expediente: registrar de nuevo corrige el anterior (sin informe nuevo se conserva el que había). "
            "El informe es PDF de hasta 10 MB; se valida la firma real del archivo. Solo mientras el expediente no "
            "pasó a Presupuesto. NO_APTO no bloquea nada: sugiere rechazar."
        ),
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(PsicofisicoSerializer, request.data)
        informe = None
        archivo = datos.get('informe')
        if archivo is not None:
            contenido, tipo, extension = validar_archivo(archivo, (PDF,), MAX_BYTES_DOCUMENTO)
            informe = InformeSubido(contenido, tipo.mime, clave_segura(PREFIJO_CLAVE_INFORME, extension))
        exp, r, correccion = registrar_psicofisico(
            RepoPostulacionORM(), SeaweedFSStorage(), expediente_id=str(expediente_id),
            resultado=datos['resultado'], fecha_aplicacion=datos['fecha_aplicacion'],
            observaciones=datos.get('observaciones', ''), informe=informe,
            registrado_por=_cedula_del_analista(request), ahora=ahora(),
        )
        auditar_captacion(
            request, 'PSICOFISICO_REGISTRADO', exp.id,
            {'numero': exp.numero, 'resultado': r.resultado, 'fecha_aplicacion': r.fecha_aplicacion.isoformat(),
             'con_informe': r.tiene_informe, 'correccion': correccion},
        )
        return sin_cache(ok(a_dict_psicofisico(r), 'Resultado psicofísico registrado.'))


class InformePsicofisicoView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='Descargar el informe psicofísico (PDF, como adjunto)', responses={200: OpenApiTypes.BINARY, **ERRORES},
    )
    def get(self, request, expediente_id):
        r, numero = informe_de(RepoPostulacionORM(), expediente_id=str(expediente_id))
        respuesta = respuesta_archivo(
            SeaweedFSStorage(), r.informe_clave, cache='private, no-store', mime='application/pdf',
            request=request, recurso='informe_psicofisico', recurso_id=expediente_id,
        )
        respuesta['Content-Disposition'] = f'attachment; filename="informe-psicofisico-{numero}.pdf"'
        auditar_captacion(request, 'INFORME_PSICOFISICO_CONSULTADO', str(expediente_id), {'numero': numero})
        return respuesta


class ContactadoView(ErroresConCodigoMixin, APIView):
    """`postulacion.revision_final`: Captación registra que contactó al postulante (sin cambiar el estado)."""

    permission_classes = [IsAuthenticated, HasPermission(P_REVISION_FINAL)]

    @extend_schema(
        tags=TAG, summary='Registrar que Captación contactó al postulante (tarea «contactar»)', request=ContactadoSerializer,
        responses={200: ExpedienteDetalleSerializer, **ERRORES},
        description=(
            "Solo con el expediente en CONSOLIDANDO y el contacto pendiente (si no: 409 `CONTACTO_NO_PENDIENTE`). Queda en el "
            "historial (`datos_extra.tipo = CONTACTADO`, con la `nota` opcional) sin cambiar de estado, limpia "
            "`contacto_pendiente` y cierra el aviso CONTACTAR_POSTULANTE para todos."
        ),
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(ContactadoSerializer, request.data)
        exp = registrar_contacto(
            RepoPostulacionORM(), obtener_notificador(), expediente_id=str(expediente_id),
            actor=actor_de_captacion(request), nota=datos.get('nota', ''), ahora=ahora(),
        )
        auditar_captacion(request, 'POSTULANTE_CONTACTADO', exp.id, {'numero': exp.numero, 'con_nota': bool(datos.get('nota'))})
        return sin_cache(ok(_detalle(request, exp.id), 'Contacto con el postulante registrado.'))


class AsignarView(ErroresConCodigoMixin, APIView):
    """`postulacion.revision_final`: promoción atómica LISTO_PARA_ASIGNAR -> CONTRATADO."""

    permission_classes = [IsAuthenticated, HasPermission(P_REVISION_FINAL)]

    @extend_schema(
        tags=TAG, summary='Asignar el cargo: crea al trabajador, ocupa el puesto y cierra el expediente (atómico)', request=None,
        responses={200: OpenApiTypes.OBJECT, **ERRORES},
        description=(
            "Una sola transacción: revalida con datos reales (reserva de ESTE expediente, ACTIVA y vigente, puesto vacante; si no, "
            "409 `PUESTO_NO_DISPONIBLE` sin ningún cambio), crea el Employee (o reutiliza el existente en un reingreso), copia "
            "familiares, vivienda, salud y tallas, asigna el puesto con el movimiento INGRESO, crea la cuenta de acceso, marca la "
            "reserva CONSUMIDA y pasa el expediente a CONTRATADO. Si cualquier paso falla no queda nada a medias. Respuesta: "
            "`employee_id`, `cedula`, `es_reingreso`, `puesto`, `familiares_copiados`, `reserva` y `cuenta` (`creada`, `reactivada`, "
            "`motivo`, `correo`, `entrega`); nunca contraseñas. Errores: `data.codigo` = PUESTO_NO_DISPONIBLE, TRANSICION_NO_PERMITIDA, "
            "EXPEDIENTE_FINAL, SIN_PERMISO, EMPLEADO_ACTIVO, EMPLEADO_INVALIDO, FAMILIAR_INVALIDO, DATOS_INSUFICIENTES, USUARIO_SIN_CUENTA."
        ),
    )
    def post(self, request, expediente_id):
        resultado = promover_postulante(
            RepoPostulacionORM(), configuracion(), PuestosVacantesORM(), PromotorEmpleadoORM(), obtener_notificador(),
            expediente_id=str(expediente_id), actor=actor_de_captacion(request),
            usuario_id=quien_actua(request, BuscadorEmpleadosORM()).usuario_id, ahora=ahora(), documentos=DocumentosExpedienteORM(),
            tareas=RepoPeriodosCaptacionORM(), documentacion=RepoPeriodosCaptacionORM(),
        )
        p = resultado.promocion
        auditar_captacion(
            request, 'POSTULANTE_CONTRATADO', resultado.expediente.id,
            {'numero': resultado.expediente.numero, 'employee_id': p.employee_id, 'puesto_id': resultado.reserva.puesto_id,
             'puesto_codigo': p.puesto_codigo, 'reingreso': p.es_reingreso, 'cuenta_creada': p.cuenta.creada,
             'familiares': p.familiares_copiados},
        )
        return sin_cache(ok(a_dict_contratacion(resultado), 'Trabajador contratado: el cargo quedó asignado.'))


class FotoExpedienteView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='Foto de carnet del postulante (binario, sin caché)', responses={200: OpenApiTypes.BINARY, **ERRORES},
    )
    def get(self, request, expediente_id):
        clave, numero = foto_de_expediente(RepoPostulacionORM(), expediente_id=str(expediente_id))
        respuesta = respuesta_archivo(
            SeaweedFSStorage(), clave, cache='private, no-store',
            request=request, recurso='foto_postulante', recurso_id=expediente_id,
        )
        auditar_captacion(request, 'FOTO_EXPEDIENTE_CONSULTADA', str(expediente_id), {'numero': numero})
        return respuesta


class DocumentosExpedienteView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='Documentos del expediente con su estado y la evidencia de firma',
        description=(
            "Los documentos de la Ventana 2 (y, contratado el postulante, los de contratación) con `estado` (`pendiente_datos` | "
            "`listo_para_revisar` | `firmado` | `generado`), `faltan` y, si hay firma vigente, `firma` = fecha, IP enmascarada, huella "
            "sha256 y texto de conformidad. Mismo permiso de la bandeja (`postulacion.ver_bandeja`): son parte del expediente que "
            "Captación revisa; el PDF se descarga por `documentos/<codigo>/archivo/` con bitácora."
        ),
        responses={200: OpenApiTypes.OBJECT, **ERRORES},
    )
    def get(self, request, expediente_id):
        items = documentos_para_captacion(RepoPostulacionORM(), DocumentosExpedienteORM(), expediente_id=str(expediente_id))
        for it in items:
            it['archivo_url'] = f'{RUTA_BASE}/expedientes/{expediente_id}/documentos/{it["codigo"]}/archivo/'
        return sin_cache(ok(items))


class DocumentoExpedienteArchivoView(_VistaBandeja):
    @extend_schema(
        tags=TAG, summary='PDF de un documento del expediente (firmado, o la vista actual sin firmar)',
        responses={(200, 'application/pdf'): OpenApiTypes.BINARY, **ERRORES},
        description=(
            "Con firma vigente (o ya generado al contratar) sirve el PDF guardado por streaming y deja la descarga en la bitácora (H-3). "
            "Sin firma, genera la vista actual con los datos de hoy (cabecera `X-Documento-Firmado: no`); también queda auditada."
        ),
    )
    def get(self, request, expediente_id, codigo):
        resultado = documento_para_captacion(
            RepoPostulacionORM(), DocumentosExpedienteORM(), expediente_id=str(expediente_id), codigo=codigo,
        )
        if isinstance(resultado, bytes):
            registrar_descarga(request, 'documento_vista_actual', f'{expediente_id}:{codigo}')
            respuesta = HttpResponse(resultado, content_type='application/pdf')
            respuesta['Content-Disposition'] = f'inline; filename="{codigo}.pdf"'
            respuesta['Cache-Control'] = 'private, no-store'
            respuesta['X-Content-Type-Options'] = 'nosniff'
            respuesta['X-Documento-Firmado'] = 'no'
            return respuesta
        clave, documento_id = resultado
        respuesta = respuesta_archivo(
            SeaweedFSStorage(), clave, cache='private, no-store', mime='application/pdf',
            request=request, recurso='documento_expediente', recurso_id=documento_id,
        )
        respuesta['X-Documento-Firmado'] = 'si'
        return respuesta


def _descargar_pdf(request, clave: str, nombre: str, recurso: str, expediente_id):
    respuesta = respuesta_archivo(
        SeaweedFSStorage(), clave, cache='private, no-store', mime='application/pdf',
        request=request, recurso=recurso, recurso_id=expediente_id,
    )
    respuesta['Content-Disposition'] = f'attachment; filename="{nombre}"'
    return respuesta


class VacantesCaptacionView(ErroresConCodigoMixin, APIView):
    """`postulacion.abrir_expediente`: vacantes para el expediente gestionado desde Captación (M-1)."""

    permission_classes = [IsAuthenticated, HasPermission(P_ABRIR_EXPEDIENTE)]

    @extend_schema(
        tags=TAG, summary='Vacantes disponibles para el expediente (Captación)',
        parameters=[
            OpenApiParameter('cargo', int, description='Denominación de cargo.'),
            OpenApiParameter('cargo_especifico', int, description='Denominación específica del cargo.'),
            OpenApiParameter('tipo_nomina', int, description='Tipo de nómina.'),
            OpenApiParameter('oficina', int, description='Dirección general.'),
            OpenApiParameter('dependencia', int), OpenApiParameter('direccion_linea', int),
            OpenApiParameter('coordinacion', int), OpenApiParameter('q', str),
            OpenApiParameter('todas', bool, description='Ignora la propuesta del expediente en los grupos sin filtro explícito.'),
            OpenApiParameter('pagina', int), OpenApiParameter('page_size', int),
        ],
        responses={200: VacantesRespuestaSerializer, **ERRORES},
    )
    def get(self, request, expediente_id):
        params = request.query_params
        entrada = validar_entrada(FiltrosVacantesSerializer, params)
        paginacion = Paginacion.desde_parametros(params)
        r = vacantes_del_expediente(
            RepoPostulacionORM(), PuestosVacantesORM(), expediente_id=str(expediente_id),
            entrada=FiltrosVacantesEntrada(
                cargo_id=entrada.get('cargo'), cargo_especifico_id=entrada.get('cargo_especifico'),
                tipo_nomina_id=entrada.get('tipo_nomina'), dependencia_id=entrada.get('dependencia'),
                direccion_general_id=entrada.get('oficina'), direccion_linea_id=entrada.get('direccion_linea'),
                coordinacion_id=entrada.get('coordinacion'), texto=(entrada.get('q') or '').strip(),
                todas=bool(entrada.get('todas')),
            ),
            paginacion=paginacion, desde_captacion=True,
        )
        cuerpo = paginacion.envolver([
            {**a_dict_puesto(p), 'disponible': p.vacante and (r.reserva_propia is None or r.reserva_propia.puesto_id != p.id)}
            for p in r.puestos
        ], r.total)
        cuerpo['filtros'] = {
            'cargo': r.filtro.cargo_id, 'cargo_especifico': r.filtro.cargo_especifico_id,
            'tipo_nomina': r.filtro.tipo_nomina_id,
            'dependencia': r.filtro.dependencia_id, 'oficina': r.filtro.direccion_general_id,
            'direccion_linea': r.filtro.direccion_linea_id, 'coordinacion': r.filtro.coordinacion_id,
            'q': r.filtro.texto, 'de_propuesta': r.de_propuesta,
        }
        cuerpo['reserva'] = a_dict_reserva(r.reserva_propia)
        return sin_cache(ok(cuerpo))


class ReservaCaptacionView(ErroresConCodigoMixin, APIView):
    """`postulacion.abrir_expediente`: reservar puesto o liberarlo desde Captación (M-1)."""

    permission_classes = [IsAuthenticated, HasPermission(P_ABRIR_EXPEDIENTE)]

    @extend_schema(
        tags=TAG, summary='Reservar puesto para el expediente desde Captación (M-1)',
        request=ReservaSerializer, responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(ReservaSerializer, request.data)
        nueva, liberada = reservar_puesto(
            RepoPostulacionORM(), PuestosVacantesORM(), configuracion(), expediente_id=str(expediente_id),
            puesto_id=datos['puesto_id'], reservado_por=quien_actua(request, BuscadorEmpleadosORM()).cedula,
            motivo=datos.get('motivo', ''), ahora=ahora(),
            desde_captacion=True,
        )
        auditar_captacion(request, 'RESERVA_PUESTO_CAPTACION', str(expediente_id), {
            'puesto_id': nueva.puesto_id, 'vence_el': nueva.vence_el.isoformat(),
            'libera_puesto_id': liberada.puesto_id if liberada else None,
            'motivo': ' '.join(str(datos.get('motivo') or '').split())[:500],
        })
        return sin_cache(ok(_detalle(request, str(expediente_id)), 'Puesto reservado.'))

    @extend_schema(
        tags=TAG, summary='Liberar la reserva del expediente desde Captación (M-1)',
        request=LiberarReservaSerializer, responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def delete(self, request, expediente_id):
        datos = validar_entrada(LiberarReservaSerializer, request.data or {})
        liberada = liberar_reserva(
            RepoPostulacionORM(), expediente_id=str(expediente_id), motivo=datos.get('motivo', ''), ahora=ahora(),
            desde_captacion=True,
        )
        auditar_captacion(request, 'RESERVA_PUESTO_LIBERADA_CAPTACION', str(expediente_id), {
            'puesto_id': liberada.puesto_id, 'motivo': liberada.motivo_liberacion,
        })
        return sin_cache(ok(_detalle(request, str(expediente_id)), 'Reserva liberada.'))


class PuntoCuentaCaptacionView(ErroresConCodigoMixin, APIView):
    """
    POST con `postulacion.abrir_expediente`: genera el Punto de Cuenta de ingreso desde Captación (M-1).
    GET con `postulacion.abrir_expediente` o `postulacion.ver_bandeja`: descarga el PDF del Punto de Cuenta emitido.
    """

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(P_ABRIR_EXPEDIENTE)()]
        return [IsAuthenticated(), HasAnyPermission(P_ABRIR_EXPEDIENTE, VER_BANDEJA)()]

    @extend_schema(
        tags=TAG, summary='Generar el Punto de Cuenta de ingreso desde Captación (M-1)',
        request=None, responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        r = generar_punto_cuenta_captacion(
            RepoPostulacionORM(), PuestosVacantesORM(), EmisorPuntoCuentaORM(), configuracion(),
            expediente_id=str(expediente_id), quien=quien_actua(request, BuscadorEmpleadosORM()), ahora=ahora(),
            notificador=obtener_notificador(),
        )
        auditar_captacion(request, 'PUNTO_CUENTA_INGRESO_EMITIDO', str(expediente_id), {
            'punto_cuenta_id': r['punto_cuenta']['id'], 'numero': r['punto_cuenta']['numero'],
        })
        return sin_cache(ok(_detalle(request, str(expediente_id)), 'Punto de Cuenta de ingreso generado.'))

    @extend_schema(
        tags=TAG, summary='Descargar el PDF del Punto de Cuenta de ingreso emitido',
        responses={200: OpenApiTypes.BINARY, **ERRORES},
    )
    def get(self, request, expediente_id):
        repo = RepoPostulacionORM()
        exp = repo.obtener_expediente(str(expediente_id))
        if exp is None:
            raise NotFoundError("El expediente no existe.")
        punto = repo.obtener_punto_cuenta_ingreso(exp.id)
        if punto is None or not punto.pdf_clave:
            raise NotFoundError("El expediente no tiene Punto de Cuenta de ingreso emitido.")
        respuesta = _descargar_pdf(
            request, punto.pdf_clave, f'punto-cuenta-{punto.numero or exp.numero}.pdf', 'punto_cuenta', exp.id,
        )
        auditar_captacion(request, 'PUNTO_CUENTA_INGRESO_CONSULTADO', str(exp.id), {'numero': punto.numero})
        return respuesta


class AprobacionCaptacionView(ErroresConCodigoMixin, APIView):
    """`postulacion.abrir_expediente`: registrar aprobación firmada fuera del sistema (M-1)."""

    permission_classes = [IsAuthenticated, HasPermission(P_ABRIR_EXPEDIENTE)]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=TAG, summary='Registrar la aprobación firmada fuera del sistema (M-1)',
        request={'multipart/form-data': AprobacionCaptacionSerializer},
        responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(AprobacionCaptacionSerializer, request.data)
        pdf = None
        archivo = datos.get('pdf_firmado')
        if archivo is not None:
            contenido, tipo, extension = validar_archivo(archivo, (PDF,), MAX_BYTES_DOCUMENTO)
            sha = hashlib.sha256(contenido).hexdigest()
            pdf = PdfSubido(contenido, tipo.mime, clave_segura(PREFIJO_CLAVE_PDF_FIRMADO, extension), sha)
        exp, punto = registrar_aprobacion_captacion(
            RepoPostulacionORM(), configuracion(), SeaweedFSStorage(), expediente_id=str(expediente_id),
            fecha_firma=datos['fecha_firma'], quien=quien_actua(request, BuscadorEmpleadosORM()), pdf=pdf, ahora=ahora(),
            notificador=obtener_notificador(),
        )
        auditar_captacion(request, 'APROBACION_CAPTACION_REGISTRADA', exp.id, {
            'numero': exp.numero, 'fecha_firma': datos['fecha_firma'].isoformat(), 'con_pdf': bool(pdf),
        })
        return sin_cache(ok(_detalle(request, exp.id), 'Aprobación del ingreso registrada.'))


class PuntoCuentaFirmadoCaptacionView(ErroresConCodigoMixin, APIView):
    """
    POST con `postulacion.abrir_expediente`: adjuntar PDF firmado escaneado a posteriori (M-1).
    GET con `postulacion.abrir_expediente` o `postulacion.ver_bandeja`: descargar el PDF firmado escaneado.
    """

    parser_classes = [MultiPartParser, FormParser]

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission(P_ABRIR_EXPEDIENTE)()]
        return [IsAuthenticated(), HasAnyPermission(P_ABRIR_EXPEDIENTE, VER_BANDEJA)()]

    @extend_schema(
        tags=TAG, summary='Adjuntar el PDF firmado escaneado del Punto de Cuenta (M-1)',
        request={'multipart/form-data': AdjuntarPuntoCuentaFirmadoSerializer},
        responses={200: ExpedienteDetalleSerializer, **ERRORES},
    )
    def post(self, request, expediente_id):
        datos = validar_entrada(AdjuntarPuntoCuentaFirmadoSerializer, request.data)
        archivo = datos['pdf_firmado']
        contenido, tipo, extension = validar_archivo(archivo, (PDF,), MAX_BYTES_DOCUMENTO)
        sha = hashlib.sha256(contenido).hexdigest()
        pdf = PdfSubido(contenido, tipo.mime, clave_segura(PREFIJO_CLAVE_PDF_FIRMADO, extension), sha)
        punto = adjuntar_pdf_firmado(
            RepoPostulacionORM(), SeaweedFSStorage(), expediente_id=str(expediente_id),
            pdf=pdf, ahora=ahora(),
        )
        auditar_captacion(request, 'PDF_FIRMADO_ADJUNTADO', str(expediente_id), {
            'numero': punto.numero, 'tamano': punto.pdf_firmado_tamano,
        })
        return sin_cache(ok(_detalle(request, str(expediente_id)), 'PDF firmado adjuntado con éxito.'))

    @extend_schema(
        tags=TAG, summary='Descargar el PDF firmado escaneado del Punto de Cuenta (M-1)',
        responses={200: OpenApiTypes.BINARY, **ERRORES},
    )
    def get(self, request, expediente_id):
        punto, numero = obtener_pdf_firmado(RepoPostulacionORM(), expediente_id=str(expediente_id))
        respuesta = _descargar_pdf(
            request, punto.pdf_firmado_clave, f'punto-cuenta-firmado-{numero}.pdf',
            'punto_cuenta_firmado', expediente_id,
        )
        auditar_captacion(request, 'PDF_FIRMADO_CONSULTADO', str(expediente_id), {'numero': punto.numero})
        return respuesta

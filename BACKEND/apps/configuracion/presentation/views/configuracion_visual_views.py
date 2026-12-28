"""
Vistas delgadas de Configuración Visual (Reglas B4, B7) — HU 0009.

GET: cualquier usuario autenticado (lo consumen otros módulos/PDFs para
pintar el cintillo). PUT y subida de logos: permiso `configuracion.editar`.
"""
import io
import logging
import uuid

from PIL import Image, UnidentifiedImageError

from django.http import HttpResponse
from django.urls import reverse
from drf_spectacular.types import OpenApiTypes
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema

from core.infrastructure.storage.validacion_archivo import (
    MAX_BYTES_IMAGEN,
    TIPOS_IMAGEN,
    clave_segura,
    validar_archivo,
)
from core.presentation.archivos import respuesta_archivo
from core.presentation.audit import origen_de_peticion, registrar_auditoria
from core.presentation.envelope import fail, ok
from core.presentation.permissions import HasPermission
from core.presentation.schema import MensajeRespuestaSerializer
from core.infrastructure.storage.seaweedfs_storage import SeaweedFSStorage
from core.infrastructure.pdf.pdf_components import ruta_asset

from apps.configuracion.application.use_cases.versiones_imagen_cintillo import (
    listar_versiones_imagen,
    obtener_version_imagen,
    registrar_version_imagen,
    restablecer_imagen,
    restaurar_version_imagen,
)
from apps.configuracion.domain.entities.version_imagen_cintillo import (
    ACCION_IMAGEN_RESTABLECIDA,
    ACCION_IMAGEN_RESTAURADA,
    ACCION_IMAGEN_SUBIDA,
    RECURSO_IMAGEN_CINTILLO,
)
from apps.configuracion.domain.parametros import MODULO_AUDITORIA
from apps.configuracion.infrastructure.models.configuracion_visual_model import TEXTOS_WEB_DEFECTO
from core.domain.exceptions import ValidationError
from apps.configuracion.infrastructure.repositories.repo_versiones_imagen_cintillo_orm import (
    RepoVersionesImagenCintilloORM,
)
from apps.configuracion.infrastructure.serializers.version_imagen_cintillo_serializers import (
    VersionImagenCintilloSerializer,
)
from apps.configuracion.application.use_cases.actualizar_configuracion_visual import actualizar_configuracion_visual
from apps.configuracion.application.use_cases.guardar_logo_configuracion import CAMPOS_LOGO
from apps.configuracion.application.use_cases.obtener_configuracion_visual import obtener_configuracion_visual
from apps.configuracion.infrastructure.repositories.repo_configuracion_visual_orm import RepoConfiguracionVisualORM
from apps.configuracion.infrastructure.serializers.configuracion_visual_escritura_serializers import (
    ConfiguracionVisualActualizarSerializer,
)
from apps.configuracion.infrastructure.serializers.configuracion_visual_lectura_serializers import (
    ConfiguracionVisualSerializer,
)

logger = logging.getLogger(__name__)

# Clave en SeaweedFS -> nombre de campo del modelo (mismo prefijo "configuracion/" para
# todos, un logo distinto por campo).
_CAMPO_POR_SLUG = {
    'logo-principal': 'logo_principal_clave',
    'logo-secundario': 'logo_secundario_clave',
    'cintillo-pie': 'cintillo_pie_clave',
    'logo-sistema': 'logo_sistema_clave',
    'logo-login': 'logo_login_clave',
    'fondo-login': 'fondo_login_clave',
    'fondo-dashboard': 'fondo_dashboard_clave',
    'favicon': 'favicon_clave',
    'modulo-admin': 'modulo_admin_clave',
    'modulo-trabajadores': 'modulo_trabajadores_clave',
    'modulo-carnetizacion': 'modulo_carnetizacion_clave',
    'modulo-autogestion': 'modulo_autogestion_clave',
}
# Slugs de identidad del sistema web: se sirven sin sesión porque alimentan el
# login y el shell público. Los 3 de PDF siguen siendo privados.
_SLUGS_PUBLICOS = (
    'logo-sistema', 'logo-login', 'fondo-login', 'fondo-dashboard',
    'favicon', 'modulo-admin', 'modulo-trabajadores', 'modulo-carnetizacion',
    'modulo-autogestion',
)
# Dimensiones/relación de aspecto mínimas y máximas por uso (ancho, alto, ratio mín, ratio máx).
_DIMENSIONES_WEB = {
    'logo-sistema': (48, 24, 0.5, 6.0, 'logo del sistema'),
    'logo-login': (64, 64, 0.2, 5.0, 'logo del login'),
    'fondo-login': (800, 500, 1.0, 3.0, 'fondo del login'),
    'fondo-dashboard': (1000, 500, 1.0, 3.5, 'fondo del dashboard'),
    'favicon': (64, 64, 0.9, 1.1, 'favicon'),
    'modulo-admin': (200, 150, 0.5, 2.5, 'imagen de Administración del sistema'),
    'modulo-trabajadores': (200, 150, 0.5, 2.5, 'imagen de Gestión de Trabajadores'),
    'modulo-carnetizacion': (200, 150, 0.5, 2.5, 'imagen de Carnetización'),
    'modulo-autogestion': (200, 150, 0.5, 2.5, 'imagen de Autogestión'),
}


def _validar_dimensiones(campo: str, contenido: bytes) -> None:
    regla = _DIMENSIONES_WEB.get(campo)
    if not regla:
        return
    ancho_min, alto_min, ratio_min, ratio_max, etiqueta = regla
    try:
        with Image.open(io.BytesIO(contenido)) as imagen:
            imagen.verify()
        with Image.open(io.BytesIO(contenido)) as imagen:
            ancho, alto = imagen.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError('La imagen está dañada o no se puede leer.') from exc
    if ancho < ancho_min or alto < alto_min:
        raise ValidationError(
            f'Las dimensiones mínimas para el {etiqueta} son {ancho_min}x{alto_min} px (recibida {ancho}x{alto}).'
        )
    ratio = ancho / alto if alto else 0
    if ratio < ratio_min or ratio > ratio_max:
        raise ValidationError(
            f'La proporción de la {etiqueta} no es adecuada ({ancho}x{alto} px). '
            f'Use una relación de aspecto entre {ratio_min}:1 y {ratio_max}:1.'
        )


# Assets institucionales que usa el PDF cuando no hay una imagen cargada.
# La vista previa muestra los mismos para no inventar un diseño distinto.
_ASSET_PREDETERMINADO = {
    'logo-principal': 'logo01.png',
    'logo-secundario': 'logo02.png',
    'cintillo-pie': 'cintillo2.png',
}


def _url_logo(slug: str, clave: str | None) -> str | None:
    """Ruta de la API que sirve la imagen (autenticada, por Django); `None` si
    no hay imagen cargada. Nunca se entrega al navegador una URL de SeaweedFS
    (su host pertenece a la red interna de Docker)."""
    if not clave:
        return None
    return reverse('configuracion:configuracion_visual_logo', kwargs={'campo': slug})


def _url_logo_predeterminado(slug: str) -> str:
    return reverse(
        'configuracion:configuracion_visual_logo_predeterminado', kwargs={'campo': slug},
    )


def _url_publica(slug: str, clave: str | None) -> str | None:
    if not clave:
        return None
    return reverse('configuracion:identidad_archivo_publico', kwargs={'campo': slug})


def _dto_con_urls(dto) -> dict:
    return {
        **dto.__dict__,
        'textos_web': {**TEXTOS_WEB_DEFECTO, **(dto.textos_web or {})},
        'logo_principal_url': _url_logo('logo-principal', dto.logo_principal_clave),
        'logo_secundario_url': _url_logo('logo-secundario', dto.logo_secundario_clave),
        'cintillo_pie_url': _url_logo('cintillo-pie', dto.cintillo_pie_clave),
        'logo_principal_predeterminado_url': _url_logo_predeterminado('logo-principal'),
        'logo_secundario_predeterminado_url': _url_logo_predeterminado('logo-secundario'),
        'cintillo_pie_predeterminado_url': _url_logo_predeterminado('cintillo-pie'),
        'logo_sistema_url': _url_logo('logo-sistema', dto.logo_sistema_clave),
        'logo_login_url': _url_logo('logo-login', dto.logo_login_clave),
        'fondo_login_url': _url_logo('fondo-login', dto.fondo_login_clave),
        'fondo_dashboard_url': _url_logo('fondo-dashboard', dto.fondo_dashboard_clave),
        'favicon_url': _url_logo('favicon', dto.favicon_clave),
        'modulo_admin_url': _url_logo('modulo-admin', dto.modulo_admin_clave),
        'modulo_trabajadores_url': _url_logo('modulo-trabajadores', dto.modulo_trabajadores_clave),
        'modulo_carnetizacion_url': _url_logo('modulo-carnetizacion', dto.modulo_carnetizacion_clave),
        'modulo_autogestion_url': _url_logo('modulo-autogestion', dto.modulo_autogestion_clave),
        'logo_sistema_clave': dto.logo_sistema_clave,
        'logo_login_clave': dto.logo_login_clave,
        'fondo_login_clave': dto.fondo_login_clave,
        'fondo_dashboard_clave': dto.fondo_dashboard_clave,
        'favicon_clave': dto.favicon_clave,
        'modulo_admin_clave': dto.modulo_admin_clave,
        'modulo_trabajadores_clave': dto.modulo_trabajadores_clave,
        'modulo_carnetizacion_clave': dto.modulo_carnetizacion_clave,
        'modulo_autogestion_clave': dto.modulo_autogestion_clave,
    }


class ConfiguracionVisualView(APIView):
    """GET/PUT /api/v1/configuracion/visual/"""

    def get_permissions(self):
        if self.request.method == 'PUT':
            return [IsAuthenticated(), HasPermission('configuracion.editar')()]
        return [IsAuthenticated()]

    @extend_schema(tags=['Configuración'], summary='Obtener la configuración visual activa',
                   responses={200: ConfiguracionVisualSerializer})
    def get(self, request):
        dto = obtener_configuracion_visual(RepoConfiguracionVisualORM())
        return ok(ConfiguracionVisualSerializer(_dto_con_urls(dto)).data)

    @extend_schema(tags=['Configuración'], summary='Actualizar la configuración visual',
                   request=ConfiguracionVisualActualizarSerializer,
                   responses={200: ConfiguracionVisualSerializer, 400: MensajeRespuestaSerializer})
    def put(self, request):
        serializer = ConfiguracionVisualActualizarSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        previa = obtener_configuracion_visual(RepoConfiguracionVisualORM())
        dto = actualizar_configuracion_visual(
            RepoConfiguracionVisualORM(), serializer.validated_data, usuario_id=request.user.pk,
        )
        registrar_auditoria(
            trace_id=_trace(request), accion='configuracion.visual_actualizada', modulo=MODULO_AUDITORIA,
            recurso_tipo=RECURSO_IMAGEN_CINTILLO, recurso_id='configuracion_visual',
            estado_previo={'tipo_cintillo': previa.tipo_cintillo, 'textos_web': previa.textos_web},
            estado_nuevo={'tipo_cintillo': dto.tipo_cintillo, 'textos_web': dto.textos_web},
            **_actor(request), **origen_de_peticion(request),
        )
        return ok(ConfiguracionVisualSerializer(_dto_con_urls(dto)).data, 'Configuración visual actualizada correctamente.')


class ConfiguracionVisualLogoView(APIView):
    """
    GET  /api/v1/configuracion/visual/logo/<slug:campo>/ — sirve la imagen (autenticado).
    POST /api/v1/configuracion/visual/logo/<slug:campo>/ — multipart, campo "file".
    """

    def initialize_request(self, request, *args, **kwargs):
        self._asset_publico = request.method == 'GET' and kwargs.get('campo') in _SLUGS_PUBLICOS
        return super().initialize_request(request, *args, **kwargs)

    def get_authenticators(self):
        # Sin autenticación para los assets públicos: una cookie vencida no
        # debe impedir que se pinte el logo en el login.
        if getattr(self, '_asset_publico', False):
            return []
        return super().get_authenticators()

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), HasPermission('configuracion.editar')()]
        # Los assets de la identidad web deben verse también en el login; los
        # logos de PDF siguen exigiendo sesión.
        if self.request.method == 'GET' and self.kwargs.get('campo') in _SLUGS_PUBLICOS:
            return []
        return [IsAuthenticated()]

    @extend_schema(tags=['Configuración'], summary='Obtener una imagen del cintillo (binario)',
                   responses={200: OpenApiTypes.BINARY, 404: MensajeRespuestaSerializer})
    def get(self, request, campo: str):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        dto = obtener_configuracion_visual(RepoConfiguracionVisualORM())
        clave = getattr(dto, nombre_campo)
        if not clave:
            return fail("La imagen no está cargada.", status=404)
        cache = 'public, max-age=300' if campo in _SLUGS_PUBLICOS else 'private, no-cache'
        return respuesta_archivo(SeaweedFSStorage(), clave, cache=cache)

    @extend_schema(tags=['Configuración'], summary='Subir una imagen del cintillo (logo principal/secundario o pie)',
                   responses={200: ConfiguracionVisualSerializer, 400: MensajeRespuestaSerializer})
    def post(self, request, campo: str):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None or nombre_campo not in CAMPOS_LOGO:
            return fail(f"Imagen inválida: {campo}. Use uno de {list(_CAMPO_POR_SLUG)}.", status=400)

        archivo = request.FILES.get('file')
        if not archivo:
            return fail('No se proporcionó ningún archivo.', status=400)

        contenido, tipo, ext = validar_archivo(archivo, TIPOS_IMAGEN, MAX_BYTES_IMAGEN)
        _validar_dimensiones(campo, contenido)
        clave = clave_segura(f"configuracion/{campo}", ext)
        SeaweedFSStorage().subir(clave, contenido, tipo.mime)

        # No se borra la imagen anterior: queda en el histórico (últimas 5 por imagen).
        dto, version, descartadas = registrar_version_imagen(
            RepoConfiguracionVisualORM(), RepoVersionesImagenCintilloORM(),
            nombre_campo, clave, tipo.mime, len(contenido),
            usuario_id=request.user.pk, usuario_cedula=_cedula(request),
        )
        _borrar_archivos(descartadas)
        registrar_auditoria(
            trace_id=_trace(request), accion=ACCION_IMAGEN_SUBIDA, modulo=MODULO_AUDITORIA,
            recurso_tipo=RECURSO_IMAGEN_CINTILLO, recurso_id=nombre_campo,
            estado_nuevo={'version_id': version.id, 'clave': clave, 'mime': tipo.mime, 'tamano': len(contenido)},
            **_actor(request), **origen_de_peticion(request),
        )
        return ok(ConfiguracionVisualSerializer(_dto_con_urls(dto)).data, 'Imagen actualizada correctamente.')


class ConfiguracionVisualLogoRestablecerView(APIView):
    """POST /api/v1/configuracion/visual/logo/<slug:campo>/restablecer/

    Quita la imagen personalizada y vuelve al asset de respaldo del sistema.
    """
    permission_classes = [IsAuthenticated, HasPermission('configuracion.editar')]

    @extend_schema(tags=['Configuración'], summary='Restablecer una imagen al valor predeterminado',
                   request=None, responses={200: ConfiguracionVisualSerializer, 400: MensajeRespuestaSerializer})
    def post(self, request, campo: str):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None or nombre_campo not in CAMPOS_LOGO:
            return fail(f"Imagen inválida: {campo}.", status=400)
        dto, previa = restablecer_imagen(
            RepoConfiguracionVisualORM(), RepoVersionesImagenCintilloORM(),
            nombre_campo, usuario_id=request.user.pk,
        )
        registrar_auditoria(
            trace_id=_trace(request), accion=ACCION_IMAGEN_RESTABLECIDA, modulo=MODULO_AUDITORIA,
            recurso_tipo=RECURSO_IMAGEN_CINTILLO, recurso_id=nombre_campo,
            estado_previo={'version_id': previa.id if previa else None, 'clave': previa.clave if previa else None},
            estado_nuevo={'clave': None},
            **_actor(request), **origen_de_peticion(request),
        )
        return ok(ConfiguracionVisualSerializer(_dto_con_urls(dto)).data, 'Imagen restablecida al valor predeterminado.')


class IdentidadPublicaView(APIView):
    """GET /api/v1/configuracion/identidad-publica/ — sin sesión.

    Devuelve solo los textos e imágenes que se muestran en el login y el shell.
    """
    permission_classes = []
    authentication_classes = []

    @extend_schema(tags=['Configuración'], summary='Identidad pública del sistema web',
                   responses={200: dict})
    def get(self, request):
        dto = obtener_configuracion_visual(RepoConfiguracionVisualORM())
        imagenes = {
            'logo_sistema_url': _url_publica('logo-sistema', dto.logo_sistema_clave),
            'logo_login_url': _url_publica('logo-login', dto.logo_login_clave),
            'fondo_login_url': _url_publica('fondo-login', dto.fondo_login_clave),
            'fondo_dashboard_url': _url_publica('fondo-dashboard', dto.fondo_dashboard_clave),
            'favicon_url': _url_publica('favicon', dto.favicon_clave),
            'modulo_admin_url': _url_publica('modulo-admin', dto.modulo_admin_clave),
            'modulo_trabajadores_url': _url_publica('modulo-trabajadores', dto.modulo_trabajadores_clave),
            'modulo_carnetizacion_url': _url_publica('modulo-carnetizacion', dto.modulo_carnetizacion_clave),
            'modulo_autogestion_url': _url_publica('modulo-autogestion', dto.modulo_autogestion_clave),
        }
        return ok({
            'textos_web': {**TEXTOS_WEB_DEFECTO, **(dto.textos_web or {})},
            'imagenes': imagenes,
            'actualizado_en': dto.actualizado_en,
        })


class IdentidadArchivoPublicoView(APIView):
    """GET /api/v1/configuracion/identidad/archivo/<slug:campo>/ — sin sesión."""
    permission_classes = []
    authentication_classes = []

    @extend_schema(tags=['Configuración'], summary='Imagen pública de la identidad del sistema',
                   responses={200: OpenApiTypes.BINARY, 404: MensajeRespuestaSerializer})
    def get(self, request, campo: str):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if campo not in _SLUGS_PUBLICOS or nombre_campo is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        dto = obtener_configuracion_visual(RepoConfiguracionVisualORM())
        clave = getattr(dto, nombre_campo)
        if not clave:
            return fail("La imagen no está cargada.", status=404)
        return respuesta_archivo(SeaweedFSStorage(), clave, cache='public, max-age=300')


class ConfiguracionVisualLogoPredeterminadoView(APIView):
    """GET /api/v1/configuracion/visual/logo/<slug:campo>/predeterminado/

    Sirve el asset institucional de respaldo que ya usan los PDF cuando no hay
    una imagen cargada. Así la vista previa muestra el logo vigente del sistema
    y no un marcador vacío. Requiere sesión, igual que el resto del cintillo.
    """

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Configuración'], summary='Obtener el asset de respaldo de una imagen del cintillo',
        responses={200: OpenApiTypes.BINARY, 404: MensajeRespuestaSerializer},
    )
    def get(self, request, campo: str):
        nombre = _ASSET_PREDETERMINADO.get(campo)
        if nombre is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        ruta = ruta_asset(nombre)
        if not ruta:
            return fail("No hay una imagen de respaldo disponible.", status=404)
        with open(ruta, 'rb') as archivo:
            contenido = archivo.read()
        respuesta = HttpResponse(contenido, content_type='image/png')
        respuesta['X-Content-Type-Options'] = 'nosniff'
        respuesta['Cache-Control'] = 'private, max-age=3600'
        return respuesta


def _trace(request) -> str:
    return getattr(request, 'trace_id', None) or uuid.uuid4().hex


def _cedula(request) -> str:
    return str(getattr(request.user, 'cedula_id', '') or '')


def _actor(request) -> dict:
    user = request.user
    return {
        'actor_id': getattr(user, 'pk', None),
        'actor_cedula': _cedula(request),
        'actor_rol': str(getattr(getattr(user, 'rol', None), 'nombre_rol', '') or ''),
    }


def _borrar_archivos(claves: list[str]) -> None:
    for clave in claves:
        try:
            SeaweedFSStorage().eliminar(clave)
        except Exception:  # noqa: BLE001 - un archivo huérfano no debe tumbar la subida
            logger.warning('No se pudo borrar del almacenamiento la versión descartada %s.', clave)


def _url_version(slug: str, version_id: str) -> str:
    return reverse('configuracion:configuracion_visual_version', kwargs={'campo': slug, 'version_id': version_id})


def _version_con_url(slug: str, version) -> dict:
    return {**version.__dict__, 'url': _url_version(slug, version.id)}


class ConfiguracionVisualVersionesView(APIView):
    """GET /api/v1/configuracion/visual/logo/<slug:campo>/versiones/ - histórico (más reciente primero)."""
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Configuración'], summary='Versiones de una imagen del cintillo',
                   responses={200: VersionImagenCintilloSerializer(many=True), 400: MensajeRespuestaSerializer})
    def get(self, request, campo: str):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        versiones = listar_versiones_imagen(RepoVersionesImagenCintilloORM(), nombre_campo)
        return ok(VersionImagenCintilloSerializer([_version_con_url(campo, v) for v in versiones], many=True).data)


class ConfiguracionVisualVersionView(APIView):
    """GET /api/v1/configuracion/visual/logo/<slug:campo>/versiones/<uuid:version_id>/ - miniatura (binario, autenticado)."""
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Configuración'], summary='Obtener una versión de imagen del cintillo (binario)',
                   responses={200: OpenApiTypes.BINARY, 404: MensajeRespuestaSerializer})
    def get(self, request, campo: str, version_id):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        version = obtener_version_imagen(RepoVersionesImagenCintilloORM(), nombre_campo, str(version_id))
        return respuesta_archivo(SeaweedFSStorage(), version.clave, cache='private, max-age=300', mime=version.mime)


class ConfiguracionVisualVersionRestaurarView(APIView):
    """POST /api/v1/configuracion/visual/logo/<slug:campo>/versiones/<uuid:version_id>/restaurar/"""
    permission_classes = [IsAuthenticated, HasPermission('configuracion.editar')]

    @extend_schema(tags=['Configuración'], summary='Restaurar una versión anterior de una imagen del cintillo',
                   request=None, responses={200: ConfiguracionVisualSerializer, 400: MensajeRespuestaSerializer})
    def post(self, request, campo: str, version_id):
        nombre_campo = _CAMPO_POR_SLUG.get(campo)
        if nombre_campo is None:
            return fail(f"Imagen inválida: {campo}.", status=400)
        dto, version, previa = restaurar_version_imagen(
            RepoConfiguracionVisualORM(), RepoVersionesImagenCintilloORM(),
            nombre_campo, str(version_id), usuario_id=request.user.pk,
        )
        registrar_auditoria(
            trace_id=_trace(request), accion=ACCION_IMAGEN_RESTAURADA, modulo=MODULO_AUDITORIA,
            recurso_tipo=RECURSO_IMAGEN_CINTILLO, recurso_id=nombre_campo,
            estado_previo={'version_id': previa.id if previa else None, 'clave': previa.clave if previa else None},
            estado_nuevo={'version_id': version.id, 'clave': version.clave},
            **_actor(request), **origen_de_peticion(request),
        )
        return ok(ConfiguracionVisualSerializer(_dto_con_urls(dto)).data, 'Imagen restaurada correctamente.')

"""Identidad visual del sistema web: API pública, textos validados, imágenes y restablecer."""
import io
from unittest.mock import MagicMock, patch

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.configuracion.infrastructure.models.configuracion_visual_model import ConfiguracionVisualModel
from apps.configuracion.infrastructure.repositories.repo_configuracion_visual_orm import RepoConfiguracionVisualORM
from core.infrastructure.models.auditoria import AuditoriaLog

pytestmark = pytest.mark.django_db

PUBLICA = '/api/v1/configuracion/identidad-publica/'
VISUAL = '/api/v1/configuracion/visual/'


class Usuario:
    is_authenticated = True
    is_active = True

    def __init__(self, permisos, pk=1, cedula='V12345678'):
        self.pk = self.id = pk
        self.cedula_id = cedula
        self.rol = type('Rol', (), {'nombre_rol': 'ADMINISTRADOR'})()
        self._permisos = set(permisos)

    def tiene_permiso(self, codigo):
        return codigo in self._permisos


def cliente(*permisos):
    api = APIClient()
    api.force_authenticate(user=Usuario(permisos))
    return api


def imagen_png(ancho=300, alto=150):
    buf = io.BytesIO()
    Image.new('RGB', (ancho, alto), (10, 80, 160)).save(buf, format='PNG')
    return buf.getvalue()


@pytest.fixture
def almacen():
    with patch('apps.configuracion.presentation.views.configuracion_visual_views.SeaweedFSStorage') as cls:
        instancia = MagicMock()
        cls.return_value = instancia
        yield instancia


def test_identidad_publica_sin_sesion_devuelve_textos_e_imagenes_de_respaldo():
    respuesta = APIClient().get(PUBLICA)
    assert respuesta.status_code == 200, respuesta.content
    datos = respuesta.json()['data']
    assert datos['textos_web']['nombre_aplicacion'] == 'GATH'
    assert datos['textos_web']['modulo_admin_nombre'] == 'Administración del sistema'
    assert datos['imagenes']['logo_sistema_url'] is None
    assert datos['imagenes']['modulo_admin_url'] is None


def test_textos_web_se_validan_sin_html_y_con_longitud():
    api = cliente('configuracion.editar')
    html = api.put(VISUAL, {'textos_web': {'nombre_aplicacion': '<b>GATH</b>'}}, format='json')
    assert html.status_code == 400
    corto = api.put(VISUAL, {'textos_web': {'nombre_aplicacion': 'A'}}, format='json')
    assert corto.status_code == 400
    desconocido = api.put(VISUAL, {'textos_web': {'campo_inventado': 'x'}}, format='json')
    assert desconocido.status_code == 400
    assert RepoConfiguracionVisualORM().obtener().textos_web.get('nombre_aplicacion', 'GATH') == 'GATH'
    # Números y puntuación habitual sí se permiten (no es solo letras).
    valido = api.put(
        VISUAL,
        {'textos_web': {'nombre_aplicacion': 'GATH 2.0 (2026) #1', 'titulo_cabecera': 'Gestión & Talento - GATH 2.0'}},
        format='json',
    )
    assert valido.status_code == 200, valido.content
    assert RepoConfiguracionVisualORM().obtener().textos_web['nombre_aplicacion'] == 'GATH 2.0 (2026) #1'


def test_actualizar_textos_web_se_refleja_en_la_api_publica():
    api = cliente('configuracion.editar')
    respuesta = api.put(
        VISUAL,
        {'textos_web': {
            'nombre_institucion': 'CONATEL Prueba',
            'titulo_bienvenida': 'Bienvenido a la nueva identidad',
            'modulo_admin_nombre': 'Administración central',
        }},
        format='json',
    )
    assert respuesta.status_code == 200, respuesta.content
    publica = APIClient().get(PUBLICA).json()['data']['textos_web']
    assert publica['nombre_institucion'] == 'CONATEL Prueba'
    assert publica['titulo_bienvenida'] == 'Bienvenido a la nueva identidad'
    assert publica['modulo_admin_nombre'] == 'Administración central'
    assert AuditoriaLog.objects.filter(accion='configuracion.visual_actualizada').exists()


def test_subir_imagen_de_modulo_guarda_version_y_expone_url_publica(almacen):
    api = cliente('configuracion.editar')
    archivo = SimpleUploadedFile('modulo.png', imagen_png(300, 150), content_type='image/png')
    respuesta = api.post('/api/v1/configuracion/visual/logo/modulo-admin/', {'file': archivo}, format='multipart')
    assert respuesta.status_code == 200, respuesta.content
    assert respuesta.json()['data']['modulo_admin_url']
    assert RepoConfiguracionVisualORM().obtener().modulo_admin_clave
    publica = APIClient().get(PUBLICA).json()['data']['imagenes']
    assert publica['modulo_admin_url'] == '/api/v1/configuracion/identidad/archivo/modulo-admin/'
    almacen.subir.assert_called_once()


def test_subir_imagen_con_dimensiones_insuficientes_se_rechaza(almacen):
    api = cliente('configuracion.editar')
    archivo = SimpleUploadedFile('chica.png', imagen_png(80, 40), content_type='image/png')
    respuesta = api.post('/api/v1/configuracion/visual/logo/modulo-admin/', {'file': archivo}, format='multipart')
    assert respuesta.status_code == 400
    assert 'dimensiones mínimas' in respuesta.json()['message']
    almacen.subir.assert_not_called()


def test_restablecer_imagen_la_quita_de_la_identidad_publica_y_audita(almacen):
    api = cliente('configuracion.editar')
    archivo = SimpleUploadedFile('logo.png', imagen_png(300, 150), content_type='image/png')
    api.post('/api/v1/configuracion/visual/logo/logo-sistema/', {'file': archivo}, format='multipart')
    respuesta = api.post('/api/v1/configuracion/visual/logo/logo-sistema/restablecer/')
    assert respuesta.status_code == 200, respuesta.content
    assert RepoConfiguracionVisualORM().obtener().logo_sistema_clave is None
    assert APIClient().get(PUBLICA).json()['data']['imagenes']['logo_sistema_url'] is None
    assert AuditoriaLog.objects.filter(accion='configuracion.imagen_cintillo_restablecida').exists()


def test_restablecer_exige_permiso_de_edicion(almacen):
    archivo = SimpleUploadedFile('logo.png', imagen_png(300, 150), content_type='image/png')
    cliente('configuracion.editar').post('/api/v1/configuracion/visual/logo/logo-sistema/', {'file': archivo}, format='multipart')
    assert cliente().post('/api/v1/configuracion/visual/logo/logo-sistema/restablecer/').status_code == 403


def test_modo_generico_no_bloquea_la_identidad_web(almacen):
    RepoConfiguracionVisualORM().obtener()
    ConfiguracionVisualModel.objects.update(tipo_cintillo='GENERICO')
    api = cliente('configuracion.editar')
    textos = api.put(VISUAL, {'textos_web': {'titulo_cabecera': 'Cabecera configurable'}}, format='json')
    assert textos.status_code == 200, textos.content
    archivo = SimpleUploadedFile('logo.png', imagen_png(300, 150), content_type='image/png')
    subida = api.post('/api/v1/configuracion/visual/logo/logo-sistema/', {'file': archivo}, format='multipart')
    assert subida.status_code == 200, subida.content

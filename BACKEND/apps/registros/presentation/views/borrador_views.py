"""API del borrador de registro de personal (activo o pasivo).

Zero-IDOR: la cédula del usuario sale de la sesión autenticada, nunca del
cuerpo ni de la URL. El tipo de registro decide el permiso requerido.
"""
from datetime import timedelta

from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.registros.application.use_cases.gestionar_borradores import (
    descartar_borrador,
    guardar_borrador,
    obtener_borrador,
)
from apps.registros.domain.entities.borrador_registro import TIPOS_REGISTRO, BorradorRegistro
from apps.registros.infrastructure.parametros import dias_vigencia
from apps.registros.infrastructure.repositories.repo_borradores_orm import RepoBorradoresORM
from apps.registros.presentation.serializers.borrador_serializers import (
    BorradorRegistroSerializer,
    GuardarBorradorSerializer,
)
from core.domain.exceptions import NotFoundError, ValidationError
from core.presentation.envelope import ok
from core.presentation.permissions import HasPermission

TAG = 'Registros'


def _cedula_de_sesion(request) -> str:
    cedula = getattr(request.user, 'cedula_id', None)
    if not cedula:
        raise NotFoundError('El usuario autenticado no tiene un expediente de trabajador asociado.')
    return str(cedula)


def _tipo_valido(tipo: str) -> str:
    valor = (tipo or '').strip().upper()
    if valor not in TIPOS_REGISTRO:
        raise ValidationError('El tipo de registro debe ser ACTIVO o PASIVO.')
    return valor


def _a_dict(borrador: BorradorRegistro, dias: int) -> dict:
    actualizado = borrador.actualizado_en or timezone.now()
    return {
        'id': borrador.id,
        'tipo': borrador.tipo,
        'paso': borrador.paso,
        'datos': borrador.datos,
        'tipo_nomina_id': borrador.tipo_nomina_id,
        'motivo_id': borrador.motivo_id,
        'fecha_vigencia': borrador.fecha_vigencia,
        'version': borrador.version,
        'actualizado_en': actualizado,
        'expira_en': actualizado + timedelta(days=dias),
        'dias_vigencia': dias,
    }


class BorradorRegistroView(APIView):
    def get_permissions(self):
        tipo = str(self.kwargs.get('tipo', '')).upper()
        if tipo == 'ACTIVO':
            codigo = 'personal.crear'
        elif tipo == 'PASIVO':
            codigo = 'pasivos.crear'
        else:
            return [IsAuthenticated()]
        return [IsAuthenticated(), HasPermission(codigo)()]

    @extend_schema(
        tags=[TAG], summary='Obtener el borrador de registro del usuario',
        responses={200: BorradorRegistroSerializer, 403: None, 404: None},
    )
    def get(self, request, tipo):
        tipo = _tipo_valido(tipo)
        borrador = obtener_borrador(RepoBorradoresORM(), _cedula_de_sesion(request), tipo)
        dias = dias_vigencia()
        if borrador is None:
            return ok(None, 'No hay borrador guardado.')
        return ok(_a_dict(borrador, dias))

    @extend_schema(
        tags=[TAG], summary='Guardar o actualizar el borrador de registro',
        request=GuardarBorradorSerializer, responses={200: BorradorRegistroSerializer},
    )
    def put(self, request, tipo):
        tipo = _tipo_valido(tipo)
        serializer = GuardarBorradorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = serializer.validated_data
        borrador = guardar_borrador(
            RepoBorradoresORM(),
            usuario_cedula=_cedula_de_sesion(request),
            tipo=tipo,
            paso=datos['paso'],
            datos=datos['datos'],
            tipo_nomina_id=datos.get('tipo_nomina_id'),
            motivo_id=datos.get('motivo_id'),
            fecha_vigencia=datos.get('fecha_vigencia'),
            version=datos.get('version', 1),
        )
        return ok(_a_dict(borrador, dias_vigencia()), 'Borrador guardado.')

    @extend_schema(
        tags=[TAG], summary='Descartar el borrador de registro del usuario',
        responses={200: None},
    )
    def delete(self, request, tipo):
        tipo = _tipo_valido(tipo)
        descartado = descartar_borrador(RepoBorradoresORM(), _cedula_de_sesion(request), tipo)
        return ok({'descartado': descartado}, 'Borrador descartado.')

"""Vistas del panel de jubilaciones de Bienestar Social."""
import uuid
from datetime import date
from io import BytesIO

from django.http import HttpResponse
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.configuracion.infrastructure.lector_configuracion import LectorConfiguracionORM
from apps.personal.application.use_cases.gestionar_jubilaciones import (
    ACCIONES,
    criterios_desde_configuracion,
    listar_jubilaciones,
    marcar_jubilacion,
)
from apps.personal.infrastructure.repositories.repo_jubilacion_orm import RepoJubilacionORM
from core.presentation.audit import origen_de_peticion, registrar_auditoria
from core.presentation.envelope import fail, ok
from core.presentation.permissions import HasPermission

PERMISO_VER = 'bienestar.ver_jubilaciones'
PERMISO_GESTIONAR = 'bienestar.gestionar_jubilaciones'

FILTROS = [
    OpenApiParameter('q', str, description='Cédula, nombres o apellidos'),
    OpenApiParameter('estado', str, description='ELEGIBLE, PROXIMO, DATOS_INCOMPLETOS o ANTECEDENTES_INCOMPLETOS'),
    OpenApiParameter('hito', str, description='Hito de la alerta (MESES_12, MESES_6, MESES_3, ELEGIBLE...)'),
    OpenApiParameter('alerta_estado', str, description='PENDIENTE, ATENDIDA o DESCARTADA'),
    OpenApiParameter('dependencia_id', int),
    OpenApiParameter('incluir_lejos', bool, description='Incluir a quienes aún no están en ninguna ventana'),
    OpenApiParameter('incluir_incompletos', bool, description='Incluir expedientes con datos faltantes'),
    OpenApiParameter('page', int),
    OpenApiParameter('page_size', int),
]


def _entero(valor, por_defecto=None):
    try:
        return int(valor)
    except (TypeError, ValueError):
        return por_defecto


def _criterios():
    return criterios_desde_configuracion(LectorConfiguracionORM())


def _filtros(request) -> dict:
    params = request.query_params
    return {
        'busqueda': params.get('q', ''),
        'estado': params.get('estado', ''),
        'hito': params.get('hito', ''),
        'alerta_estado': params.get('alerta_estado', ''),
        'dependencia_id': _entero(params.get('dependencia_id')),
        'incluir_lejos': str(params.get('incluir_lejos', '')).lower() in ('1', 'true', 'si', 'sí'),
        'incluir_incompletos': str(params.get('incluir_incompletos', '')).lower() in ('1', 'true', 'si', 'sí'),
        'page': _entero(params.get('page'), 1),
        'page_size': _entero(params.get('page_size'), 25),
    }


class ListarJubilacionesView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(PERMISO_VER)]

    @extend_schema(
        tags=['Personal'], summary='Activos próximos a jubilarse (Bienestar Social)',
        parameters=FILTROS,
    )
    def get(self, request):
        datos = listar_jubilaciones(
            RepoJubilacionORM(), _criterios(), corte=date.today(), **_filtros(request),
        )
        return ok(datos)


class ExportarJubilacionesView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(PERMISO_VER)]

    @extend_schema(
        tags=['Personal'], summary='Exportar la evaluación de jubilaciones a Excel',
        parameters=FILTROS,
    )
    def get(self, request):
        filtros = _filtros(request)
        filtros.pop('page', None)
        filtros.pop('page_size', None)
        datos = listar_jubilaciones(
            RepoJubilacionORM(), _criterios(), corte=date.today(),
            page=1, page_size=10000, tope_pagina=10000, **filtros,
        )
        salida = _excel(datos['results'])
        respuesta = HttpResponse(
            salida.read(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        respuesta['Content-Disposition'] = 'attachment; filename="jubilaciones.xlsx"'
        respuesta['Cache-Control'] = 'private, no-store'
        return respuesta


CABECERAS = (
    ('Cédula', 'cedula'),
    ('Nombres', 'nombres'),
    ('Apellidos', 'apellidos'),
    ('Dependencia', 'dependencia_nombre'),
    ('Sexo', 'sexo'),
    ('Edad', 'edad'),
    ('Años de servicio APN', 'anios_servicio'),
    ('Fecha de elegibilidad', 'fecha_elegibilidad'),
    ('Meses restantes', 'meses_restantes'),
    ('Estado', 'estado_elegibilidad'),
    ('Hito', 'hito'),
    ('Estado de la alerta', 'alerta_estado'),
    ('Observaciones', 'motivos'),
)


def _excel(filas: list[dict]) -> BytesIO:
    from openpyxl import Workbook
    from openpyxl.styles import Font

    libro = Workbook()
    hoja = libro.active
    hoja.title = 'Jubilaciones'
    hoja.append([titulo for titulo, _ in CABECERAS])
    for celda in hoja[1]:
        celda.font = Font(bold=True)
    for fila in filas:
        hoja.append([
            '; '.join(fila.get(campo) or []) if campo == 'motivos' else fila.get(campo)
            for _, campo in CABECERAS
        ])
    hoja.freeze_panes = 'A2'
    for indice, (titulo, _) in enumerate(CABECERAS, start=1):
        hoja.column_dimensions[hoja.cell(row=1, column=indice).column_letter].width = max(12, len(titulo) + 2)
    salida = BytesIO()
    libro.save(salida)
    salida.seek(0)
    return salida


class AccionJubilacionView(APIView):
    permission_classes = [IsAuthenticated, HasPermission(PERMISO_GESTIONAR)]

    @extend_schema(tags=['Personal'], summary='Atender, descartar o reabrir una alerta de jubilación')
    def post(self, request, cedula: str, accion: str):
        if accion not in ACCIONES:
            return fail(f'Acción no válida: «{accion}».', status=400)
        motivo = str((request.data or {}).get('motivo', '') or '').strip()[:500]
        actor = str(getattr(request.user, 'cedula_id', '') or '')
        fila = marcar_jubilacion(
            RepoJubilacionORM(), _criterios(), cedula=cedula, accion=accion,
            actor_cedula=actor, motivo=motivo, corte=date.today(),
        )
        registrar_auditoria(
            trace_id=getattr(request, 'trace_id', None) or uuid.uuid4().hex,
            actor_id=getattr(request.user, 'pk', None),
            actor_cedula=actor,
            actor_rol=getattr(getattr(request.user, 'rol', None), 'nombre_rol', '') or '',
            accion=f'personal.jubilacion_{accion}', modulo='personal',
            recurso_tipo='AlertaJubilacion', recurso_id=fila['clave'],
            estado_nuevo={'estado': fila['alerta_estado'], 'motivo': motivo},
            **origen_de_peticion(request),
        )
        return ok(fila, 'Alerta de jubilación actualizada.')

"""Serializers de los procesos de actualización iniciados por RRHH."""
from rest_framework import serializers

from apps.autogestion.domain.entities.proceso_actualizacion import (
    AlcanceProceso,
    ProrrogaProcesoActualizacion,
    ProcesoActualizacion,
    ResumenProrrogas,
)

MOTIVO_MIN = 5
MOTIVO_MAX = 500


class AlcanceSerializer(serializers.Serializer):
    todos = serializers.BooleanField(required=False, default=False)
    direcciones = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False, default=list)
    dependencias = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False, default=list)
    direcciones_linea = serializers.ListField(
        child=serializers.IntegerField(min_value=1), required=False, default=list,
    )
    coordinaciones = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False, default=list)
    cedulas = serializers.ListField(child=serializers.CharField(max_length=15), required=False, default=list)
    condiciones = serializers.ListField(
        child=serializers.ChoiceField(choices=['ACTIVO', 'PASIVO']),
        required=False, default=lambda: ['ACTIVO'],
        help_text='Condiciones incluidas en el alcance: ACTIVO (por defecto), PASIVO o ambas.',
    )
    solo_incompletos = serializers.BooleanField(required=False, default=False)

    def validate(self, datos):
        try:
            AlcanceProceso.desde_dict(datos)
        except Exception as exc:  # noqa: BLE001
            raise serializers.ValidationError(str(exc)) from None
        return datos


class CrearProcesoSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=160)
    descripcion = serializers.CharField(max_length=1000, required=False, allow_blank=True, default='')
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()
    alcance = AlcanceSerializer()
    campos = serializers.ListField(child=serializers.CharField(max_length=80), allow_empty=False)
    obligatorio = serializers.BooleanField(required=False, default=True)
    dias_recordatorio = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=365), required=False, default=list,
    )
    notificar_al_abrir = serializers.BooleanField(required=False, default=False)
    notificar_recordatorios = serializers.BooleanField(required=False, default=False)
    notificar_prorrogas = serializers.BooleanField(required=False, default=False)
    notificar_al_cerrar = serializers.BooleanField(required=False, default=False)


class EditarProcesoSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=160, required=False)
    descripcion = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    fecha_apertura = serializers.DateTimeField(required=False)
    fecha_cierre = serializers.DateTimeField(required=False)
    alcance = AlcanceSerializer(required=False)
    campos = serializers.ListField(child=serializers.CharField(max_length=80), required=False, allow_empty=False)
    obligatorio = serializers.BooleanField(required=False)
    dias_recordatorio = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=365), required=False,
    )
    notificar_al_abrir = serializers.BooleanField(required=False)
    notificar_recordatorios = serializers.BooleanField(required=False)
    notificar_prorrogas = serializers.BooleanField(required=False)
    notificar_al_cerrar = serializers.BooleanField(required=False)


class ProrrogaSerializer(serializers.Serializer):
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX)
    cedula = serializers.CharField(max_length=15, required=False, allow_blank=True, default='')


class ExtenderProrrogaSerializer(serializers.Serializer):
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX)


class AnularProcesoSerializer(serializers.Serializer):
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX)


class ProrrogasLoteSerializer(serializers.Serializer):
    cedulas = serializers.ListField(
        child=serializers.CharField(max_length=15), allow_empty=False,
        help_text='Cédulas de trabajadores del proceso.',
    )
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX)


class FiltroParticipantesSerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=160)
    limit = serializers.IntegerField(required=False, min_value=1, max_value=50)


class FiltroTrabajadoresAlcanceSerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=160)
    condiciones = serializers.CharField(required=False, allow_blank=True, default='ACTIVO')
    cedulas = serializers.CharField(required=False, allow_blank=True, default='')
    limit = serializers.IntegerField(required=False, min_value=1, max_value=50)


class TrabajadorAlcanceSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombres = serializers.CharField()
    apellidos = serializers.CharField()


class ParticipanteProcesoSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombres = serializers.CharField(allow_blank=True)
    apellidos = serializers.CharField(allow_blank=True)
    estado = serializers.CharField()
    ventana_fin = serializers.DateTimeField(allow_null=True)
    prorroga_vigente_hasta = serializers.DateTimeField(allow_null=True)


class FiltroProcesosSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(
        choices=['BORRADOR', 'ABIERTO', 'CERRADO', 'ANULADO'], required=False, allow_blank=True,
    )
    q = serializers.CharField(required=False, allow_blank=True, max_length=160)
    limit = serializers.IntegerField(required=False, min_value=1)
    offset = serializers.IntegerField(required=False, min_value=0)


class ProcesoSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    nombre = serializers.CharField()
    descripcion = serializers.CharField()
    estado = serializers.CharField(help_text='BORRADOR | ABIERTO | CERRADO')
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()
    fecha_cierre_real = serializers.DateTimeField(allow_null=True)
    alcance = AlcanceSerializer()
    secciones = serializers.ListField(child=serializers.CharField())
    campos = serializers.ListField(child=serializers.CharField())
    obligatorio = serializers.BooleanField()
    dias_recordatorio = serializers.ListField(child=serializers.IntegerField())
    notificar_al_abrir = serializers.BooleanField()
    notificar_recordatorios = serializers.BooleanField()
    notificar_prorrogas = serializers.BooleanField()
    notificar_al_cerrar = serializers.BooleanField()
    total_alcance = serializers.IntegerField()
    creado_por = serializers.CharField()
    abierto_por = serializers.CharField()
    cerrado_por = serializers.CharField()
    anulado_por = serializers.CharField()
    motivo_anulacion = serializers.CharField()
    fecha_anulacion = serializers.DateTimeField(allow_null=True)
    version = serializers.IntegerField()
    prorrogas = serializers.DictField()


class ProrrogaProcesoSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    cedula = serializers.CharField(allow_blank=True)
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField()
    concedida_por = serializers.CharField()
    fecha = serializers.DateTimeField(allow_null=True)
    estado = serializers.CharField(help_text='VIGENTE | VENCIDA | REEMPLAZADA')


class CoberturaSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    por_estado = serializers.DictField(child=serializers.IntegerField())
    por_dependencia = serializers.ListField(child=serializers.DictField())


def a_dict_prorroga(p: ProrrogaProcesoActualizacion, ahora) -> dict:
    return {
        'id': p.id, 'cedula': p.cedula, 'nueva_fecha_limite': p.nueva_fecha_limite,
        'motivo': p.motivo, 'concedida_por': p.concedida_por, 'fecha': p.fecha,
        'estado': p.estado(ahora),
    }


def a_dict_proceso(
    p: ProcesoActualizacion, prorrogas: list[ProrrogaProcesoActualizacion], ahora,
) -> dict:
    resumen = ResumenProrrogas.de(prorrogas, ahora)
    return {
        'id': p.id, 'nombre': p.nombre, 'descripcion': p.descripcion, 'estado': p.estado.value,
        'fecha_apertura': p.fecha_apertura, 'fecha_cierre': p.fecha_cierre,
        'fecha_cierre_real': p.fecha_cierre_real, 'alcance': p.alcance.a_dict(),
        'secciones': list(p.secciones), 'campos': list(p.campos),
        'obligatorio': p.obligatorio, 'dias_recordatorio': list(p.dias_recordatorio),
        'notificar_al_abrir': p.notificar_al_abrir,
        'notificar_recordatorios': p.notificar_recordatorios,
        'notificar_prorrogas': p.notificar_prorrogas,
        'notificar_al_cerrar': p.notificar_al_cerrar,
        'total_alcance': p.total_alcance, 'creado_por': p.creado_por,
        'abierto_por': p.abierto_por, 'cerrado_por': p.cerrado_por,
        'anulado_por': p.anulado_por, 'motivo_anulacion': p.motivo_anulacion,
        'fecha_anulacion': p.fecha_anulacion, 'version': p.version,
        'prorrogas': {'total': resumen.total, 'vigentes': resumen.vigentes, 'hasta': resumen.hasta},
    }

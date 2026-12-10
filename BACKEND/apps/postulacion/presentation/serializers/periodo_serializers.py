"""Serializers de períodos de captación, cargos, requisitos y documentos (A2/A3)."""
from rest_framework import serializers

from apps.postulacion.domain.entities.periodo import (
    CategoriaRequisito,
    EstadoPeriodo,
    EtapaDocumento,
)


class FiltroPeriodosSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(required=False, choices=[e.value for e in EstadoPeriodo])
    texto = serializers.CharField(required=False, allow_blank=True, max_length=160)
    limit = serializers.IntegerField(required=False, min_value=1, max_value=100, default=20)
    offset = serializers.IntegerField(required=False, min_value=0, default=0)


class CrearPeriodoSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=160)
    descripcion = serializers.CharField(required=False, allow_blank=True, max_length=2000, default='')
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()
    permite_alternativas = serializers.BooleanField(required=False, default=False)
    permite_postulante_elegir = serializers.BooleanField(required=False, default=False)
    exigir_cargo_principal = serializers.BooleanField(required=False, default=True)
    max_alternativas = serializers.IntegerField(required=False, min_value=0, max_value=10, default=0)
    bloques_ventana1 = serializers.DictField(required=False, default=dict)


class EditarPeriodoSerializer(serializers.Serializer):
    nombre = serializers.CharField(required=False, max_length=160)
    descripcion = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    fecha_apertura = serializers.DateTimeField(required=False)
    fecha_cierre = serializers.DateTimeField(required=False)
    permite_alternativas = serializers.BooleanField(required=False)
    permite_postulante_elegir = serializers.BooleanField(required=False)
    exigir_cargo_principal = serializers.BooleanField(required=False)
    max_alternativas = serializers.IntegerField(required=False, min_value=0, max_value=10)
    bloques_ventana1 = serializers.DictField(required=False)


class CopiarPeriodoSerializer(serializers.Serializer):
    nombre = serializers.CharField(required=False, allow_blank=True, max_length=160, default='')
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()


class PuestoSerializer(serializers.Serializer):
    titulo = serializers.CharField(max_length=200)
    codigo = serializers.CharField(required=False, allow_blank=True, max_length=50, default='')
    cargo_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    cargo_especifico_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    tipo_nomina_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    direccion_general_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    direccion_linea_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    coordinacion_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    dependencia_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    plazas = serializers.IntegerField(required=False, min_value=1, max_value=999, default=1)
    ubicacion = serializers.CharField(required=False, allow_blank=True, max_length=200, default='')
    modalidad = serializers.CharField(required=False, allow_blank=True, max_length=80, default='')
    activo = serializers.BooleanField(required=False, default=True)


class RequisitoSerializer(serializers.Serializer):
    categoria = serializers.ChoiceField(choices=[c.value for c in CategoriaRequisito], default=CategoriaRequisito.DESEABLE.value)
    campo = serializers.CharField(max_length=80)
    operador = serializers.CharField(max_length=40, default='TIENE')
    valor = serializers.CharField(required=False, allow_blank=True, max_length=200, default='')
    descripcion = serializers.CharField(max_length=300)
    justificacion = serializers.CharField(required=False, allow_blank=True, max_length=1000, default='')
    orden = serializers.IntegerField(required=False, min_value=0, max_value=999, default=0)
    activo = serializers.BooleanField(required=False, default=True)


class DocumentoSerializer(serializers.Serializer):
    tipo = serializers.CharField(max_length=60)
    nombre = serializers.CharField(max_length=160)
    puesto_id = serializers.UUIDField(required=False, allow_null=True)
    obligatorio = serializers.BooleanField(required=False, default=False)
    etapa = serializers.ChoiceField(choices=[e.value for e in EtapaDocumento], default=EtapaDocumento.POSTULACION.value)
    formatos = serializers.CharField(required=False, allow_blank=True, max_length=120, default='PDF')
    tamano_max = serializers.IntegerField(required=False, min_value=0, max_value=100_000_000, default=0)
    activo = serializers.BooleanField(required=False, default=True)
    requiere_juridica = serializers.BooleanField(required=False, default=False)


class CrearPostulacionCargoSerializer(serializers.Serializer):
    puesto_id = serializers.UUIDField()
    prioridad = serializers.ChoiceField(choices=['PRINCIPAL', 'ALTERNATIVA'], default='ALTERNATIVA')


class EditarPostulacionCargoSerializer(serializers.Serializer):
    elegibilidad = serializers.ChoiceField(choices=['PENDIENTE', 'CUMPLE', 'NO_CUMPLE', 'NO_EVALUABLE'], required=False)
    observaciones = serializers.CharField(required=False, allow_blank=True, max_length=2000)


class ReasignarPostulacionCargoSerializer(serializers.Serializer):
    puesto_id = serializers.UUIDField()
    motivo = serializers.CharField(min_length=3, max_length=500)


class ElegirCargosPostulanteSerializer(serializers.Serializer):
    principal_id = serializers.UUIDField()
    alternativas_ids = serializers.ListField(child=serializers.UUIDField(), required=False, default=list)


class AsignarPeriodoSerializer(serializers.Serializer):
    periodo_id = serializers.UUIDField()


class MarcarVerificacionSerializer(serializers.Serializer):
    documento_requerido_id = serializers.UUIDField()
    estado = serializers.ChoiceField(choices=['PENDIENTE', 'VERIFICADO', 'RECHAZADO', 'NO_APLICA'])
    observaciones = serializers.CharField(required=False, allow_blank=True, max_length=2000, default='')


class TareaSerializer(serializers.Serializer):
    titulo = serializers.CharField(max_length=200)
    descripcion = serializers.CharField(required=False, allow_blank=True, max_length=2000, default='')
    responsable = serializers.CharField(required=False, allow_blank=True, max_length=150, default='')
    orden = serializers.IntegerField(required=False, min_value=0, max_value=999, default=0)
    fecha_limite = serializers.DateField(required=False, allow_null=True)


class ActualizarTareaSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=['PENDIENTE', 'EN_PROCESO', 'COMPLETADA'], required=False)
    evidencia = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    responsable = serializers.CharField(required=False, allow_blank=True, max_length=150)


class SolicitarExcepcionSerializer(serializers.Serializer):
    motivo = serializers.CharField(max_length=2000)
    autoridad = serializers.CharField(max_length=200)
    referencia = serializers.CharField(max_length=200)
    documentos = serializers.ListField(child=serializers.UUIDField(), allow_empty=False)


class AutorizarExcepcionSerializer(serializers.Serializer):
    aprobacion_juridica = serializers.BooleanField(required=False, default=False)
    referencia_juridica = serializers.CharField(required=False, allow_blank=True, max_length=200, default='')


class RevocarExcepcionSerializer(serializers.Serializer):
    motivo = serializers.CharField(max_length=2000)


class PeriodoSalidaSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    nombre = serializers.CharField()
    descripcion = serializers.CharField()
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()
    estado = serializers.CharField()
    permite_alternativas = serializers.BooleanField()
    permite_postulante_elegir = serializers.BooleanField()
    exigir_cargo_principal = serializers.BooleanField()
    max_alternativas = serializers.IntegerField()
    puestos = serializers.IntegerField()
    creado_por = serializers.CharField()
    abierto_por = serializers.CharField()
    cerrado_por = serializers.CharField()
    fecha_cierre_real = serializers.DateTimeField(allow_null=True)


def a_dict_periodo(p) -> dict:
    return {
        'id': p.id, 'nombre': p.nombre, 'descripcion': p.descripcion, 'fecha_apertura': p.fecha_apertura,
        'fecha_cierre': p.fecha_cierre, 'estado': p.estado.value, 'permite_alternativas': p.permite_alternativas,
        'permite_postulante_elegir': p.permite_postulante_elegir,
        'exigir_cargo_principal': p.exigir_cargo_principal,
        'max_alternativas': p.max_alternativas, 'bloques_ventana1': p.bloques_ventana1,
        'puestos': p.puestos, 'creado_por': p.creado_por,
        'abierto_por': p.abierto_por, 'cerrado_por': p.cerrado_por, 'fecha_cierre_real': p.fecha_cierre_real,
        'snapshot': p.snapshot,
    }


def a_dict_puesto(p) -> dict:
    return {
        'id': p.id, 'periodo_id': p.periodo_id, 'titulo': p.titulo, 'codigo': p.codigo, 'cargo_id': p.cargo_id,
        'cargo_especifico_id': p.cargo_especifico_id, 'tipo_nomina_id': p.tipo_nomina_id,
        'direccion_general_id': p.direccion_general_id, 'direccion_linea_id': p.direccion_linea_id,
        'coordinacion_id': p.coordinacion_id, 'dependencia_id': p.dependencia_id, 'plazas': p.plazas,
        'ubicacion': p.ubicacion, 'modalidad': p.modalidad, 'activo': p.activo, 'requisitos': p.requisitos,
    }


def a_dict_requisito(r) -> dict:
    return {
        'id': r.id, 'puesto_id': r.puesto_id, 'categoria': r.categoria.value, 'campo': r.campo,
        'operador': r.operador, 'valor': r.valor, 'descripcion': r.descripcion,
        'justificacion': r.justificacion, 'orden': r.orden, 'activo': r.activo,
    }


def a_dict_documento(d) -> dict:
    return {
        'id': d.id, 'periodo_id': d.periodo_id, 'puesto_id': d.puesto_id, 'tipo': d.tipo, 'nombre': d.nombre,
        'obligatorio': d.obligatorio, 'etapa': d.etapa.value, 'formatos': d.formatos,
        'tamano_max': d.tamano_max, 'activo': d.activo, 'requiere_juridica': d.requiere_juridica,
    }


def a_dict_postulacion(p) -> dict:
    return {
        'id': p.id, 'expediente_id': p.expediente_id, 'puesto_id': p.puesto_id,
        'prioridad': p.prioridad.value, 'estado': p.estado.value, 'elegibilidad': p.elegibilidad.value,
        'resultado_sugerido': p.resultado_sugerido, 'evaluacion': p.evaluacion,
        'observaciones': p.observaciones, 'motivo': p.motivo, 'puesto_snapshot': p.puesto_snapshot,
        'evaluado_por': p.evaluado_por, 'evaluado_en': p.evaluado_en,
        'puesto_titulo': p.puesto_titulo, 'puesto_codigo': p.puesto_codigo,
        'periodo_id': p.periodo_id, 'periodo_nombre': p.periodo_nombre,
    }


def a_dict_cargos_postulante(c) -> dict:
    return {
        'puede_elegir': c.puede_elegir, 'motivo': c.motivo,
        'periodo': a_dict_periodo(c.periodo) if c.periodo else None,
        'puestos': [a_dict_puesto(p) for p in c.puestos],
        'postulaciones': [a_dict_postulacion(p) for p in c.postulaciones],
    }


def a_dict_evaluacion(postulacion, evaluacion) -> dict:
    return {
        'postulacion_id': postulacion.id,
        'puesto_id': postulacion.puesto_id,
        'puesto_titulo': postulacion.puesto_titulo,
        'elegibilidad_manual': postulacion.elegibilidad.value,
        'resultado_sugerido': evaluacion.resultado_sugerido.value,
        'resumen': evaluacion.resumen,
        'requisitos': [
            {
                'id': r.requisito_id, 'categoria': r.categoria.value, 'descripcion': r.descripcion,
                'campo': r.campo, 'operador': r.operador, 'valor_esperado': r.valor_esperado,
                'resultado': r.resultado.value, 'valor_encontrado': r.valor_encontrado, 'detalle': r.detalle,
            }
            for r in evaluacion.requisitos
        ],
    }


def a_dict_verificacion(v) -> dict:
    return {
        'id': v.id, 'expediente_id': v.expediente_id, 'documento_requerido_id': v.documento_requerido_id,
        'estado': v.estado.value, 'observaciones': v.observaciones, 'verificado_por': v.verificado_por,
        'verificado_en': v.verificado_en, 'documento_nombre': v.documento_nombre, 'documento_tipo': v.documento_tipo,
        'documento_etapa': v.documento_etapa, 'documento_obligatorio': v.documento_obligatorio,
        'documento_requiere_juridica': v.documento_requiere_juridica,
        'documento_digital': v.documento_digital,
    }


def a_dict_tarea(t) -> dict:
    return {
        'id': t.id, 'expediente_id': t.expediente_id, 'titulo': t.titulo, 'descripcion': t.descripcion,
        'responsable': t.responsable, 'estado': t.estado.value, 'evidencia': t.evidencia, 'orden': t.orden,
        'fecha_limite': t.fecha_limite, 'completada_por': t.completada_por, 'completada_en': t.completada_en,
        'empleado_cedula': t.empleado_cedula,
    }


def a_dict_excepcion(e) -> dict:
    return {
        'id': e.id, 'expediente_id': e.expediente_id, 'motivo': e.motivo, 'autoridad': e.autoridad,
        'referencia': e.referencia, 'documentos': e.documentos, 'estado': e.estado.value,
        'solicitada_por': e.solicitada_por, 'solicitada_en': e.solicitada_en,
        'autorizada_por': e.autorizada_por, 'autorizada_en': e.autorizada_en,
        'aprobacion_juridica': e.aprobacion_juridica, 'referencia_juridica': e.referencia_juridica,
        'revocada_por': e.revocada_por, 'revocada_en': e.revocada_en, 'motivo_revocacion': e.motivo_revocacion,
    }

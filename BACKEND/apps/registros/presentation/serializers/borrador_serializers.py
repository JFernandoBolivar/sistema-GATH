from rest_framework import serializers


class GuardarBorradorSerializer(serializers.Serializer):
    paso = serializers.IntegerField(min_value=0, max_value=20)
    datos = serializers.JSONField()
    tipo_nomina_id = serializers.IntegerField(required=False, allow_null=True)
    motivo_id = serializers.IntegerField(required=False, allow_null=True)
    fecha_vigencia = serializers.DateField(required=False, allow_null=True)
    version = serializers.IntegerField(required=False, min_value=1, default=1)


class BorradorRegistroSerializer(serializers.Serializer):
    id = serializers.CharField()
    tipo = serializers.CharField()
    paso = serializers.IntegerField()
    datos = serializers.JSONField()
    tipo_nomina_id = serializers.IntegerField(allow_null=True)
    motivo_id = serializers.IntegerField(allow_null=True)
    fecha_vigencia = serializers.DateField(allow_null=True)
    version = serializers.IntegerField()
    actualizado_en = serializers.DateTimeField(allow_null=True)
    expira_en = serializers.DateTimeField()
    dias_vigencia = serializers.IntegerField()

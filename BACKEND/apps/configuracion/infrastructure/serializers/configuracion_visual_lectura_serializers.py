"""
Serializer de lectura de Configuración Visual — el caso de uso devuelve un
DTO (dataclass), no un modelo ORM, por eso es `serializers.Serializer` plano.

Las 3 `_url` son URLs prefirmadas de SeaweedFS (D-01), calculadas en la vista
a partir de las claves (I/O permitido en `presentation/`, igual que
`EmpleadoFotoView`) — nunca viajan como parte de la entidad/DTO de dominio,
que solo conoce las claves. `None` si el campo correspondiente no tiene
imagen configurada (el consumidor debe usar su propio asset de respaldo).
"""
from rest_framework import serializers


class ConfiguracionVisualSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    tipo_cintillo = serializers.ChoiceField(choices=['GENERICO', 'FIJO'])
    nombre_empresa = serializers.CharField(allow_null=True)
    logo_principal_clave = serializers.CharField(allow_null=True)
    logo_principal_url = serializers.CharField(allow_null=True, required=False)
    logo_principal_predeterminado_url = serializers.CharField(allow_null=True, required=False)
    logo_secundario_clave = serializers.CharField(allow_null=True)
    logo_secundario_url = serializers.CharField(allow_null=True, required=False)
    logo_secundario_predeterminado_url = serializers.CharField(allow_null=True, required=False)
    cintillo_pie_clave = serializers.CharField(allow_null=True)
    cintillo_pie_url = serializers.CharField(allow_null=True, required=False)
    cintillo_pie_predeterminado_url = serializers.CharField(allow_null=True, required=False)
    color_fondo = serializers.CharField(allow_null=True)
    actualizado_por_id = serializers.IntegerField(allow_null=True)
    actualizado_en = serializers.CharField(allow_null=True)
    textos_web = serializers.DictField(required=False)
    logo_sistema_clave = serializers.CharField(allow_null=True, required=False)
    logo_sistema_url = serializers.CharField(allow_null=True, required=False)
    logo_login_clave = serializers.CharField(allow_null=True, required=False)
    logo_login_url = serializers.CharField(allow_null=True, required=False)
    fondo_login_clave = serializers.CharField(allow_null=True, required=False)
    fondo_login_url = serializers.CharField(allow_null=True, required=False)
    fondo_dashboard_clave = serializers.CharField(allow_null=True, required=False)
    fondo_dashboard_url = serializers.CharField(allow_null=True, required=False)
    favicon_clave = serializers.CharField(allow_null=True, required=False)
    favicon_url = serializers.CharField(allow_null=True, required=False)
    modulo_admin_clave = serializers.CharField(allow_null=True, required=False)
    modulo_admin_url = serializers.CharField(allow_null=True, required=False)
    modulo_trabajadores_clave = serializers.CharField(allow_null=True, required=False)
    modulo_trabajadores_url = serializers.CharField(allow_null=True, required=False)
    modulo_carnetizacion_clave = serializers.CharField(allow_null=True, required=False)
    modulo_carnetizacion_url = serializers.CharField(allow_null=True, required=False)
    modulo_autogestion_clave = serializers.CharField(allow_null=True, required=False)
    modulo_autogestion_url = serializers.CharField(allow_null=True, required=False)

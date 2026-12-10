"""
Serializers de Presentación de Organización.
"""
from rest_framework import serializers

from core.presentation.serializers.campos_texto import (
    CodigoTextoField,
    TextoInstitucionalField,
)


class DependenciaSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    codigo = serializers.CharField(read_only=True)
    nombre = serializers.CharField(read_only=True)


class DireccionGeneralSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    codigo = serializers.CharField(read_only=True)
    nombre = serializers.CharField(read_only=True)
    dependencia_id = serializers.IntegerField(read_only=True, allow_null=True)


class DireccionLineaSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    codigo = serializers.CharField(read_only=True)
    nombre = serializers.CharField(read_only=True)
    direccion_general_id = serializers.IntegerField(read_only=True, allow_null=True)


class CoordinacionSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    codigo = serializers.CharField(read_only=True)
    nombre = serializers.CharField(read_only=True)
    direccion_linea_id = serializers.IntegerField(read_only=True, allow_null=True)


class OrganismoAdscritoSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    nombre = serializers.CharField(read_only=True)
    parent_id = serializers.IntegerField(read_only=True, allow_null=True)


class DependenciaWriteSerializer(serializers.Serializer):
    codigo = CodigoTextoField(min_length=1, max_length=20, required=True, etiqueta="El código")
    nombre = TextoInstitucionalField(min_length=2, max_length=200, required=True, etiqueta="El nombre")


class DireccionGeneralWriteSerializer(serializers.Serializer):
    codigo = CodigoTextoField(min_length=1, max_length=20, required=True, etiqueta="El código")
    nombre = TextoInstitucionalField(min_length=2, max_length=200, required=True, etiqueta="El nombre")
    dependencia_id = serializers.IntegerField(required=False, allow_null=True)


class DireccionLineaWriteSerializer(serializers.Serializer):
    codigo = CodigoTextoField(min_length=1, max_length=20, required=True, etiqueta="El código")
    nombre = TextoInstitucionalField(min_length=2, max_length=200, required=True, etiqueta="El nombre")
    direccion_general_id = serializers.IntegerField(required=False, allow_null=True)


class CoordinacionWriteSerializer(serializers.Serializer):
    codigo = CodigoTextoField(min_length=1, max_length=20, required=True, etiqueta="El código")
    nombre = TextoInstitucionalField(min_length=2, max_length=200, required=True, etiqueta="El nombre")
    direccion_linea_id = serializers.IntegerField(required=False, allow_null=True)


class OrganismoAdscritoWriteSerializer(serializers.Serializer):
    nombre = TextoInstitucionalField(min_length=2, max_length=50, required=True, etiqueta="El nombre")
    parent_id = serializers.IntegerField(required=False, allow_null=True)

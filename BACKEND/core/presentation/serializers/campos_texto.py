"""Campos DRF con las reglas de texto del dominio (`core.domain.validacion_texto`)."""
from rest_framework import serializers

from core.domain.validacion_texto import (
    validar_codigo_texto,
    validar_nombre_propio,
    validar_texto_institucional,
    validar_texto_medico,
)


class _CampoTextoConRegla(serializers.CharField):
    regla = staticmethod(lambda valor, etiqueta="El texto": valor)

    def __init__(self, *args, **kwargs):
        self.etiqueta = kwargs.pop("etiqueta", "El texto")
        super().__init__(*args, **kwargs)

    def to_internal_value(self, data):
        valor = super().to_internal_value(data)
        try:
            return self.regla(valor, etiqueta=self.etiqueta)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from None


class TextoInstitucionalField(_CampoTextoConRegla):
    """Organismos, categorías, carreras, instituciones y nombres de organización."""

    regla = staticmethod(validar_texto_institucional)


class TextoMedicoField(_CampoTextoConRegla):
    """Discapacidad, patología y alergia (admite cifras clínicas, exige letras)."""

    regla = staticmethod(validar_texto_medico)


class CodigoTextoField(_CampoTextoConRegla):
    """Códigos de organización, regiones de talla y valores de talla."""

    regla = staticmethod(validar_codigo_texto)


class NombrePropioField(_CampoTextoConRegla):
    """Nombres de catálogo: país, parentesco, nómina, motivo y tipo de soporte."""

    regla = staticmethod(validar_nombre_propio)

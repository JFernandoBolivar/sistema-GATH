"""Serializers de escritura de Configuración Visual e identidad del sistema web."""
import re
import unicodedata

from rest_framework import serializers

from apps.configuracion.infrastructure.models.configuracion_visual_model import (
    LIMITES_TEXTO_WEB,
    TEXTOS_WEB_DEFECTO,
)
from core.domain.exceptions import ValidationError as DominioValidationError

# Texto legible de una sola línea: admite letras, números y puntuación habitual
# (incluidos #, &, %, +, paréntesis, corchetes, etc.). Solo se bloquean los
# delimitadores de HTML y los caracteres de control.
_NO_PERMITIDOS = re.compile(r"[<>]")
_CONTROL = re.compile(r"[\x00-\x1f\x7f]")


def limpiar_texto_web(campo: str, valor):
    if not isinstance(valor, str):
        raise serializers.ValidationError('El valor debe ser texto.')
    limpio = unicodedata.normalize('NFC', valor)
    if _CONTROL.search(limpio) or _NO_PERMITIDOS.search(limpio):
        raise serializers.ValidationError(
            'Use texto legible sin HTML ni caracteres de control.'
        )
    limpio = re.sub(r'\s+', ' ', limpio).strip()
    minimo, maximo = LIMITES_TEXTO_WEB[campo]
    if len(limpio) < minimo:
        raise serializers.ValidationError(f'Debe tener al menos {minimo} caracteres.')
    if len(limpio) > maximo:
        raise serializers.ValidationError(f'No puede superar {maximo} caracteres.')
    return limpio


class ConfiguracionVisualActualizarSerializer(serializers.Serializer):
    tipo_cintillo = serializers.ChoiceField(choices=['GENERICO', 'FIJO'], required=False)
    nombre_empresa = serializers.CharField(
        required=False, allow_null=True, allow_blank=True, max_length=200
    )
    color_fondo = serializers.RegexField(
        r'^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$', required=False, allow_null=True,
        error_messages={'invalid': 'El color de fondo debe ser un hexadecimal válido (ej. #1E3A8A).'},
    )
    textos_web = serializers.DictField(required=False)

    def validate_nombre_empresa(self, valor):
        if valor is None:
            return None
        limpio = str(valor).strip()
        if not limpio:
            return None
        if len(limpio) < 2:
            raise serializers.ValidationError(
                'El nombre de la empresa debe tener al menos 2 caracteres.'
            )
        return limpio

    def validate_textos_web(self, valor):
        if not isinstance(valor, dict):
            raise serializers.ValidationError('La identidad del sistema debe ser un objeto.')
        desconocidos = set(valor) - set(TEXTOS_WEB_DEFECTO)
        if desconocidos:
            raise serializers.ValidationError(
                f"Campos de identidad no permitidos: {', '.join(sorted(desconocidos))}."
            )
        limpio = {}
        for campo, texto in valor.items():
            try:
                limpio[campo] = limpiar_texto_web(campo, texto)
            except serializers.ValidationError as exc:
                raise serializers.ValidationError({campo: exc.detail})
        return limpio

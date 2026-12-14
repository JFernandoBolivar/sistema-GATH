"""Reglas de texto por tipo de campo (defensa en profundidad de la API)."""
import pytest

from core.domain.validacion_texto import (
    validar_codigo_texto,
    validar_nombre_propio,
    validar_texto_institucional,
    validar_texto_medico,
)


def test_institucional_admite_nombres_y_rechaza_solo_numeros_o_simbolos():
    assert validar_texto_institucional("CONATEL") == "CONATEL"
    assert validar_texto_institucional("Instituto 20 de Octubre") == "INSTITUTO 20 DE OCTUBRE"
    with pytest.raises(ValueError, match="letra"):
        validar_texto_institucional("12345")
    with pytest.raises(ValueError, match="solo admite"):
        validar_texto_institucional("@@@")


def test_medico_admite_cifras_clinicas_pero_exige_letras():
    assert validar_texto_medico("Diabetes tipo 2") == "DIABETES TIPO 2"
    assert validar_texto_medico("COVID-19") == "COVID-19"
    assert validar_texto_medico("Alergia a penicilina (bencilpenicilina)") == (
        "ALERGIA A PENICILINA (BENCILPENICILINA)"
    )
    with pytest.raises(ValueError, match="letra"):
        validar_texto_medico("123")
    with pytest.raises(ValueError, match="solo admite"):
        validar_texto_medico("Asma 😷")


def test_nombres_de_persona_se_guardan_en_mayusculas():
    from core.domain.validacion_personas import validar_nombre

    assert validar_nombre("Juan Pérez") == "JUAN PÉREZ"
    assert validar_nombre("  maría   de los ángeles ") == "MARÍA DE LOS ÁNGELES"


def test_codigo_admite_letras_numeros_y_signos_de_codigo():
    assert validar_codigo_texto("US") == "US"
    assert validar_codigo_texto("38/40") == "38/40"
    assert validar_codigo_texto("  US  ") == "US"
    with pytest.raises(ValueError, match="solo admite"):
        validar_codigo_texto("US!")


def test_nombre_propio_rechaza_cifras_y_simbolos_raros():
    assert validar_nombre_propio("  guinea-bisáu ") == "GUINEA-BISÁU"
    assert validar_nombre_propio("HIJO (A)") == "HIJO (A)"
    assert validar_nombre_propio("Côte d'Ivoire") == "CÔTE D'IVOIRE"
    assert validar_nombre_propio("Timor-Leste") == "TIMOR-LESTE"
    assert validar_nombre_propio("") == ""
    with pytest.raises(ValueError, match="no números"):
        validar_nombre_propio("PAIS 2")
    with pytest.raises(ValueError, match="solo admite"):
        validar_nombre_propio("PAIS #1")
    with pytest.raises(ValueError, match="letra"):
        validar_nombre_propio("---")


def test_serializers_de_catalogos_rechazan_texto_invalido():
    from apps.personal.presentation.serializers.catalogos_soporte_serializers import (
        CategoriaWriteSerializer,
        PatologiaWriteSerializer,
    )

    patologia = PatologiaWriteSerializer(data={"patologia": "123", "categoria_id": 1})
    assert not patologia.is_valid()
    assert "letra" in str(patologia.errors["patologia"]).lower()

    categoria = CategoriaWriteSerializer(data={"nombre_categoria": "***"})
    assert not categoria.is_valid()

    valida = PatologiaWriteSerializer(data={"patologia": "Diabetes tipo 2", "categoria_id": 1})
    assert valida.is_valid(), valida.errors

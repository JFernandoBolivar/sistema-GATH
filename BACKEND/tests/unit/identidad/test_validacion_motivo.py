import pytest

from apps.identidad.infrastructure.serializers.administracion_serializers import (
    GuardarMatrizSerializer,
    GuardarOverridesSerializer,
)
from apps.identidad.infrastructure.serializers.cuenta_escritura_serializers import (
    ActualizarCuentaSerializer,
    CambiarCorreoAccesoSerializer,
    CambiarEstadoCuentaSerializer,
    RestablecerAccesoSerializer,
)
from core.domain.validacion_texto import validar_texto_motivo


def test_motivo_valido_se_acepta():
    assert (
        validar_texto_motivo("Desactivación por retiro autorizado, Resolución N° 045-2026.")
        == "Desactivación por retiro autorizado, Resolución N° 045-2026."
    )


@pytest.mark.parametrize(
    "valor",
    ["**********", "***////****", "//////////", "a/////////", "1234567890"],
)
def test_motivo_rechaza_simbolos_o_texto_no_legible(valor):
    with pytest.raises(ValueError):
        validar_texto_motivo(valor)


def test_serializers_de_identidad_rechazan_motivo_invalido():
    casos = [
        (GuardarOverridesSerializer, {"allow": [], "deny": [], "motivo": "***////"}),
        (GuardarMatrizSerializer, {"permisos": ["x.y"], "confirmar": True, "motivo": "//////////"}),
        (ActualizarCuentaSerializer, {"rol_id": 2, "motivo": "**********"}),
        (CambiarEstadoCuentaSerializer, {"is_active": False, "motivo": "**********"}),
        (CambiarCorreoAccesoSerializer, {"fuente": "OTRO", "correo": "a@b.co", "motivo": "**********"}),
        (RestablecerAccesoSerializer, {"motivo": "**********"}),
    ]
    for serializer_cls, datos in casos:
        serializer = serializer_cls(data=datos)
        assert not serializer.is_valid(), serializer_cls.__name__

"""D3/FIX-O46: endpoint que expone `puede_ver_carnet` al menú/pestaña.

La regla se calcula en el backend (política de alcance configurable); el
frontend solo consume este booleano.
"""
from unittest.mock import patch

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.autogestion.presentation.views.autogestion_views import MiCarnetAccesoView

pytestmark = pytest.mark.django_db

URL = "/api/v1/autogestion/mi-carnet/acceso/"
PATCH = (
    "apps.autogestion.presentation.views.autogestion_views."
    "RepoPortalTrabajadorORM.puede_ver_carnet"
)


class Usuario:
    is_authenticated = True
    is_active = True
    pk = 1

    def __init__(self, cedula: str | None = "99000302"):
        self.cedula_id = cedula

    def tiene_permiso(self, codigo: str) -> bool:
        return codigo == "autogestion.ver_propio"


def _request(cedula: str | None = "99000302"):
    peticion = APIRequestFactory().get(URL)
    force_authenticate(peticion, user=Usuario(cedula))
    return peticion


@pytest.mark.parametrize(
    ("alcance", "esperado"),
    [
        ("nadie", False),
        ("todos", True),
        ("activos", True),
        ("pasivos", False),
        ("usuarios_especificos", True),
    ],
)
def test_endpoint_refleja_la_decision_del_backend(alcance: str, esperado: bool):
    with patch(PATCH, return_value=esperado) as evaluar:
        respuesta = MiCarnetAccesoView.as_view()(_request())

    assert respuesta.status_code == 200
    assert respuesta.data["data"]["puede_ver_carnet"] is esperado
    evaluar.assert_called_once_with("99000302")


def test_sin_cedula_devuelve_404_claro():
    respuesta = MiCarnetAccesoView.as_view()(_request(cedula=None))

    assert respuesta.status_code == 404
    assert "expediente" in respuesta.data["message"].lower()


def _crear_trabajador(cedula: str, *, tipo_personal: str | None = None):
    from apps.cargos.infrastructure.models.cargo_models import (
        AsigTrabajoModel,
        DenominacionCargoEspecificoModel,
        DenominacionCargoModel,
    )
    from apps.catalogos.infrastructure.models.catalogo_models import (
        EstatusModel,
        NacionalidadModel,
        SexoModel,
        TipoNominaModel,
        TipoPersonalModel,
    )
    from apps.personal.infrastructure.models.personal_models import EmployeeModel

    NacionalidadModel.objects.get_or_create(pk=1, defaults={'codigo': 'V', 'nombre': 'Venezolana'})
    sexo, _ = SexoModel.objects.get_or_create(sexo='FEMENINO')
    estatus, _ = EstatusModel.objects.get_or_create(estatus='ACTIVO')
    nomina, _ = TipoNominaModel.objects.get_or_create(nomina='CONTRATADO', defaults={'es_activo': True})
    cargo, _ = DenominacionCargoModel.objects.get_or_create(cargo='ANALISTA')
    especifico, _ = DenominacionCargoEspecificoModel.objects.get_or_create(cargo='ANALISTA I')
    tipo = None
    if tipo_personal:
        tipo, _ = TipoPersonalModel.objects.get_or_create(tipo_personal=tipo_personal)
    empleado = EmployeeModel.objects.create(
        cedulaidentidad=cedula, nombres='PRUEBA', apellidos='CARRET',
        sexoid=sexo, nacionalidad_id=1,
    )
    AsigTrabajoModel.objects.create(
        codigo=f'C-{cedula}', employee_id=cedula,
        denominacioncargoid=cargo, denominacioncargoespecificoid=especifico,
        tiponominaid=nomina, estatusid=estatus, Tipo_personal=tipo,
    )
    return empleado


def _guardar_parametros(alcance: str, usuarios: str = ''):
    from apps.configuracion.infrastructure.models.parametro_model import ParametroSistemaModel

    for clave, valor in (
        ('carnetizacion.mi_carnet_alcance', alcance),
        ('carnetizacion.mi_carnet_usuarios', usuarios),
    ):
        ParametroSistemaModel.objects.update_or_create(
            clave=clave,
            defaults={
                'etiqueta': clave, 'descripcion': '', 'grupo': 'carnetizacion',
                'tipo': 'texto', 'valor': valor,
            },
        )


def _consultar(cedula: str) -> bool:
    respuesta = MiCarnetAccesoView.as_view()(_request(cedula))
    assert respuesta.status_code == 200, respuesta.data
    return respuesta.data['data']['puede_ver_carnet']


def test_la_politica_real_se_aplica_al_activo_y_al_pasivo():
    activo = '88001001'
    pasivo = '88001002'
    _crear_trabajador(activo)
    _crear_trabajador(pasivo, tipo_personal='PASIVO')

    _guardar_parametros('nadie')
    assert _consultar(activo) is False

    _guardar_parametros('todos')
    assert _consultar(activo) is True
    assert _consultar(pasivo) is True

    _guardar_parametros('activos')
    assert _consultar(activo) is True
    assert _consultar(pasivo) is False

    _guardar_parametros('pasivos')
    assert _consultar(activo) is False
    assert _consultar(pasivo) is True

    _guardar_parametros('usuarios_especificos', activo)
    assert _consultar(activo) is True
    assert _consultar(pasivo) is False

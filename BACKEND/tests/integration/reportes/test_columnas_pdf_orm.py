"""
Columnas opcionales por reporte sobre la BD de pruebas con el repositorio ORM
real: vivienda, datos de asignación, egreso/snapshot y datos del empleado.
"""
import datetime

import pytest
from django.utils import timezone

from apps.cargos.infrastructure.models.cargo_models import (
    AsigTrabajoModel,
    DenominacionCargoEspecificoModel,
    DenominacionCargoModel,
)
from apps.catalogos.infrastructure.models.catalogo_models import (
    EstatusModel,
    GradoModel,
    NacionalidadModel,
    PaisModel,
    ParentescoModel,
    SexoModel,
    TipoMovimientoModel,
    TipoNominaModel,
    TipoPersonalModel,
)
from apps.familiares.infrastructure.models.familiar_models import EmployeefamilyModel
from apps.organizacion.infrastructure.models.organizacion_models import (
    DependenciaModel,
    DireccionGeneralModel,
)
from apps.pasivos.infrastructure.models.pasivo_models import (
    CargoEgresadoModel,
    EmployeeEgresadoModel,
)
from apps.personal.infrastructure.models.catalogos_soporte_models import (
    CondicionViviendaModel,
)
from apps.personal.infrastructure.models.expediente_models import (
    AntecedenteServicioModel,
    DatosViviendaModel,
)
from apps.personal.infrastructure.models.personal_models import EmployeeModel
from apps.reportes.application.use_cases.exportar_reportes import (
    preparar_exportacion_reporte,
)
from apps.reportes.application.use_cases.generar_reportes import (
    generar_reporte_codigos,
    generar_reporte_familiares,
    generar_reporte_pasivos_actuales,
    generar_reporte_personal,
)
from apps.reportes.infrastructure.repositories.repo_reportes_orm import RepoReportesORM
from core.infrastructure.report_field_registry import ReportFieldRegistryORM

pytestmark = pytest.mark.django_db

HOY = datetime.date(2026, 10, 30)


@pytest.fixture
def escenario():
    NacionalidadModel.objects.get_or_create(pk=1, defaults={'codigo': 'V', 'nombre': 'Venezolana'})
    femenino = SexoModel.objects.create(sexo='F')
    masculino = SexoModel.objects.create(sexo='M')
    activo = EstatusModel.objects.create(estatus='ACTIVO')
    nomina = TipoNominaModel.objects.create(nomina='FIJO')
    grado = GradoModel.objects.create(grado='GRADO 1')
    cargo = DenominacionCargoModel.objects.create(cargo='ANALISTA')
    cargo_especifico = DenominacionCargoEspecificoModel.objects.create(cargo='ANALISTA I')
    dependencia = DependenciaModel.objects.create(Codigo='D1', dependencia='CONATEL')
    direccion = DireccionGeneralModel.objects.create(
        Codigo='DG1', direccion_general='OFICINA DE GESTION HUMANA', dependenciaId=dependencia,
    )
    condicion = CondicionViviendaModel.objects.create(condicion='ALQUILADA')
    pais = PaisModel.objects.create(nombre='Venezuela', codigo='VEN', es_venezuela=True)
    parentesco = ParentescoModel.objects.create(descripcion_parentesco='HIJO(A)')
    personal_activo = TipoPersonalModel.objects.create(tipo_personal='ACTIVO')
    motivo = TipoMovimientoModel.objects.create(movimiento='JUBILACION')

    personal_pasivo = TipoPersonalModel.objects.create(tipo_personal='PASIVO')
    pasivo = EmployeeModel.objects.create(
        cedulaidentidad='V300',
        nombres='Carlos',
        apellidos='Gómez',
        fecha_nacimiento=datetime.date(1985, 8, 15),
        total_anos_apn=20,
        sexoid=masculino,
    )
    DatosViviendaModel.objects.create(
        empleado=pasivo,
        direccion_exacta='Calle del Pasivo 45, Valencia',
        condicion_vivienda=condicion,
        pais=pais,
    )
    AsigTrabajoModel.objects.create(
        employee=pasivo,
        codigo='C-2',
        denominacioncargoid=cargo,
        denominacioncargoespecificoid=cargo_especifico,
        tiponominaid=nomina,
        estatusid=activo,
        Dependencia=dependencia,
        DireccionGeneral=direccion,
        gradoid=grado,
        Tipo_personal=personal_pasivo,
    )
    empleado = EmployeeModel.objects.create(
        cedulaidentidad='V100',
        nombres='Ana',
        apellidos='Pérez',
        fecha_nacimiento=datetime.date(1990, 5, 2),
        total_anos_apn=4.5,
        sexoid=femenino,
    )
    DatosViviendaModel.objects.create(
        empleado=empleado,
        direccion_exacta='Av. Principal, Residencia Los Ángeles, Caracas',
        condicion_vivienda=condicion,
        pais=pais,
    )
    asignacion = AsigTrabajoModel.objects.create(
        employee=empleado,
        codigo='C-1',
        denominacioncargoid=cargo,
        denominacioncargoespecificoid=cargo_especifico,
        tiponominaid=nomina,
        estatusid=activo,
        Dependencia=dependencia,
        DireccionGeneral=direccion,
        gradoid=grado,
        Tipo_personal=personal_activo,
    )
    familiar = EmployeefamilyModel.objects.create(
        employeecedula=empleado,
        cedulaFamiliar='V200',
        primer_nombre='Luis',
        segundo_nombre='Alberto',
        primer_apellido='Pérez',
        segundo_apellido='Gómez',
        parentesco=parentesco,
        fechanacimiento=datetime.date(2015, 3, 4),
        sexo=masculino,
        mismo_ente=False,
        heredero=True,
        orden_hijo=2,
    )
    AntecedenteServicioModel.objects.create(
        empleado=pasivo,
        fecha_ingreso=datetime.date(2020, 1, 1),
    )
    egreso = EmployeeEgresadoModel.objects.create(
        employee=pasivo,
        fechaingresoorganismo=datetime.date(2019, 1, 1),
        motivo_egreso=motivo,
        fecha_egreso=timezone.make_aware(datetime.datetime(2024, 6, 30, 12, 0)),
    )
    CargoEgresadoModel.objects.create(
        egreso=egreso,
        codigo='C-EGR-1',
        denominacioncargoid=cargo,
        denominacioncargoespecificoid=cargo_especifico,
        gradoId=grado,
        tipoNominaId=nomina,
        tipoPersonalId=personal_pasivo,
        dependenciaId=dependencia,
        direccionGeneralId=direccion,
    )
    return {
        'empleado': empleado,
        'pasivo': pasivo,
        'asignacion': asignacion,
        'familiar': familiar,
        'condicion': condicion,
        'egreso': egreso,
        'repo': RepoReportesORM(),
        'registro': ReportFieldRegistryORM(),
    }


def test_trabajadores_expone_fecha_nacimiento_direccion_y_asignacion(escenario):
    claves = [
        'cedula', 'nombres', 'apellidos', 'fecha_nacimiento', 'direccion_exacta',
        'condicion_vivienda', 'tipo_personal', 'cargo_especifico', 'grado',
        'dependencia',
    ]
    dto = generar_reporte_personal(
        escenario['repo'],
        filtros={},
        registro=escenario['registro'],
        puede_filtrar_estructura=True,
        limite=10,
        hoy=HOY,
        columnas=set(claves),
    )
    fila = dto.filas[0]
    assert fila['direccion_exacta'] == 'Av. Principal, Residencia Los Ángeles, Caracas'
    assert fila['condicion_vivienda'] == 'ALQUILADA'
    assert fila['tipo_personal'] == 'ACTIVO'
    assert fila['cargo_especifico'] == 'ANALISTA I'
    assert fila['grado'] == 'GRADO 1'
    assert fila['dependencia'] == 'CONATEL'
    preparada = preparar_exportacion_reporte('personal_activo', dto, claves)
    assert preparada.filas[0]['fecha_nacimiento'] == '02/05/1990'
    # Las estadísticas no dependen de que «sexo» esté entre las columnas pedidas.
    assert preparada.estadisticas['Femenino'] == 1


def test_familiares_expone_datos_del_familiar_y_del_trabajador(escenario):
    claves_familiar = [
        'cedula_empleado', 'nombre_empleado', 'cedula_familiar', 'nombre_familiar',
        'segundo_nombre', 'segundo_apellido', 'mismo_ente', 'heredero', 'orden_hijo',
    ]
    dto = generar_reporte_familiares(
        escenario['repo'],
        filtros={},
        limite=10,
        condicion='ACTIVO',
        registro=escenario['registro'],
        puede_filtrar_estructura=True,
        hoy=HOY,
        columnas=set(claves_familiar),
    )
    assert dto.filas
    preparada = preparar_exportacion_reporte('familiares_activos', dto, claves_familiar)
    fila = preparada.filas[0]
    assert fila['segundo_nombre'] == 'Alberto'
    assert fila['segundo_apellido'] == 'Gómez'
    assert fila['mismo_ente'] == 'No'
    assert fila['heredero'] == 'Sí'

    claves_trabajador = [
        'cedula_empleado', 'nombre_empleado', 'cedula_familiar', 'nombre_familiar',
        'sexo_empleado', 'fecha_nacimiento_empleado', 'tipo_nomina', 'cargo',
        'direccion_exacta_empleado', 'condicion_vivienda_empleado',
    ]
    dto = generar_reporte_familiares(
        escenario['repo'],
        filtros={},
        limite=10,
        condicion='ACTIVO',
        registro=escenario['registro'],
        puede_filtrar_estructura=True,
        hoy=HOY,
        columnas=set(claves_trabajador),
    )
    preparada = preparar_exportacion_reporte('familiares_activos', dto, claves_trabajador)
    fila = preparada.filas[0]
    assert fila['sexo_empleado'] == 'F'
    assert fila['fecha_nacimiento_empleado'] == '02/05/1990'
    assert fila['tipo_nomina'] == 'FIJO'
    assert fila['cargo'] == 'ANALISTA'
    assert fila['direccion_exacta_empleado'].startswith('Av. Principal')
    assert fila['condicion_vivienda_empleado'] == 'ALQUILADA'


def test_egresados_expone_motivo_fecha_ingreso_y_snapshot(escenario):
    claves_egreso = [
        'cedula', 'nombres', 'apellidos', 'motivo_egreso', 'fecha_ingreso',
        'ultimo_cargo', 'cargo_especifico', 'grado', 'tipo_nomina', 'dependencia',
        'direccion_general',
    ]
    dto = generar_reporte_pasivos_actuales(
        escenario['repo'],
        filtros={},
        registro=escenario['registro'],
        puede_filtrar_estructura=True,
        limite=10,
        hoy=HOY,
        columnas=set(claves_egreso),
    )
    fila = next(f for f in dto.filas if f['cedula'] == 'V300')
    assert fila['motivo_egreso'] == 'JUBILACION'
    assert fila['ultimo_cargo'] == 'ANALISTA'
    assert fila['cargo_especifico'] == 'ANALISTA I'
    assert fila['grado'] == 'GRADO 1'
    assert fila['tipo_nomina'] == 'FIJO'
    assert fila['dependencia'] == 'CONATEL'
    assert fila['direccion_general'] == 'OFICINA DE GESTION HUMANA'
    preparada = preparar_exportacion_reporte('pasivos', dto, claves_egreso)
    fila_preparada = next(f for f in preparada.filas if f['cedula'] == 'V300')
    assert fila_preparada['fecha_ingreso'] == '01/01/2020'

    claves_persona = ['cedula', 'nombres', 'apellidos', 'fecha_nacimiento', 'direccion_exacta']
    dto_persona = generar_reporte_pasivos_actuales(
        escenario['repo'],
        filtros={},
        registro=escenario['registro'],
        puede_filtrar_estructura=True,
        limite=10,
        hoy=HOY,
        columnas=set(claves_persona),
    )
    preparada_persona = preparar_exportacion_reporte('pasivos', dto_persona, claves_persona)
    fila_persona = next(f for f in preparada_persona.filas if f['cedula'] == 'V300')
    assert fila_persona['fecha_nacimiento'] == '15/08/1985'
    assert fila_persona['direccion_exacta'] == 'Calle del Pasivo 45, Valencia'


def test_cargos_expone_estructura_y_datos_del_empleado(escenario):
    claves = [
        'cedula', 'empleado', 'dependencia', 'direccion_general', 'tipo_personal',
        'sexo', 'fecha_nacimiento', 'nombres', 'apellidos',
    ]
    dto = generar_reporte_codigos(
        escenario['repo'], filtros={}, limite=10, columnas=set(claves),
    )
    assert dto.filas
    fila = dto.filas[0]
    assert fila['dependencia'] == 'CONATEL'
    assert fila['direccion_general'] == 'OFICINA DE GESTION HUMANA'
    assert fila['tipo_personal'] == 'ACTIVO'
    assert fila['sexo'] == 'F'
    assert fila['fecha_nacimiento'] == datetime.date(1990, 5, 2)
    assert fila['nombres'] == 'Ana'
    assert fila['apellidos'] == 'Pérez'
    preparada = preparar_exportacion_reporte('codigos', dto, claves)
    assert preparada.filas[0]['sexo'] == 'F'
    assert preparada.filas[0]['fecha_nacimiento'] == '02/05/1990'

"""
Catálogo puro de columnas configurables de PDFs de reportes.

Cubre defaults, obligatorias (cédula y nombre), catálogo permitido, límite de
columnas, ancho útil, orden y formato de presentación.
"""
from datetime import date

import pytest

from apps.reportes.application.catalogos.columnas_reporte import (
    ANCHO_UTIL_PDF_MM,
    MAX_COLUMNAS_PDF,
    DefinicionColumna,
    columnas_obligatorias,
    columnas_por_defecto,
    definiciones_resueltas,
    formatear_filas_para_exportacion,
    formatear_valor,
    resolver_columnas_reporte,
)
from apps.reportes.application.dtos.reportes_dtos import ResultadoReporteDTO
from apps.reportes.application.use_cases.exportar_reportes import (
    preparar_exportacion_reporte,
)
from core.domain.exceptions import ValidationError

DEFAULTS = {
    'personal_activo': [
        '#', 'codigo', 'cedula', 'nombres', 'apellidos', 'fecha_ingreso',
        'sexo', 'tipo_nomina', 'cargo', 'organismo_adscrito',
    ],
    'pasivos': [
        '#', 'cedula', 'nombres', 'apellidos', 'tipo_pasivo', 'pais',
        'fecha_egreso', 'contacto',
    ],
    'familiares_activos': [
        '#', 'cedula_empleado', 'nombre_empleado', 'cedula_familiar',
        'nombre_familiar', 'parentesco', 'fecha_nacimiento', 'sexo',
    ],
    'codigos': [
        '#', 'codigo', 'cedula', 'empleado', 'cargo', 'cargo_especifico',
        'grado', 'tipo_nomina', 'organismo_adscrito', 'estatus',
    ],
}

OBLIGATORIAS = {
    'personal_activo': ['cedula', 'nombres', 'apellidos'],
    'pasivos': ['cedula', 'nombres', 'apellidos'],
    'familiares_activos': [
        'cedula_empleado', 'nombre_empleado', 'cedula_familiar', 'nombre_familiar',
    ],
    'codigos': ['cedula', 'empleado'],
}


@pytest.mark.parametrize('tipo', sorted(DEFAULTS))
def test_defaults_y_obligatorias_por_reporte(tipo):
    assert columnas_por_defecto(tipo) == DEFAULTS[tipo]
    assert columnas_obligatorias(tipo) == OBLIGATORIAS[tipo]
    assert resolver_columnas_reporte(tipo, None) == DEFAULTS[tipo]


def test_ejemplo_trabajadores_sin_nomina_con_fecha_y_direccion_cabe():
    seleccion = [
        '#', 'codigo', 'cedula', 'nombres', 'apellidos', 'fecha_ingreso',
        'sexo', 'cargo', 'organismo_adscrito', 'fecha_nacimiento',
        'direccion_exacta',
    ]
    assert len(seleccion) == 11
    assert resolver_columnas_reporte('personal_activo', seleccion) == seleccion


def test_acepta_lista_y_texto_separado_por_comas_con_orden():
    seleccion = ['cedula', 'nombres', 'apellidos', 'fecha_nacimiento']
    assert resolver_columnas_reporte('personal_activo', 'cedula,nombres,apellidos,fecha_nacimiento') == seleccion
    assert resolver_columnas_reporte('personal_activo', seleccion) == seleccion


@pytest.mark.parametrize(
    'seleccion, mensaje',
    [
        ([], 'al menos una columna'),
        (['cedula', 'cedula', 'nombres', 'apellidos'], 'duplicadas'),
        (['nombres', 'apellidos'], 'obligatorias'),
        (['cedula', 'nombres', 'apellidos', 'no_existe'], 'no válidas'),
    ],
)
def test_rechaza_selecciones_invalidas(seleccion, mensaje):
    with pytest.raises(ValidationError, match=mensaje):
        resolver_columnas_reporte('personal_activo', seleccion)


def test_rechaza_mas_del_maximo_de_columnas():
    seleccion = DEFAULTS['personal_activo'] + ['grado', 'estatus']
    assert len(seleccion) > MAX_COLUMNAS_PDF
    with pytest.raises(ValidationError, match='máximo 11 columnas'):
        resolver_columnas_reporte('personal_activo', seleccion)


def test_rechaza_seleccion_que_no_cabe_en_ancho_util():
    seleccion = [
        'cedula', 'nombres', 'apellidos', 'direccion_exacta', 'cargo',
        'cargo_especifico', 'organismo_adscrito', 'direccion_general',
        'direccion_linea', 'dependencia', 'municipio_residencia',
    ]
    definiciones = {d.clave: d for d in definiciones_resueltas('personal_activo', seleccion)}
    assert sum(definiciones[c].ancho_min_mm for c in seleccion) > ANCHO_UTIL_PDF_MM
    with pytest.raises(ValidationError, match='no cabe en el ancho'):
        resolver_columnas_reporte('personal_activo', seleccion)


def test_rechaza_clave_desconocida_y_tipo_sin_catalogo():
    with pytest.raises(ValidationError, match='no válidas'):
        resolver_columnas_reporte('codigos', ['cedula', 'empleado', 'inventada'])
    with pytest.raises(ValidationError, match='sin columnas configurables'):
        resolver_columnas_reporte('vacantes', None)


def test_respeta_orden_solicitado():
    seleccion = ['apellidos', 'cedula', 'nombres', 'cargo']
    resueltas = resolver_columnas_reporte('personal_activo', seleccion)
    assert resueltas == seleccion
    definiciones = definiciones_resueltas('personal_activo', resueltas)
    assert [d.clave for d in definiciones] == seleccion


def test_formateo_de_fecha_booleano_y_vacios():
    fecha = DefinicionColumna('f', 'Fecha', 19, 'persona', formato='fecha')
    booleano = DefinicionColumna('b', 'Booleano', 14, 'familiar', formato='booleano')
    texto = DefinicionColumna('t', 'Texto', 20, 'persona')

    assert formatear_valor(fecha, date(1990, 5, 2)) == '02/05/1990'
    assert formatear_valor(fecha, '1990-05-02') == '02/05/1990'
    assert formatear_valor(fecha, None) == '—'
    assert formatear_valor(booleano, True) == 'Sí'
    assert formatear_valor(booleano, False) == 'No'
    assert formatear_valor(texto, '') == '—'

    filas = [{'cedula': 'V1', 'nombres': 'Ana', 'apellidos': 'Pérez', 'fecha_nacimiento': date(1990, 5, 2)}]
    formateadas = formatear_filas_para_exportacion(
        filas, definiciones_resueltas('personal_activo', ['cedula', 'nombres', 'apellidos', 'fecha_nacimiento']),
    )
    assert formateadas[0]['fecha_nacimiento'] == '02/05/1990'


def test_preparar_exportacion_mantiene_estadisticas_aunque_se_oculten_columnas():
    dto = ResultadoReporteDTO(
        titulo='Reporte de Trabajadores',
        columnas=['#', 'cedula', 'nombres', 'apellidos', 'sexo', 'total_anos_apn'],
        filas=[
            {
                '#': '1', 'cedula': 'V1', 'nombres': 'Ana', 'apellidos': 'Pérez',
                'sexo': 'FEMENINO', 'total_anos_apn': 4.5, 'apn_aviso': '',
            },
        ],
        total_registros=1,
        metadatos={},
    )
    preparada = preparar_exportacion_reporte('personal_activo', dto, ['cedula', 'nombres', 'apellidos'])
    assert preparada.claves == ['cedula', 'nombres', 'apellidos']
    assert preparada.estadisticas == {'Total Empleados': 1, 'Masculino': 0, 'Femenino': 1}
    assert preparada.filas[0]['sexo'] == 'F'
    assert 'apn_aviso' not in preparada.filas[0]


def test_preparar_exportacion_incluye_opcionales_formateados():
    dto = ResultadoReporteDTO(
        titulo='Reporte de Trabajadores',
        columnas=['cedula', 'nombres', 'apellidos'],
        filas=[{
            'cedula': 'V1', 'nombres': 'Ana', 'apellidos': 'Pérez',
            'fecha_nacimiento': date(1990, 5, 2), 'direccion_exacta': 'Av. Principal',
        }],
        total_registros=1,
        metadatos={},
    )
    preparada = preparar_exportacion_reporte(
        'personal_activo', dto, ['cedula', 'nombres', 'apellidos', 'fecha_nacimiento', 'direccion_exacta'],
    )
    assert preparada.filas[0]['fecha_nacimiento'] == '02/05/1990'
    assert preparada.filas[0]['direccion_exacta'] == 'Av. Principal'
    assert preparada.definiciones_pdf[-1]['etiqueta'] == 'Dirección exacta'

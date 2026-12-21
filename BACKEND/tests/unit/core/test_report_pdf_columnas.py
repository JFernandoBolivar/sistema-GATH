"""
Motor PDF con columnas configurables: reparto de anchos, envoltura y paginación.
Puro: ReportLab, sin Django ni BD.
"""
import pytest
from reportlab.lib.units import mm

from apps.reportes.application.catalogos.columnas_reporte import (
    definiciones_resueltas,
)
from apps.reportes.application.dtos.reportes_dtos import ResultadoReporteDTO
from apps.reportes.application.use_cases.exportar_reportes import preparar_exportacion_reporte
from core.infrastructure.pdf.pdf_components import create_data_table
from core.infrastructure.pdf.pdf_styles import PAGE_CONFIG
from core.infrastructure.pdf.report_pdf import generar_reporte_pdf
from core.infrastructure.pdf.tabla_columnas import calcular_anchos_columnas


def _definiciones(claves):
    return [d.como_dict() for d in definiciones_resueltas('personal_activo', claves)]


def test_calcular_anchos_suma_exacta_y_respeta_minimos():
    definiciones = _definiciones(['#', 'cedula', 'nombres', 'apellidos', 'direccion_exacta'])
    ancho = (
        PAGE_CONFIG['landscape']['pagesize'][0]
        - PAGE_CONFIG['landscape']['leftMargin']
        - PAGE_CONFIG['landscape']['rightMargin']
    )
    anchos = calcular_anchos_columnas(definiciones, ancho)
    assert sum(anchos) == pytest.approx(ancho, abs=1e-6)
    for ancho_columna, definicion in zip(anchos, definiciones):
        assert ancho_columna >= definicion['ancho_min_mm'] * mm - 1e-6


def test_calcular_anchos_rechaza_si_no_cabe():
    definiciones = _definiciones(['cedula', 'nombres', 'apellidos', 'direccion_exacta'])
    minimo = sum(d['ancho_min_mm'] for d in definiciones) * mm
    with pytest.raises(ValueError, match='no cabe'):
        calcular_anchos_columnas(definiciones, minimo - 1)


def test_generar_pdf_configurable_con_texto_largo_y_muchas_filas():
    claves = ['#', 'cedula', 'nombres', 'apellidos', 'fecha_nacimiento', 'direccion_exacta']
    direccion = (
        'Avenida Principal de la Urbanización, edificio residencial con nombre muy largo '
        'sin espacios: ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    )
    filas = [
        {
            '#': str(i + 1),
            'cedula': f'V{100000 + i}',
            'nombres': f'Nombre {i}',
            'apellidos': 'Apellido Compuesto',
            'fecha_nacimiento': '02/05/1990',
            'direccion_exacta': direccion,
        }
        for i in range(45)
    ]
    preparada = preparar_exportacion_reporte(
        'personal_activo',
        ResultadoReporteDTO(
            titulo='Reporte de Trabajadores', columnas=claves, filas=filas,
            total_registros=len(filas), metadatos={},
        ),
        claves,
    )
    pdf = generar_reporte_pdf(
        'Reporte de Trabajadores',
        preparada.claves,
        preparada.filas,
        definiciones_columnas=preparada.definiciones_pdf,
        estadisticas=preparada.estadisticas,
    )
    assert pdf.startswith(b'%PDF')
    assert len(pdf) > 2000


def test_tabla_configurable_no_supera_ancho_disponible():
    claves = ['#', 'cedula', 'nombres', 'apellidos', 'direccion_exacta']
    definiciones = _definiciones(claves)
    ancho = (
        PAGE_CONFIG['landscape']['pagesize'][0]
        - PAGE_CONFIG['landscape']['leftMargin']
        - PAGE_CONFIG['landscape']['rightMargin']
    )
    anchos = calcular_anchos_columnas(definiciones, ancho)
    tabla = create_data_table(
        claves,
        [{'#': '1', 'cedula': 'V1', 'nombres': 'Ana', 'apellidos': 'Pérez',
          'direccion_exacta': 'X' * 300}],
        col_widths=anchos,
        definiciones=definiciones,
    )
    ancho_tabla, alto_tabla = tabla.wrap(ancho, 500 * mm)
    assert ancho_tabla <= ancho + 0.01
    assert alto_tabla > 0


def test_generar_pdf_falla_si_falta_definicion():
    with pytest.raises(ValueError, match='Falta la definición'):
        generar_reporte_pdf(
            'T', ['cedula', 'otra'], [{'cedula': 'V1', 'otra': 'x'}],
            definiciones_columnas=_definiciones(['cedula', 'nombres', 'apellidos']),
        )

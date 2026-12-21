"""Contrato tipográfico mínimo de los PDF institucionales (auditoría 2026-12-21)."""
from reportlab.lib.units import mm
from reportlab.platypus import Table

from core.infrastructure.pdf.pdf_components import create_data_table
from core.infrastructure.pdf.pdf_styles import FONTS, get_paragraph_styles, get_table_style


def _comandos(estilo) -> dict:
    return {comando[0]: comando[1:] for comando in estilo.getCommands()}


def test_tamanos_minimos_legibles_en_estilos_compartidos():
    assert FONTS['table_cell'][1] >= 8
    assert FONTS['header_cell'][1] >= 8
    assert FONTS['body'][1] >= 9
    assert FONTS['tiny'][1] >= 7.5
    assert FONTS['section'][1] >= 10.5


def test_interlineado_suficiente_en_textos_y_tablas():
    estilos = get_paragraph_styles()
    for nombre in ('Body', 'TableCell', 'TableCellCenter', 'TableCellRight', 'TableHeader', 'SectionTitle'):
        estilo = estilos[nombre]
        assert estilo.leading >= estilo.fontSize * 1.25, nombre
    assert estilos['Title'].leading >= estilos['Title'].fontSize * 1.2


def test_tablas_con_espaciado_interno_y_encabezado_repetido():
    comandos = _comandos(get_table_style())
    assert comandos['TOPPADDING'][2] >= 4
    assert comandos['BOTTOMPADDING'][2] >= 4
    assert comandos['LEFTPADDING'][2] >= 5

    tabla = create_data_table(
        ['#', 'Nombre'], [{'#': 1, 'Nombre': 'Ana'}], col_widths=[15 * mm, 80 * mm],
    )
    assert isinstance(tabla, Table)
    assert tabla.repeatRows == 1
    # Las filas no se parten a mitad: se evita un encabezado huérfano al pie de página.
    assert tabla.splitInRow == 0

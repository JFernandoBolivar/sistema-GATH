"""
Estilos y configuración de página para el motor de reportes PDF (Fase 2.4
del plan de reparación, `PLAN_REPARACION_GATH.md`; R-06/R-07 del plan
original: consolidación de los dos motores duplicados de `RAC/services/pdf/`
y `CARNETIZACION/services/`).

Réplica funcional de `RAC/services/pdf/templates/styles.py`.
"""
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import TableStyle

from core.infrastructure.pdf.fuentes import FUENTE, FUENTE_NEGRITA
from core.infrastructure.pdf.paleta import AZUL_CLARO, AZUL_CONATEL, AZUL_INTERMEDIO

COLORS = {
    'primary': AZUL_CONATEL,
    'secondary': AZUL_INTERMEDIO,
    'text': colors.HexColor('#111827'),
    'muted': colors.HexColor('#4B5563'),
    'border': colors.HexColor('#D5DAE3'),
    'header_bg': colors.HexColor('#F5F7FA'),
    'row_alt': colors.HexColor('#FAFBFD'),
    'stats_bg': AZUL_CLARO,
    'white': colors.white,
    'black': colors.black,
}

# Escala tipográfica única de los PDF institucionales (pt).
# Mínimos: cuerpo de tabla >= 8 pt y textos auxiliares >= 7.5 pt.
FONTS = {
    'title': (FUENTE_NEGRITA, 15),
    'subtitle': (FUENTE_NEGRITA, 11),
    'section': (FUENTE_NEGRITA, 10.5),
    'body': (FUENTE, 9.5),
    'small': (FUENTE, 8.5),
    'tiny': (FUENTE, 7.5),
    'header_cell': (FUENTE_NEGRITA, 8),
    'table_cell': (FUENTE, 8),
}

PAGE_CONFIG = {
    'portrait': {
        'pagesize': A4,
        'leftMargin': 20 * mm,
        'rightMargin': 20 * mm,
        'topMargin': 35 * mm,
        'bottomMargin': 25 * mm,
    },
    'landscape': {
        'pagesize': landscape(A4),
        'leftMargin': 15 * mm,
        'rightMargin': 15 * mm,
        'topMargin': 30 * mm,
        'bottomMargin': 22 * mm,
    },
}


def get_paragraph_styles() -> dict:
    getSampleStyleSheet()  # registra los estilos base una sola vez por proceso
    return {
        'Title': ParagraphStyle(
            name='ReporteTitle', fontName=FONTS['title'][0], fontSize=FONTS['title'][1],
            leading=19, textColor=COLORS['primary'], alignment=TA_CENTER, spaceAfter=8,
        ),
        'Subtitle': ParagraphStyle(
            name='ReporteSubtitle', fontName=FONTS['subtitle'][0], fontSize=FONTS['subtitle'][1],
            leading=14, textColor=COLORS['text'], alignment=TA_LEFT, spaceAfter=4,
        ),
        'SectionTitle': ParagraphStyle(
            name='ReporteSectionTitle', fontName=FONTS['section'][0], fontSize=FONTS['section'][1],
            leading=13.5, textColor=COLORS['primary'], alignment=TA_LEFT,
            spaceBefore=8, spaceAfter=4,
        ),
        'Body': ParagraphStyle(
            name='ReporteBody', fontName=FONTS['body'][0], fontSize=FONTS['body'][1],
            leading=13, textColor=COLORS['text'], alignment=TA_LEFT,
        ),
        'TableHeader': ParagraphStyle(
            name='ReporteTableHeader', fontName=FONTS['header_cell'][0],
            fontSize=FONTS['header_cell'][1], leading=10.5,
            textColor=COLORS['text'], alignment=TA_CENTER, splitLongWords=1,
        ),
        'TableCell': ParagraphStyle(
            name='ReporteTableCell', fontName=FONTS['table_cell'][0],
            fontSize=FONTS['table_cell'][1], leading=10.5,
            textColor=COLORS['text'], alignment=TA_LEFT, splitLongWords=1,
        ),
        'TableCellCenter': ParagraphStyle(
            name='ReporteTableCellCenter', fontName=FONTS['table_cell'][0],
            fontSize=FONTS['table_cell'][1], leading=10.5,
            textColor=COLORS['text'], alignment=TA_CENTER, splitLongWords=1,
        ),
        'TableCellRight': ParagraphStyle(
            name='ReporteTableCellRight', fontName=FONTS['table_cell'][0],
            fontSize=FONTS['table_cell'][1], leading=10.5,
            textColor=COLORS['text'], alignment=TA_RIGHT, splitLongWords=1,
        ),
        'CenterSmall': ParagraphStyle(
            name='ReporteCenterSmall', fontName=FONTS['small'][0], fontSize=FONTS['small'][1],
            leading=11, textColor=COLORS['muted'], alignment=TA_CENTER,
        ),
        'StatsLabel': ParagraphStyle(
            name='ReporteStatsLabel', fontName=FUENTE_NEGRITA, fontSize=8, leading=10,
            textColor=COLORS['muted'], alignment=TA_CENTER,
        ),
        'StatsValue': ParagraphStyle(
            name='ReporteStatsValue', fontName=FUENTE_NEGRITA, fontSize=12.5, leading=15,
            textColor=COLORS['primary'], alignment=TA_CENTER,
        ),
    }


def get_table_style() -> TableStyle:
    return TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), COLORS['header_bg']),
        ('TEXTCOLOR', (0, 0), (-1, 0), COLORS['text']),
        ('FONTNAME', (0, 0), (-1, 0), FONTS['header_cell'][0]),
        ('FONTSIZE', (0, 0), (-1, 0), FONTS['header_cell'][1]),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 5),
        ('TOPPADDING', (0, 0), (-1, 0), 5),
        ('FONTNAME', (0, 1), (-1, -1), FONTS['table_cell'][0]),
        ('FONTSIZE', (0, 1), (-1, -1), FONTS['table_cell'][1]),
        ('TEXTCOLOR', (0, 1), (-1, -1), COLORS['text']),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 4),
        ('TOPPADDING', (0, 1), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, COLORS['border']),
        ('LINEBELOW', (0, 0), (-1, 0), 0.9, COLORS['primary']),
    ])

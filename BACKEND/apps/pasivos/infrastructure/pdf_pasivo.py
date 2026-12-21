"""
Generador del PDF de expediente de un trabajador pasivo, migrado desde
`NextJS/src/modules/pasivos/ui/pdf/reporte-pasivo-pdf.tsx` (@react-pdf/
renderer, cliente) a backend con ReportLab -- mismo motor y cintillo
configurable que ya usan `apps.reportes`/`apps.puntocuenta`
(`core/infrastructure/pdf/pdf_components.py` +
`apps.configuracion.infrastructure.pdf_config.construir_config_pdf()`).

`PasivoDTO` ya trae todos los nombres de catálogo resueltos (mismo mapper
compartido con `apps.personal`, ver `construir_expediente()`), así que este
módulo solo formatea, no resuelve ningún ID. La maquetación usa el mismo
sistema tipográfico que el expediente del empleado activo.
"""
from datetime import datetime
from io import BytesIO

from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Spacer

from apps.configuracion.infrastructure.pdf_config import construir_config_pdf
from apps.pasivos.application.dtos.pasivos_dtos import PasivoDTO
from core.infrastructure.pdf.expediente_estilos import (
    grilla,
    nota_gris,
    seccion,
    tabla,
)
from core.infrastructure.pdf.pdf_components import create_header, draw_footer
from core.infrastructure.pdf.pdf_styles import PAGE_CONFIG


def _val(v) -> str:
    return str(v) if v not in (None, "") else "N/A"


def _fecha(v) -> str:
    if not v:
        return "N/A"
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).strftime("%d/%m/%Y")
    except ValueError:
        return str(v)


def _lista_nombres(nombres: list[str] | None) -> str:
    return ", ".join(n for n in (nombres or []) if n) or "Ninguna"


def _apn(valor) -> str:
    if not valor:
        return "Sin datos"
    return f"{valor['years']}a {valor['months']}m {valor['days']}d"


def construir_pdf_expediente_pasivo(dto: PasivoDTO) -> bytes:
    generado_en = datetime.now()
    page_config = PAGE_CONFIG['portrait']
    buffer = BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=page_config['pagesize'],
        leftMargin=page_config['leftMargin'],
        rightMargin=page_config['rightMargin'],
        topMargin=page_config['topMargin'],
        bottomMargin=page_config['bottomMargin'],
        title=f"Expediente de pasivo {dto.cedula}",
        author='GATH - CONATEL',
        subject=f"Expediente generado el {generado_en.strftime('%d/%m/%Y %H:%M')}",
    )
    ancho = doc.width

    vivienda = dto.datos_vivienda or {}
    salud = dto.perfil_salud or {}
    fisico = dto.perfil_fisico or {}

    story = []
    story += seccion('Datos personales', grilla([
        ('Cédula de Identidad', dto.cedula),
        ('Nombres y Apellidos', dto.nombre_completo),
        ('Tipo de nómina', dto.tipo_pasivo),
        ('Tipo de jubilación o pensión', _val(dto.motivo_egreso or dto.tipo_pasivo)),
        ('Fecha de vigencia', _fecha(dto.fecha_egreso)),
        ('Resolución', _val(dto.resolucion)),
        ('Dirección de habitación', _val(vivienda.get('direccion_exacta'))),
    ], ancho), ancho)

    if dto.formacion_academica:
        filas = [
            [
                str(idx + 1),
                _val(fa.get('nivel_academico_nombre')),
                _val(fa.get('carrera_nombre')),
                _val(fa.get('mencion_nombre')),
                _val(fa.get('institucion_nombre')),
            ]
            for idx, fa in enumerate(dto.formacion_academica)
        ]
        cuerpo = tabla(
            ['#', 'Nivel académico', 'Carrera', 'Mención', 'Institución'],
            filas, [4, 19, 28, 19, 30], ancho,
        )
    else:
        cuerpo = nota_gris('Sin formación académica registrada.')
    story += seccion('Formación académica', cuerpo, ancho)

    if dto.cargos_historial:
        filas = []
        for idx, c in enumerate(dto.cargos_historial):
            dependencia = (
                c.get('coordinacion_nombre')
                or c.get('direccion_linea_nombre')
                or c.get('direccion_general_nombre')
                or c.get('dependencia_nombre')
            )
            filas.append([
                str(idx + 1),
                _val(c.get('codigo')),
                _val(c.get('denominacioncargoespecifico_nombre')),
                _val(c.get('tipo_nomina_nombre')),
                _val(dependencia),
            ])
        cuerpo = tabla(
            ['#', 'Código', 'Cargo específico', 'Nómina', 'Oficina/Gerencia'],
            filas, [4, 13, 30, 17, 36], ancho,
        )
    else:
        cuerpo = nota_gris('Sin cargos registrados.')
    story += seccion('Historial de cargos (al momento del egreso)', cuerpo, ancho)

    if dto.antecedentes:
        filas = [
            [
                str(idx + 1),
                _fecha(a.get('fecha_ingreso')),
                _fecha(a.get('fecha_egreso')) if a.get('fecha_egreso') else 'Presente',
                _val(a.get('organismo_nombre')),
            ]
            for idx, a in enumerate(dto.antecedentes)
        ]
        cuerpo = tabla(
            ['#', 'Fecha ingreso', 'Fecha egreso', 'Organismo'],
            filas, [4, 16, 16, 64], ancho,
        )
    else:
        cuerpo = nota_gris('Sin antecedentes registrados.')
    story += seccion('Antecedentes laborales', cuerpo, ancho)
    story.append(Spacer(1, 6))
    story.append(grilla([
        ('Antecedentes (ciclos cerrados)', _apn(dto.apn_antecedentes)),
        ('Tiempo en CONATEL (en curso)', _apn(dto.apn_en_curso) if dto.apn_en_curso else 'Sin periodo en curso'),
        ('Total APN', _apn(dto.apn_total)),
    ] + ([('Aviso', 'Fecha de ingreso pendiente: el total APN está incompleto.')] if dto.apn_incompleto else []), ancho))

    story += seccion('Salud y bienestar', grilla([
        ('Grupo sanguíneo', _val(salud.get('grupo_sanguineo_nombre'))),
        ('Alergias', _lista_nombres(salud.get('alergias_nombres'))),
        ('Patologías crónicas', _lista_nombres(salud.get('patologias_cronicas_nombres'))),
        ('Discapacidades', _lista_nombres(salud.get('discapacidades_nombres'))),
        ('Talla de camisa', _val(fisico.get('talla_camisa_nombre'))),
        ('Talla de pantalón', _val(fisico.get('talla_pantalon_nombre'))),
        ('Talla de zapatos', _val(fisico.get('talla_zapatos_nombre'))),
    ], ancho), ancho)

    config_pdf = construir_config_pdf()

    def _en_pagina(canvas, doc_):
        canvas.saveState()
        for el in create_header('Información del jubilado/pasivo', width=doc_.width, config=config_pdf):
            el.wrap(doc_.width, doc_.topMargin)
            el.drawOn(canvas, doc_.leftMargin, doc_.pagesize[1] - 26 * mm)
        canvas.restoreState()
        draw_footer(canvas, doc_, doc_.page, 0, f"Generado: {generado_en.strftime('%d/%m/%Y %H:%M')}", config=config_pdf)

    doc.build(story, onFirstPage=_en_pagina, onLaterPages=_en_pagina)
    buffer.seek(0)
    return buffer.getvalue()

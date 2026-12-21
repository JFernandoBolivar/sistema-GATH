"""
Motor genérico de reportes PDF (Fase 2.4 del plan de reparación,
`PLAN_REPARACION_GATH.md`; R-06/R-07 del plan original).

Réplica funcional simplificada de `RAC/services/pdf/base_generator.py`: en
vez de una jerarquía de clases con un generador por tipo de entidad (el
legado tenía uno por cada de los 5 tipos: activo, pasivo, familiar,
asignación, graduados), esta única función renderiza cualquier
`ResultadoReporte` (`apps/reportes/domain/entities/resultado_reporte.py`) —
el mismo objeto ya devuelto por `RepoReportesORM` para JSON. Un reporte
nuevo que se agregue a `apps.reportes` obtiene el PDF gratis con solo
producir un `ResultadoReporte`, sin escribir una plantilla nueva.
"""
from datetime import datetime
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.units import mm
from reportlab.platypus import CondPageBreak, Paragraph, SimpleDocTemplate, Spacer

from core.infrastructure.pdf.pdf_components import (
    create_data_table,
    create_group_band,
    create_header,
    draw_footer,
)
from core.infrastructure.pdf.pdf_styles import PAGE_CONFIG, get_paragraph_styles
from core.infrastructure.pdf.tabla_columnas import calcular_anchos_columnas

# Orden y estilo de las bandas del reporte jerárquico (P1). La etiqueta es la
# misma que escribe el repositorio en `grupos[].etiquetas`.
_ORDEN_BANDAS = (
    ('NIVEL', 0),
    ('> DG / GEREN / OFIC', 1),
    ('- DIV / COORD', 2),
    ('- COORD', 3),
)


def _elementos_de_lista(
    columnas: list[str], filas: list[dict], col_widths, grupos: list[dict] | None, ancho,
    definiciones=None,
) -> list:
    """Tabla plana o lista agrupada con banda por nivel y encabezado repetido."""
    if not grupos:
        return [create_data_table(
            columnas, filas, col_widths=col_widths, definiciones=definiciones,
        )]

    elementos = []
    previas: dict[str, str] = {}
    for grupo in grupos:
        desde = int(grupo.get('desde', 0))
        hasta = int(grupo.get('hasta', len(filas)))
        valores = dict(grupo.get('etiquetas') or [])

        # Evita que la banda quede al pie de una página y su tabla en la
        # siguiente (el encabezado huérfano que se veía en el primer intento).
        elementos.append(CondPageBreak(45 * mm))

        for etiqueta, nivel in _ORDEN_BANDAS:
            if etiqueta not in valores:
                for posterior, _ in _ORDEN_BANDAS[nivel:]:
                    previas.pop(posterior, None)
                continue
            valor = str(valores[etiqueta])
            if previas.get(etiqueta) == valor:
                continue
            elementos.append(create_group_band(f'{etiqueta}: {valor}', ancho, nivel))
            previas[etiqueta] = valor
            for posterior, _ in _ORDEN_BANDAS[nivel + 1:]:
                previas.pop(posterior, None)

        elementos.append(Spacer(1, 1.5 * mm))
        elementos.append(
            create_data_table(
                columnas, filas[desde:hasta], col_widths=col_widths,
                definiciones=definiciones,
            )
        )
        elementos.append(Spacer(1, 4 * mm))
    return elementos


def generar_reporte_pdf(
    titulo: str, columnas: list[str], filas: list[dict], orientation: str = 'landscape', config: dict | None = None,
    filtros: list[tuple[str, str]] | None = None, grupos: list[dict] | None = None,
    definiciones_columnas: list[dict] | None = None,
    estadisticas: dict | None = None,
) -> bytes:
    """
    `config` (opcional, HU 0009): dict plano con el cintillo configurado
    (ver `core/infrastructure/pdf/pdf_components.py`). `None` preserva el
    comportamiento hardcodeado anterior a esta HU.

    `filtros` (opcional, D10): pares (etiqueta, valor) que se imprimen al inicio,
    con las etiquetas legibles que aplicó el reporte; nunca IDs sueltos.

    `grupos` (opcional, P1): bloques jerárquicos de una lista, con `etiquetas`
    y los índices `desde`/`hasta` sobre `filas`. Cada bloque repite el
    encabezado de la tabla y `#` ya viene reiniciado por el repositorio.
    """
    generado_en = datetime.now()
    page_config = PAGE_CONFIG.get(orientation, PAGE_CONFIG['landscape'])
    buffer = BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=page_config['pagesize'],
        leftMargin=page_config['leftMargin'],
        rightMargin=page_config['rightMargin'],
        topMargin=page_config['topMargin'],
        bottomMargin=page_config['bottomMargin'],
        title=titulo,
        author='GATH - CONATEL',
        subject=f"Reporte generado el {generado_en.strftime('%d/%m/%Y %H:%M')}",
    )
    ancho_disponible = doc.pagesize[0] - page_config['leftMargin'] - page_config['rightMargin']

    # Estadísticas automáticas (compatibilidad para llamadores legados).
    # Los reportes configurables pasan `estadisticas` explícitas para que la
    # cabecera no dependa de qué columnas estén visibles.
    if estadisticas is not None:
        stats = dict(estadisticas)
    elif 'cedula_familiar' in columnas:
        total_fam = len(filas)
        cedulas_emp = len({f.get('cedula_empleado') for f in filas if f.get('cedula_empleado')})
        masc = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('M', 'MASCULINO'))
        fem = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('F', 'FEMENINO'))
        stats = {'Total Empleados': cedulas_emp, 'Total Familiares': total_fam, 'Masculino': masc, 'Femenino': fem}
    elif 'sexo' in columnas and 'cedula' in columnas:
        total = len(filas)
        masc = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('M', 'MASCULINO'))
        fem = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('F', 'FEMENINO'))
        stats = {'Total Empleados': total, 'Masculino': masc, 'Femenino': fem}
    elif 'tipo_pasivo' in columnas:
        masc = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('M', 'MASCULINO'))
        fem = sum(1 for f in filas if str(f.get('sexo', '')).strip().upper() in ('F', 'FEMENINO'))
        stats = {'Total Pasivos': len(filas), 'Masculino': masc, 'Femenino': fem}
    elif 'motivo_egreso' in columnas or 'fecha_egreso' in columnas:
        stats = {'Total Egresados': len(filas)}
    elif 'codigo' in columnas and 'estatus' in columnas:
        total = len(filas)
        ocupados = sum(1 for f in filas if str(f.get('estatus', '')).strip().upper() == 'ACTIVO')
        vacantes = sum(1 for f in filas if str(f.get('estatus', '')).strip().upper() == 'VACANTE')
        stats = {'Total Cargos': total, 'Ocupados': ocupados, 'Vacantes': vacantes}
    else:
        stats = {'Total de Registros': len(filas)}

    # Anchos: definiciones configurables (catálogo de reportes) o formato legado.
    col_widths = None
    definiciones = None
    if definiciones_columnas is not None:
        definiciones = list(definiciones_columnas)
        por_clave = {d.get('clave'): d for d in definiciones if isinstance(d, dict)}
        try:
            defs_ordenadas = [por_clave[col] for col in columnas]
        except KeyError as exc:
            raise ValueError(
                f'Falta la definición de la columna «{exc.args[0]}» para el PDF.'
            ) from exc
        col_widths = calcular_anchos_columnas(defs_ordenadas, ancho_disponible)
    elif columnas == ['#', 'codigo', 'cedula', 'nombres', 'apellidos', 'fecha_ingreso', 'sexo', 'tipo_nomina', 'cargo', 'organismo_adscrito']:
        col_widths = [10 * mm, 17 * mm, 22 * mm, 30 * mm, 30 * mm, 22 * mm, 15 * mm, 30 * mm, 40 * mm, 45 * mm]
    elif columnas == ['#', 'cedula_empleado', 'nombre_empleado', 'cedula_familiar', 'nombre_familiar', 'parentesco', 'fecha_nacimiento', 'sexo']:
        col_widths = [10 * mm, 24 * mm, 48 * mm, 24 * mm, 48 * mm, 25 * mm, 25 * mm, 15 * mm]
    elif columnas == ['#', 'cedula', 'nombres', 'apellidos', 'tipo_pasivo', 'pais', 'fecha_egreso', 'contacto']:
        col_widths = [10 * mm, 22 * mm, 36 * mm, 36 * mm, 32 * mm, 24 * mm, 24 * mm, 50 * mm]
    elif columnas == ['#', 'cedula', 'nombres', 'apellidos', 'tipo_pasivo', 'fecha_egreso', 'contacto']:
        col_widths = [10 * mm, 24 * mm, 42 * mm, 42 * mm, 38 * mm, 26 * mm, 55 * mm]
    elif columnas == ['#', 'cedula', 'nombre_completo', 'fecha_ingreso', 'fecha_egreso', 'motivo_egreso', 'ultimo_cargo']:
        col_widths = [10 * mm, 22 * mm, 55 * mm, 25 * mm, 25 * mm, 45 * mm, 75 * mm]
    elif columnas == ['#', 'codigo', 'cedula', 'empleado', 'cargo', 'cargo_especifico', 'grado', 'tipo_nomina', 'organismo_adscrito', 'estatus']:
        col_widths = [10 * mm, 17 * mm, 22 * mm, 40 * mm, 33 * mm, 35 * mm, 13 * mm, 25 * mm, 36 * mm, 25 * mm]
    elif columnas:
        col_widths = [ancho_disponible / len(columnas)] * len(columnas)

    from core.infrastructure.pdf.pdf_components import create_stats_box

    estilos = get_paragraph_styles()
    story = []
    if filtros:
        story.append(Paragraph('<b>Filtros aplicados</b>', estilos['TableCell']))
        for etiqueta, valor in filtros:
            story.append(Paragraph(
                f'<b>{escape(str(etiqueta))}:</b> {escape(str(valor))}', estilos['TableCell'],
            ))
        story.append(Spacer(1, 4 * mm))
    story.extend([
        create_stats_box(stats, width=ancho_disponible),
        Spacer(1, 4 * mm),
    ])
    story.extend(_elementos_de_lista(
        columnas, filas, col_widths, grupos, ancho_disponible, definiciones=definiciones,
    ))

    total_texto = (
        f"Total de empleados: {len(filas)}"
        if {'codigo', 'cedula', 'tipo_nomina'}.issubset(set(columnas))
        else f"Total de registros: {len(filas)}"
    )

    def _en_pagina(canvas, doc_):
        canvas.saveState()
        for el in create_header(
            titulo, width=doc_.width, config=config, mostrar_institucion=True,
        ):
            w, h = el.wrap(doc_.width, doc_.topMargin)
            el.drawOn(canvas, doc_.leftMargin, doc_.pagesize[1] - page_config['topMargin'] + 10 * mm)
        canvas.restoreState()
        # `total_pages` no se conoce hasta terminar el build (reportlab necesita
        # dos pasadas para eso, igual que el legado `base_generator.py`, que
        # tampoco lo resolvía) — se muestra solo el número de página actual.
        draw_footer(
            canvas, doc_, doc_.page, 0,
            f"{total_texto} | Generado: {generado_en.strftime('%d/%m/%Y %H:%M')}",
            config=config,
        )

    doc.build(story, onFirstPage=_en_pagina, onLaterPages=_en_pagina)

    buffer.seek(0)
    return buffer.getvalue()

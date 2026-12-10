"""Generación del XLSX del reporte de un período de captación (A8)."""
from datetime import datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

AZUL = '0B4A9E'
BORDE = Border(bottom=Side(style='thin', color='D5DCE8'))

ETIQUETA_ESTADO_EXPEDIENTE = {
    'EN_CAPTURA': 'En captura',
    'ENVIADO_CAPTACION': 'Enviado a Captación',
    'EN_CORRECCION_DATOS': 'En corrección de datos',
    'RECHAZADO_CAPTACION': 'Rechazado por Captación',
    'EN_PRESUPUESTO': 'En Presupuesto',
    'DIFERIDO_PRESUPUESTO': 'Diferido por Presupuesto',
    'EN_CORRECCION_CARGO': 'En corrección de cargo',
    'EN_DIRECCION_GENERAL': 'En Dirección General',
    'APROBADO': 'Aprobado',
    'CONSOLIDANDO': 'Consolidando',
    'EN_REVISION_FINAL': 'En revisión final',
    'LISTO_PARA_ASIGNAR': 'Listo para asignar',
    'CONTRATADO': 'Contratado',
    'RECHAZADO': 'Rechazado',
    'DESISTIDO': 'Desistido',
    'EXPIRADO': 'Vencido',
}
ETIQUETA_PRIORIDAD = {
    'PRINCIPAL': 'Principal',
    'ALTERNATIVA': 'Alternativa',
    'REASIGNADA': 'Reasignada',
}
ETIQUETA_ESTADO_POSTULACION = {
    'ACTIVA': 'Activa',
    'REASIGNADA': 'Reasignada',
}
ETIQUETA_ELEGIBILIDAD = {
    'PENDIENTE': 'Pendiente',
    'CUMPLE': 'Cumple',
    'NO_CUMPLE': 'No cumple',
    'NO_EVALUABLE': 'No evaluable',
}
ETIQUETA_RESULTADO = {
    'CUMPLE': 'Cumple',
    'NO_CUMPLE': 'No cumple',
    'NO_EVALUABLE': 'No evaluable',
    'REQUIERE_REVISION': 'Requiere revisión',
}


def _fecha(valor: datetime | None) -> str:
    return valor.strftime('%d/%m/%Y %H:%M') if valor else ''


def _encabezado(hoja, columnas: list[str]) -> None:
    hoja.append(columnas)
    for celda in hoja[1]:
        celda.font = Font(bold=True, color='FFFFFF')
        celda.fill = PatternFill('solid', fgColor=AZUL)
        celda.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    hoja.freeze_panes = 'A2'
    hoja.row_dimensions[1].height = 24


def _anchos(hoja, anchos: list[int]) -> None:
    for indice, ancho in enumerate(anchos, start=1):
        hoja.column_dimensions[get_column_letter(indice)].width = ancho


def _hoja_resumen(libro, periodo, metricas: dict) -> None:
    hoja = libro.active
    hoja.title = 'Resumen'
    _encabezado(hoja, ['Indicador', 'Valor'])
    por_estado = metricas.get('por_estado', {})
    elegibilidad = metricas.get('elegibilidad', {})
    resultado = metricas.get('resultado_sugerido', {})
    filas = [
        ('Período', periodo.nombre),
        ('Descripción', periodo.descripcion),
        ('Apertura', _fecha(periodo.fecha_apertura)),
        ('Cierre', _fecha(periodo.fecha_cierre)),
        ('Estado del período', periodo.estado.value),
        ('Cargos convocados', metricas.get('puestos', 0)),
        ('Plazas', metricas.get('plazas', 0)),
        ('Expedientes', metricas.get('expedientes', 0)),
        ('Postulaciones', metricas.get('postulaciones', 0)),
        ('Postulaciones principales', metricas.get('principales', 0)),
        ('Postulaciones alternativas', metricas.get('alternativas', 0)),
        ('Postulaciones reasignadas', metricas.get('reasignadas', 0)),
    ]
    for etiqueta, valor in filas:
        hoja.append([etiqueta, valor])
    hoja.append([])
    hoja.append(['Expedientes por estado', 'Cantidad'])
    hoja[hoja.max_row][0].font = Font(bold=True)
    hoja[hoja.max_row][1].font = Font(bold=True)
    for estado, cantidad in sorted(por_estado.items()):
        hoja.append([ETIQUETA_ESTADO_EXPEDIENTE.get(estado, estado), cantidad])
    hoja.append([])
    hoja.append(['Postulaciones por elegibilidad', 'Cantidad'])
    hoja[hoja.max_row][0].font = Font(bold=True)
    hoja[hoja.max_row][1].font = Font(bold=True)
    for estado, cantidad in sorted(elegibilidad.items()):
        hoja.append([ETIQUETA_ELEGIBILIDAD.get(estado, estado), cantidad])
    hoja.append([])
    hoja.append(['Postulaciones por resultado sugerido', 'Cantidad'])
    hoja[hoja.max_row][0].font = Font(bold=True)
    hoja[hoja.max_row][1].font = Font(bold=True)
    for estado, cantidad in sorted(resultado.items()):
        hoja.append([ETIQUETA_RESULTADO.get(estado, estado), cantidad])
    _anchos(hoja, [42, 48])
    for fila in hoja.iter_rows(min_row=2):
        for celda in fila:
            celda.border = BORDE


def _hoja_por_cargo(libro, filas: list[dict]) -> None:
    hoja = libro.create_sheet('Por cargo')
    _encabezado(hoja, [
        'Cargo', 'Código', 'Plazas', 'Activo', 'Postulaciones', 'Principales', 'Alternativas',
        'Reasignadas', 'Cumple', 'No cumple', 'No evaluable', 'Pendiente',
    ])
    for fila in filas:
        hoja.append([
            fila['cargo'], fila['codigo'], fila['plazas'], 'Sí' if fila['activo'] else 'No',
            fila['postulaciones'], fila['principales'], fila['alternativas'], fila['reasignadas'],
            fila['cumple'], fila['no_cumple'], fila['no_evaluable'], fila['pendiente'],
        ])
    _anchos(hoja, [38, 14, 10, 10, 16, 14, 14, 14, 12, 12, 14, 12])
    hoja.auto_filter.ref = hoja.dimensions


def _hoja_postulaciones(libro, filas: list[dict]) -> None:
    hoja = libro.create_sheet('Postulaciones')
    _encabezado(hoja, [
        'Expediente', 'Cédula', 'Nombres', 'Apellidos', 'Estado del expediente', 'Cargo', 'Código del cargo',
        'Prioridad', 'Estado de la postulación', 'Elegibilidad', 'Resultado sugerido',
        'Observaciones', 'Motivo de reasignación', 'Evaluado por', 'Evaluado el', 'Registrado el',
    ])
    for fila in filas:
        hoja.append([
            fila['numero'], fila['cedula'], fila['nombres'], fila['apellidos'],
            ETIQUETA_ESTADO_EXPEDIENTE.get(fila['estado_expediente'], fila['estado_expediente']),
            fila['cargo'], fila['codigo_cargo'], ETIQUETA_PRIORIDAD.get(fila['prioridad'], fila['prioridad']),
            ETIQUETA_ESTADO_POSTULACION.get(fila['estado_postulacion'], fila['estado_postulacion']),
            ETIQUETA_ELEGIBILIDAD.get(fila['elegibilidad'], fila['elegibilidad']),
            ETIQUETA_RESULTADO.get(fila['resultado_sugerido'], fila['resultado_sugerido']),
            fila['observaciones'], fila['motivo'], fila['evaluado_por'], _fecha(fila['evaluado_en']),
            _fecha(fila['registrado_en']),
        ])
    _anchos(hoja, [16, 14, 22, 22, 24, 32, 16, 14, 22, 16, 20, 40, 40, 16, 18, 18])
    hoja.auto_filter.ref = hoja.dimensions


def _hoja_reasignaciones(libro, filas: list[dict]) -> None:
    hoja = libro.create_sheet('Reasignaciones')
    _encabezado(hoja, [
        'Expediente', 'Cédula', 'Nombres', 'Apellidos', 'Cargo de origen', 'Cargo de destino',
        'Motivo', 'Actor', 'Fecha',
    ])
    for fila in filas:
        hoja.append([
            fila['numero'], fila['cedula'], fila['nombres'], fila['apellidos'], fila['cargo_origen'],
            fila['cargo_destino'], fila['motivo'], fila['actor'], _fecha(fila['fecha']),
        ])
    _anchos(hoja, [16, 14, 22, 22, 32, 32, 46, 16, 18])
    hoja.auto_filter.ref = hoja.dimensions


def generar_reporte_periodo_xlsx(periodo, metricas: dict, reporte: dict) -> bytes:
    """Cuatro hojas: Resumen, Por cargo, Postulaciones y Reasignaciones."""
    libro = Workbook()
    _hoja_resumen(libro, periodo, metricas)
    _hoja_por_cargo(libro, reporte.get('por_cargo', []))
    _hoja_postulaciones(libro, reporte.get('postulaciones', []))
    _hoja_reasignaciones(libro, reporte.get('reasignaciones', []))
    salida = BytesIO()
    libro.save(salida)
    return salida.getvalue()


def nombre_archivo(periodo) -> str:
    limpio = ''.join(c if c.isalnum() or c in ('-', '_') else '-' for c in periodo.nombre).strip('-')
    return f'periodo-{limpio or "captacion"}.xlsx'

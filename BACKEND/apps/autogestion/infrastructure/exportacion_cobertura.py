"""Generación del XLSX de cobertura de un proceso de actualización (RRHH)."""
from datetime import datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

AZUL = '0B4A9E'
GRIS = 'EEF2F7'

ETIQUETA_ESTADO = {
    'SOLICITADA': 'Solicitada',
    'HABILITADA': 'Habilitada para editar',
    'DEVUELTA': 'Devuelta para corregir',
    'ENVIADA': 'Enviada',
    'APROBADA': 'Aprobada',
    'APROBADA_PARCIAL': 'Aprobada en parte',
    'RECHAZADA': 'Rechazada',
    'EXPIRADA': 'Vencida',
}
PENDIENTES = ('SOLICITADA', 'HABILITADA', 'DEVUELTA')
BORDE = Border(bottom=Side(style='thin', color='D5DCE8'))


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


def _fecha(valor: datetime | None) -> str:
    return valor.strftime('%d/%m/%Y %H:%M') if valor else ''


def generar_cobertura_xlsx(proceso, cobertura: dict, filas: list[dict]) -> bytes:
    """
    Tres hojas: Resumen, Por dependencia y Detalle (con contacto para el seguimiento).
    `proceso` es la entidad de dominio; `cobertura` y `filas` salen del repositorio.
    """
    libro = Workbook()

    resumen = libro.active
    resumen.title = 'Resumen'
    _encabezado(resumen, ['Indicador', 'Valor'])
    por_estado = cobertura.get('por_estado', {})
    total = sum(por_estado.values())
    pendientes = sum(cantidad for estado, cantidad in por_estado.items() if estado in PENDIENTES)
    resumen.append([f'Proceso: {proceso.nombre}', ''])
    resumen.append(['Apertura', _fecha(proceso.fecha_apertura)])
    resumen.append(['Cierre', _fecha(proceso.fecha_cierre)])
    resumen.append(['Estado del proceso', proceso.estado.value])
    resumen.append(['Trabajadores en el alcance', proceso.total_alcance])
    resumen.append(['Total de solicitudes', total])
    resumen.append(['Pendientes (sin enviar)', pendientes])
    resumen.append(['Avance (%)', round((total - pendientes) / total * 100, 1) if total else 0])
    resumen.append([])
    resumen.append(['Estado de la solicitud', 'Cantidad'])
    for celda in resumen[resumen.max_row]:
        celda.font = Font(bold=True)
    for estado, cantidad in sorted(por_estado.items()):
        resumen.append([ETIQUETA_ESTADO.get(estado, estado), cantidad])
    _anchos(resumen, [38, 26])
    for fila in resumen.iter_rows(min_row=2):
        for celda in fila:
            celda.border = BORDE

    dependencias = libro.create_sheet('Por dependencia')
    _encabezado(dependencias, ['Dependencia', 'Solicitudes'])
    for item in cobertura.get('por_dependencia', []):
        dependencias.append([item['dependencia'], item['total']])
    _anchos(dependencias, [56, 16])

    detalle = libro.create_sheet('Detalle')
    _encabezado(detalle, [
        'Cédula', 'Nombres', 'Apellidos', 'Dependencia', 'Estado',
        'Vence', 'Teléfono', 'Correo',
    ])
    for fila in filas:
        detalle.append([
            fila['cedula'], fila['nombres'], fila['apellidos'], fila['dependencia'],
            ETIQUETA_ESTADO.get(fila['estado'], fila['estado']),
            _fecha(fila['ventana_fin']), fila['telefono'], fila['correo'],
        ])
    _anchos(detalle, [14, 24, 24, 34, 24, 18, 18, 32])
    detalle.auto_filter.ref = detalle.dimensions

    salida = BytesIO()
    libro.save(salida)
    return salida.getvalue()


def nombre_archivo(proceso) -> str:
    limpio = ''.join(c if c.isalnum() or c in ('-', '_') else '-' for c in proceso.nombre).strip('-')
    return f'cobertura-{limpio or "proceso"}.xlsx'

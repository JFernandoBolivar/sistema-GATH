"""
Preparación de un reporte para su exportación a PDF/Excel.

Vive en aplicación (sin Django) para que la usen tanto el worker asíncrono
como las vistas síncronas: resuelve las columnas seleccionadas, aplica el
formato de presentación por columna y calcula las estadísticas de cabecera a
partir del tipo de reporte (no de las columnas visibles).
"""
from dataclasses import dataclass

from apps.personal.shared.domain.services.tiempo_servicio import formatear_tiempo_servicio
from apps.reportes.application.catalogos.columnas_reporte import (
    DefinicionColumna,
    definiciones_resueltas,
    formatear_filas_para_exportacion,
    resolver_columnas_reporte,
)

SIN_FECHA_INGRESO = '—'

# El reporte de RRHH imprime el sexo abreviado; la interfaz conserva la palabra.
SEXO_ABREVIADO = {
    'MASCULINO': 'M',
    'FEMENINO': 'F',
    'M': 'M',
    'F': 'F',
}


@dataclass(frozen=True)
class ExportacionPreparada:
    claves: list[str]
    definiciones: list[DefinicionColumna]
    filas: list[dict]
    estadisticas: dict

    @property
    def definiciones_pdf(self) -> list[dict]:
        return [definicion.como_dict() for definicion in self.definiciones]


def preparar_filas_reporte(filas) -> list[dict]:
    """Filas listas para PDF/Excel (FIX-QA14).

    - Quita `apn_aviso`, que es un dato interno y ya no es una columna.
    - `total_anos_apn` pasa de decimal crudo (0.0082) a texto legible
      («3 días de servicio en APN»).
    - Sin fecha de ingreso se muestra «—», no «0 días».
    - El sexo se abrevia a `M`/`F` (P4 del reporte de trabajadores).
    """
    preparadas = []
    for fila in filas:
        copia = dict(fila)
        aviso = copia.pop('apn_aviso', '')
        if 'total_anos_apn' in copia:
            copia['total_anos_apn'] = (
                SIN_FECHA_INGRESO
                if aviso
                else formatear_tiempo_servicio(copia['total_anos_apn'])
            )
        for campo in ('sexo', 'sexo_empleado'):
            if campo in copia:
                sexo = str(copia[campo] or '').strip().upper()
                copia[campo] = SEXO_ABREVIADO.get(sexo, copia[campo])
        preparadas.append(copia)
    return preparadas


def _contar_sexo(filas: list[dict], campo: str = 'sexo') -> tuple[int, int]:
    masculino = sum(
        1 for fila in filas
        if str(fila.get(campo, '')).strip().upper() in ('M', 'MASCULINO')
    )
    femenino = sum(
        1 for fila in filas
        if str(fila.get(campo, '')).strip().upper() in ('F', 'FEMENINO')
    )
    return masculino, femenino


def estadisticas_reporte(tipo: str, filas: list[dict]) -> dict:
    """Resumen de cabecera estable por reporte, independiente de las columnas."""
    if tipo in ('personal_activo', 'trabajadores'):
        masculino, femenino = _contar_sexo(filas)
        return {'Total Empleados': len(filas), 'Masculino': masculino, 'Femenino': femenino}
    if tipo in ('pasivos', 'egresados'):
        masculino, femenino = _contar_sexo(filas)
        return {'Total Pasivos': len(filas), 'Masculino': masculino, 'Femenino': femenino}
    if tipo in ('familiares_activos', 'familiares_pasivos', 'familiares'):
        cedulas_emp = {
            fila.get('cedula_empleado') for fila in filas if fila.get('cedula_empleado')
        }
        masculino, femenino = _contar_sexo(filas)
        return {
            'Total Empleados': len(cedulas_emp),
            'Total Familiares': len(filas),
            'Masculino': masculino,
            'Femenino': femenino,
        }
    if tipo in ('codigos', 'cargos'):
        ocupados = sum(
            1 for fila in filas
            if str(fila.get('estatus', '')).strip().upper() == 'ACTIVO'
        )
        vacantes = sum(
            1 for fila in filas
            if str(fila.get('estatus', '')).strip().upper() == 'VACANTE'
        )
        return {'Total Cargos': len(filas), 'Ocupados': ocupados, 'Vacantes': vacantes}
    return {'Total de Registros': len(filas)}


def preparar_exportacion_reporte(
    tipo: str, dto, columnas_solicitadas: object = None,
) -> ExportacionPreparada:
    """Resuelve columnas y deja filas/estadísticas listas para el PDF."""
    claves = resolver_columnas_reporte(tipo, columnas_solicitadas)
    definiciones = definiciones_resueltas(tipo, claves)
    filas = formatear_filas_para_exportacion(
        preparar_filas_reporte(dto.filas), definiciones,
    )
    return ExportacionPreparada(
        claves=claves,
        definiciones=definiciones,
        filas=filas,
        estadisticas=estadisticas_reporte(tipo, filas),
    )

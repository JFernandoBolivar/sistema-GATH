"""
Generación de los archivos (PDF/Excel) de los reportes que se exportan en segundo plano.

Es el mismo generador que usaban las vistas síncronas: casos de uso del reporte
+ `generar_reporte_pdf`/`generar_reporte_excel`. Lo invoca el worker de
`apps.exportaciones` (que depende de esta capa, nunca al revés), y la vista llama
a `validar_parametros` antes de encolar para que un filtro inválido sea un 400
inmediato y no un error tardío del trabajo.
"""
from typing import Callable

from apps.reportes.application.catalogos.columnas_reporte import resolver_columnas_reporte
from apps.reportes.application.use_cases.exportar_reportes import preparar_filas_reporte
from apps.configuracion.infrastructure.pdf_config import construir_config_pdf
from apps.reportes.application.use_cases.generar_reportes import (
    generar_reporte_familiares,
    generar_reporte_pasivos_actuales,
    generar_reporte_personal,
    preparar_consulta_familiares,
)
from apps.reportes.domain.services.filtros_reporte_personal import preparar_consulta_personal
from apps.reportes.domain.value_objects.condicion_trabajador import (
    CONDICION_ACTIVO,
    CONDICION_PASIVO,
)
from apps.reportes.infrastructure.repositories.repo_reportes_orm import RepoReportesORM
from core.domain.exceptions import ValidationError
from core.infrastructure.pdf.report_excel import generar_reporte_excel
from core.infrastructure.pdf.report_pdf import generar_reporte_pdf
from core.infrastructure.report_field_registry import ReportFieldRegistryORM
from core.infrastructure.reportes import limite_de_reporte

TIPO_PERSONAL_ACTIVO = 'personal_activo'
TIPO_PASIVOS = 'pasivos'
TIPO_FAMILIARES_ACTIVOS = 'familiares_activos'
TIPO_FAMILIARES_PASIVOS = 'familiares_pasivos'

CONDICION_DE_FAMILIARES = {
    TIPO_FAMILIARES_ACTIVOS: CONDICION_ACTIVO,
    TIPO_FAMILIARES_PASIVOS: CONDICION_PASIVO,
}
TIPOS_DE_REPORTE = (
    TIPO_PERSONAL_ACTIVO, TIPO_PASIVOS, TIPO_FAMILIARES_ACTIVOS, TIPO_FAMILIARES_PASIVOS,
)


# Re-export de compatibilidad: la preparación de filas vive en la capa de
# aplicación para compartirla con las vistas síncronas.
__all__ = ['preparar_filas_reporte', 'validar_parametros', 'generar_archivo_reporte']


def validar_parametros(tipo: str, parametros: dict) -> None:
    """Valida filtros y columnas sin consultar la base (400 si son inválidos)."""
    filtros = parametros.get('filtros') or {}
    puede = bool(parametros.get('puede_filtrar_estructura'))
    registro = ReportFieldRegistryORM()
    if tipo in (TIPO_PERSONAL_ACTIVO, TIPO_PASIVOS):
        preparar_consulta_personal(
            filtros=filtros, configuracion=registro.configuracion('empleados'),
            puede_filtrar_estructura=puede,
        )
    elif tipo in CONDICION_DE_FAMILIARES:
        preparar_consulta_familiares(filtros, registro, puede)
    else:
        raise ValidationError(f'Tipo de reporte no exportable: «{tipo}».')
    # La selección de columnas se valida antes de encolar (si no viene, defaults).
    resolver_columnas_reporte(tipo, parametros.get('columnas'))


def generar_archivo_reporte(
    tipo: str, formato: str, parametros: dict, progreso: Callable[[int], None],
) -> tuple[bytes, dict]:
    """Devuelve `(contenido, metadatos)` del reporte pedido, con el tope del formato."""
    para_pdf = formato == 'pdf'
    limite = limite_de_reporte(para_pdf=para_pdf)
    repo = RepoReportesORM()
    registro = ReportFieldRegistryORM()
    filtros = parametros.get('filtros') or {}
    puede = bool(parametros.get('puede_filtrar_estructura'))

    columnas_solicitadas = parametros.get('columnas') if para_pdf else None
    claves = (
        resolver_columnas_reporte(tipo, columnas_solicitadas) if para_pdf else None
    )
    columnas_repo = set(claves) if claves is not None else None

    if tipo == TIPO_PERSONAL_ACTIVO:
        dto = generar_reporte_personal(
            repo, filtros=filtros, registro=registro, puede_filtrar_estructura=puede,
            limite=limite, columnas=columnas_repo,
        )
    elif tipo == TIPO_PASIVOS:
        dto = generar_reporte_pasivos_actuales(
            repo, filtros=filtros, registro=registro, puede_filtrar_estructura=puede,
            limite=limite, columnas=columnas_repo,
        )
    elif tipo in CONDICION_DE_FAMILIARES:
        dto = generar_reporte_familiares(
            repo, filtros=filtros, limite=limite, condicion=CONDICION_DE_FAMILIARES[tipo],
            registro=registro, puede_filtrar_estructura=puede, columnas=columnas_repo,
        )
    else:
        raise ValidationError(f'Tipo de reporte no exportable: «{tipo}».')

    progreso(60)
    if tipo == TIPO_PASIVOS and parametros.get('origen') == 'egresados':
        from dataclasses import replace

        dto = replace(dto, titulo='Reporte de Egresados')
    if para_pdf:
        from apps.reportes.application.use_cases.exportar_reportes import (
            preparar_exportacion_reporte,
        )

        preparada = preparar_exportacion_reporte(tipo, dto, columnas_solicitadas)
        estadisticas = preparada.estadisticas
        if tipo == TIPO_PASIVOS and parametros.get('origen') == 'egresados':
            estadisticas = {
                ('Total Egresados' if clave == 'Total Pasivos' else clave): valor
                for clave, valor in estadisticas.items()
            }
        contenido = generar_reporte_pdf(
            dto.titulo,
            preparada.claves,
            preparada.filas,
            config=construir_config_pdf(),
            grupos=dto.grupos,
            definiciones_columnas=preparada.definiciones_pdf,
            estadisticas=estadisticas,
        )
    else:
        # Excel conserva el comportamiento previo (columnas clásicas; fuera de
        # alcance la selección configurable en esta fase).
        filas = preparar_filas_reporte(dto.filas)
        columnas = [columna for columna in dto.columnas if columna != 'total_anos_apn']
        contenido = generar_reporte_excel(dto.titulo, columnas, filas)
    return contenido, dto.metadatos or {}

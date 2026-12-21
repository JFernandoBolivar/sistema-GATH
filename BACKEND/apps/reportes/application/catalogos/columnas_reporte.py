"""
Catálogo puro de columnas configurables de los PDFs de reportes.

Es la fuente de verdad del backend: define qué columnas se pueden pedir por
reporte, su etiqueta, ancho mínimo en milímetros, peso de reparto, formato y
cuáles son obligatorias (cédula y nombre). No conoce Django ni el ORM: recibe
claves ya validadas por la capa de presentación/infraestructura.

Reglas:
- El PDF es A4 horizontal y nunca se genera sin cédula y nombre.
- Se admiten hasta `MAX_COLUMNAS_PDF` columnas en total.
- La suma de anchos mínimos debe caber en el ancho útil de la página; si no,
  la selección se rechaza antes de generar/encolar.
- El orden de las claves pedidas es el orden de impresión.
"""
from dataclasses import dataclass
from datetime import date, datetime
from typing import Literal

from core.domain.exceptions import ValidationError

MAX_COLUMNAS_PDF = 11
# A4 landscape (297 mm) menos los márgenes horizontales de `PAGE_CONFIG` (15+15 mm).
ANCHO_UTIL_PDF_MM = 267.0

Alineacion = Literal['left', 'center', 'right']
Formato = Literal['texto', 'fecha', 'booleano', 'apn']


@dataclass(frozen=True)
class DefinicionColumna:
    clave: str
    etiqueta: str
    ancho_min_mm: float
    grupo: str
    por_defecto: bool = False
    obligatoria: bool = False
    peso: float | None = None
    alineacion: Alineacion = 'left'
    formato: Formato = 'texto'

    def como_dict(self) -> dict:
        """Forma que consume el motor PDF genérico de `core/`."""
        return {
            'clave': self.clave,
            'etiqueta': self.etiqueta,
            'ancho_min_mm': self.ancho_min_mm,
            'peso': self.peso if self.peso is not None else self.ancho_min_mm,
            'alineacion': self.alineacion,
        }


def _col(
    clave: str,
    etiqueta: str,
    ancho_min_mm: float,
    grupo: str,
    *,
    por_defecto: bool = False,
    obligatoria: bool = False,
    peso: float | None = None,
    alineacion: Alineacion = 'left',
    formato: Formato = 'texto',
) -> DefinicionColumna:
    return DefinicionColumna(
        clave=clave,
        etiqueta=etiqueta,
        ancho_min_mm=ancho_min_mm,
        grupo=grupo,
        por_defecto=por_defecto,
        obligatoria=obligatoria,
        peso=peso,
        alineacion=alineacion,
        formato=formato,
    )


TRABAJADORES: tuple[DefinicionColumna, ...] = (
    _col('#', '#', 7, 'identificacion', por_defecto=True, alineacion='center'),
    _col('codigo', 'Código', 16, 'identificacion', por_defecto=True),
    _col('cedula', 'Cédula', 20, 'identificacion', por_defecto=True, obligatoria=True),
    _col('nombres', 'Nombres', 24, 'identificacion', por_defecto=True, obligatoria=True),
    _col('apellidos', 'Apellidos', 24, 'identificacion', por_defecto=True, obligatoria=True),
    _col('fecha_ingreso', 'Fecha de ingreso', 19, 'cargo', por_defecto=True),
    _col('sexo', 'Sexo', 10, 'persona', por_defecto=True),
    _col('tipo_nomina', 'Tipo de nómina', 24, 'cargo', por_defecto=True),
    _col('cargo', 'Cargo', 32, 'cargo', por_defecto=True),
    _col('organismo_adscrito', 'Organismo adscrito', 30, 'cargo', por_defecto=True),
    _col('total_anos_apn', 'Total años APN', 26, 'cargo', formato='apn'),
    _col('tipo_personal', 'Tipo de personal', 22, 'cargo'),
    _col('cargo_especifico', 'Cargo específico', 28, 'cargo'),
    _col('grado', 'Grado', 12, 'cargo'),
    _col('estatus', 'Estatus', 16, 'cargo'),
    _col('dependencia', 'Dependencia', 26, 'estructura'),
    _col('direccion_general', 'Dirección general', 28, 'estructura'),
    _col('direccion_linea', 'Dirección de línea', 28, 'estructura'),
    _col('coordinacion', 'Coordinación', 24, 'estructura'),
    _col('fecha_nacimiento', 'Fecha de nacimiento', 19, 'persona', formato='fecha'),
    _col('estado_civil', 'Estado civil', 18, 'persona'),
    _col('direccion_exacta', 'Dirección exacta', 42, 'vivienda'),
    _col('condicion_vivienda', 'Condición de vivienda', 24, 'vivienda'),
    _col('estado_residencia', 'Estado de residencia', 20, 'vivienda'),
    _col('municipio_residencia', 'Municipio de residencia', 20, 'vivienda'),
    _col('parroquia_residencia', 'Parroquia de residencia', 20, 'vivienda'),
    _col('pais_residencia', 'País de residencia', 16, 'vivienda'),
)

FAMILIARES: tuple[DefinicionColumna, ...] = (
    _col('#', '#', 7, 'identificacion', por_defecto=True, alineacion='center'),
    _col(
        'cedula_empleado', 'Cédula Empleado', 20, 'trabajador',
        por_defecto=True, obligatoria=True,
    ),
    _col(
        'nombre_empleado', 'Nombre Empleado', 34, 'trabajador',
        por_defecto=True, obligatoria=True, peso=34,
    ),
    _col(
        'cedula_familiar', 'Cédula Familiar', 20, 'familiar',
        por_defecto=True, obligatoria=True,
    ),
    _col(
        'nombre_familiar', 'Nombre Familiar', 32, 'familiar',
        por_defecto=True, obligatoria=True, peso=32,
    ),
    _col('parentesco', 'Parentesco', 18, 'familiar', por_defecto=True),
    _col('fecha_nacimiento', 'Fecha de nacimiento', 19, 'familiar', por_defecto=True),
    _col('sexo', 'Sexo', 10, 'familiar', por_defecto=True),
    _col('segundo_nombre', 'Segundo nombre', 20, 'familiar'),
    _col('segundo_apellido', 'Segundo apellido', 20, 'familiar'),
    _col('mismo_ente', 'Mismo ente', 14, 'familiar', formato='booleano'),
    _col('heredero', 'Heredero', 14, 'familiar', formato='booleano'),
    _col('orden_hijo', 'Orden de hijo', 14, 'familiar', alineacion='center'),
    _col('sexo_empleado', 'Sexo del empleado', 14, 'trabajador'),
    _col(
        'fecha_nacimiento_empleado', 'Fecha de nacimiento del empleado', 20,
        'trabajador', formato='fecha',
    ),
    _col('estado_civil_empleado', 'Estado civil del empleado', 18, 'trabajador'),
    _col('tipo_nomina', 'Tipo de nómina', 24, 'trabajador'),
    _col('cargo', 'Cargo', 30, 'trabajador'),
    _col('dependencia', 'Dependencia', 26, 'trabajador'),
    _col('direccion_general', 'Dirección general', 28, 'trabajador'),
    _col('direccion_linea', 'Dirección de línea', 28, 'trabajador'),
    _col('coordinacion', 'Coordinación', 24, 'trabajador'),
    _col('organismo_adscrito', 'Organismo adscrito', 28, 'trabajador'),
    _col('direccion_exacta_empleado', 'Dirección exacta (trabajador)', 42, 'trabajador'),
    _col(
        'condicion_vivienda_empleado', 'Condición de vivienda (trabajador)', 24,
        'trabajador',
    ),
    _col('estado_residencia_empleado', 'Estado de residencia (trabajador)', 20, 'trabajador'),
    _col(
        'municipio_residencia_empleado', 'Municipio de residencia (trabajador)', 20,
        'trabajador',
    ),
    _col(
        'parroquia_residencia_empleado', 'Parroquia de residencia (trabajador)', 20,
        'trabajador',
    ),
    _col('pais_residencia_empleado', 'País de residencia (trabajador)', 16, 'trabajador'),
)

EGRESADOS: tuple[DefinicionColumna, ...] = (
    _col('#', '#', 7, 'identificacion', por_defecto=True, alineacion='center'),
    _col('cedula', 'Cédula', 20, 'identificacion', por_defecto=True, obligatoria=True),
    _col('nombres', 'Nombres', 24, 'identificacion', por_defecto=True, obligatoria=True),
    _col('apellidos', 'Apellidos', 24, 'identificacion', por_defecto=True, obligatoria=True),
    _col('tipo_pasivo', 'Tipo de pasivo', 24, 'egreso', por_defecto=True),
    _col('pais', 'País', 18, 'vivienda', por_defecto=True),
    _col('fecha_egreso', 'Fecha de egreso', 19, 'egreso', por_defecto=True),
    _col('contacto', 'Contacto', 42, 'egreso', por_defecto=True, peso=42),
    _col('motivo_egreso', 'Motivo de egreso', 24, 'egreso'),
    _col('fecha_ingreso', 'Fecha de ingreso', 19, 'egreso', formato='fecha'),
    _col('ultimo_cargo', 'Último cargo', 34, 'egreso', peso=34),
    _col('cargo_especifico', 'Cargo específico', 28, 'egreso'),
    _col('grado', 'Grado', 12, 'egreso'),
    _col('tipo_nomina', 'Tipo de nómina', 24, 'egreso'),
    _col('organismo_adscrito', 'Organismo adscrito', 28, 'egreso'),
    _col('dependencia', 'Dependencia', 26, 'estructura'),
    _col('direccion_general', 'Dirección general', 28, 'estructura'),
    _col('direccion_linea', 'Dirección de línea', 28, 'estructura'),
    _col('coordinacion', 'Coordinación', 24, 'estructura'),
    _col('sexo', 'Sexo', 10, 'persona'),
    _col('fecha_nacimiento', 'Fecha de nacimiento', 19, 'persona', formato='fecha'),
    _col('direccion_exacta', 'Dirección exacta', 42, 'vivienda'),
    _col('condicion_vivienda', 'Condición de vivienda', 24, 'vivienda'),
    _col('estado_residencia', 'Estado de residencia', 20, 'vivienda'),
    _col('municipio_residencia', 'Municipio de residencia', 20, 'vivienda'),
    _col('parroquia_residencia', 'Parroquia de residencia', 20, 'vivienda'),
)

CARGOS: tuple[DefinicionColumna, ...] = (
    _col('#', '#', 7, 'identificacion', por_defecto=True, alineacion='center'),
    _col('codigo', 'Código', 16, 'cargo', por_defecto=True),
    _col('cedula', 'Cédula', 20, 'identificacion', por_defecto=True, obligatoria=True),
    _col('empleado', 'Empleado', 36, 'identificacion', por_defecto=True, obligatoria=True),
    _col('cargo', 'Cargo', 32, 'cargo', por_defecto=True),
    _col('cargo_especifico', 'Cargo específico', 28, 'cargo', por_defecto=True),
    _col('grado', 'Grado', 12, 'cargo', por_defecto=True),
    _col('tipo_nomina', 'Tipo de nómina', 24, 'cargo', por_defecto=True),
    _col('organismo_adscrito', 'Organismo adscrito', 30, 'cargo', por_defecto=True),
    _col('estatus', 'Estatus', 16, 'cargo', por_defecto=True),
    _col('dependencia', 'Dependencia', 26, 'estructura'),
    _col('direccion_general', 'Dirección general', 28, 'estructura'),
    _col('direccion_linea', 'Dirección de línea', 28, 'estructura'),
    _col('coordinacion', 'Coordinación', 24, 'estructura'),
    _col('tipo_personal', 'Tipo de personal', 20, 'cargo'),
    _col('sexo', 'Sexo', 10, 'persona'),
    _col('fecha_nacimiento', 'Fecha de nacimiento', 19, 'persona', formato='fecha'),
    _col('nombres', 'Nombres', 24, 'persona'),
    _col('apellidos', 'Apellidos', 24, 'persona'),
)

CATALOGOS: dict[str, tuple[DefinicionColumna, ...]] = {
    'trabajadores': TRABAJADORES,
    'familiares': FAMILIARES,
    'egresados': EGRESADOS,
    'cargos': CARGOS,
}

# Tipo de exportación (infraestructura de reportes) -> catálogo.
TIPO_A_CATALOGO: dict[str, str] = {
    'personal_activo': 'trabajadores',
    'pasivos': 'egresados',
    'egresados': 'egresados',
    'familiares_activos': 'familiares',
    'familiares_pasivos': 'familiares',
    'codigos': 'cargos',
    'trabajadores': 'trabajadores',
    'familiares': 'familiares',
    'cargos': 'cargos',
}


def _definiciones(tipo: str) -> tuple[DefinicionColumna, ...]:
    catalogo = TIPO_A_CATALOGO.get(tipo)
    if not catalogo:
        raise ValidationError(f'Tipo de reporte sin columnas configurables: «{tipo}».')
    return CATALOGOS[catalogo]


def definiciones_por_clave(tipo: str) -> dict[str, DefinicionColumna]:
    return {d.clave: d for d in _definiciones(tipo)}


def columnas_por_defecto(tipo: str) -> list[str]:
    return [d.clave for d in _definiciones(tipo) if d.por_defecto]


def columnas_obligatorias(tipo: str) -> list[str]:
    return [d.clave for d in _definiciones(tipo) if d.obligatoria]


def normalizar_solicitud(columnas: object) -> list[str] | None:
    """Convierte `None` (sin parámetro) o una lista/CSV en claves limpias.

    - `None` significa «usar las columnas por defecto».
    - Un texto vacío o una lista vacía son una selección explícita inválida.
    """
    if columnas is None:
        return None
    if isinstance(columnas, str):
        partes = [parte.strip() for parte in columnas.split(',')]
        if partes == ['']:
            return []
        return [parte for parte in partes if parte]
    if isinstance(columnas, (list, tuple, set, frozenset)):
        if not all(isinstance(item, str) for item in columnas):
            raise ValidationError('Las columnas del PDF deben ser una lista de textos.')
        return [item.strip() for item in columnas if item.strip()]
    raise ValidationError('Las columnas del PDF deben enviarse como una lista o texto separado por comas.')


def resolver_columnas_reporte(
    tipo: str,
    columnas_solicitadas: object = None,
    *,
    ancho_util_mm: float = ANCHO_UTIL_PDF_MM,
) -> list[str]:
    """Valida la selección y devuelve las claves en orden de impresión."""
    definiciones = _definiciones(tipo)
    por_clave = {d.clave: d for d in definiciones}
    solicitadas = normalizar_solicitud(columnas_solicitadas)

    if solicitadas is None:
        return [d.clave for d in definiciones if d.por_defecto]
    if not solicitadas:
        raise ValidationError('Seleccione al menos una columna para generar el PDF.')

    duplicadas = []
    vistas = set()
    for clave in solicitadas:
        if clave in vistas and clave not in duplicadas:
            duplicadas.append(clave)
        vistas.add(clave)
    if duplicadas:
        raise ValidationError(
            f'No se permiten columnas duplicadas en el PDF: {", ".join(duplicadas)}.'
        )

    desconocidas = [clave for clave in solicitadas if clave not in por_clave]
    if desconocidas:
        raise ValidationError(
            f'Columnas no válidas para este reporte: {", ".join(desconocidas)}.'
        )

    faltantes = [
        d.clave for d in definiciones if d.obligatoria and d.clave not in vistas
    ]
    if faltantes:
        raise ValidationError(
            'El PDF debe incluir las columnas obligatorias de nombre y cédula: '
            f'{", ".join(faltantes)}.'
        )

    if len(solicitadas) > MAX_COLUMNAS_PDF:
        raise ValidationError(
            f'El PDF admite como máximo {MAX_COLUMNAS_PDF} columnas '
            f'(seleccionó {len(solicitadas)}).'
        )

    ancho_minimo = sum(por_clave[clave].ancho_min_mm for clave in solicitadas)
    if ancho_minimo > ancho_util_mm + 0.01:
        raise ValidationError(
            'La selección de columnas no cabe en el ancho del PDF (A4 horizontal). '
            'Quite una columna ancha, por ejemplo Dirección exacta, o elija una más angosta.'
        )

    return solicitadas


def definiciones_resueltas(tipo: str, claves: list[str]) -> list[DefinicionColumna]:
    por_clave = definiciones_por_clave(tipo)
    return [por_clave[clave] for clave in claves]


def formatear_valor(definicion: DefinicionColumna, valor: object) -> str:
    """Formato de presentación por columna (fechas, Sí/No, vacíos)."""
    if valor is None or valor == '':
        return '—'
    if definicion.formato == 'fecha':
        if isinstance(valor, datetime):
            return valor.strftime('%d/%m/%Y')
        if isinstance(valor, date):
            return valor.strftime('%d/%m/%Y')
        texto = str(valor).strip()
        if len(texto) >= 10 and texto[4:5] == '-' and texto[7:8] == '-':
            try:
                return date.fromisoformat(texto[:10]).strftime('%d/%m/%Y')
            except ValueError:
                return texto
        return texto
    if definicion.formato == 'booleano':
        if isinstance(valor, bool):
            return 'Sí' if valor else 'No'
        texto = str(valor).strip().lower()
        if texto in ('t', 'true', '1', 'sí', 'si'):
            return 'Sí'
        if texto in ('f', 'false', '0', 'no'):
            return 'No'
        return str(valor)
    return str(valor)


def formatear_filas_para_exportacion(
    filas: list[dict], definiciones: list[DefinicionColumna],
) -> list[dict]:
    """Devuelve copias con todas las columnas seleccionadas formateadas y presentes."""
    preparadas = []
    for fila in filas:
        copia = dict(fila)
        for definicion in definiciones:
            copia[definicion.clave] = formatear_valor(
                definicion, copia.get(definicion.clave),
            )
        preparadas.append(copia)
    return preparadas

"""
Cálculo puro de la elegibilidad de jubilación (sin Django ni ORM).

La fuente de la antigüedad es la fórmula oficial de RRHH
(`tiempo_servicio.calcular_tiempo_comercial`, método comercial 30E/360) sobre
los periodos de servicio APN: antecedentes cerrados más el tramo en curso de
CONATEL. La edad y los años exigidos por sexo, las ventanas de aviso y la
exigencia de cotizaciones llegan como `CriteriosJubilacion`, de modo que todo
sea configurable desde la interfaz.

Regla de negocio: la fecha de elegibilidad es la **mayor** entre la fecha en
que se cumple la edad y la fecha en que se alcanzan los años de servicio; ambas
condiciones deben cumplirse.
"""
from dataclasses import dataclass
from datetime import date, timedelta

from apps.personal.shared.domain.services.tiempo_servicio import (
    dias_comerciales_de_periodos,
)

ESTADO_ELEGIBLE = 'ELEGIBLE'
ESTADO_PROXIMO = 'PROXIMO'
ESTADO_LEJOS = 'LEJOS'
ESTADO_DATOS_INCOMPLETOS = 'DATOS_INCOMPLETOS'
ESTADO_ANTECEDENTES_INCOMPLETOS = 'ANTECEDENTES_INCOMPLETOS'

HITO_ELEGIBLE = 'ELEGIBLE'
HITO_LEJOS = 'LEJOS'
HITO_DATOS_INCOMPLETOS = 'DATOS_INCOMPLETOS'
HITO_ANTECEDENTES_INCOMPLETOS = 'ANTECEDENTES_INCOMPLETOS'


ESTADO_ALERTA_PENDIENTE = 'PENDIENTE'
ESTADO_ALERTA_ATENDIDA = 'ATENDIDA'
ESTADO_ALERTA_DESCARTADA = 'DESCARTADA'


def construir_clave_alerta(empleado_id, hito: str, fecha_elegibilidad) -> str:
    """Clave estable de la alerta persistida (una por empleado, hito y fecha)."""
    fecha = fecha_elegibilidad.isoformat() if fecha_elegibilidad else 'SIN_FECHA'
    return f'{empleado_id}:{hito}:{fecha}'[:180]

DIAS_POR_ANIO = 360  # método comercial 30E/360
MAX_DIAS_PROYECCION = 366 * 60  # tope de seguridad al buscar la fecha de servicio

MOTIVO_SIN_NACIMIENTO = 'Falta la fecha de nacimiento.'
MOTIVO_SEXO_DESCONOCIDO = 'El sexo registrado no permite aplicar la edad de jubilación.'
MOTIVO_SIN_SERVICIO = 'No hay periodos de servicio APN para proyectar la antigüedad.'
MOTIVO_COTIZACIONES = (
    'Las cotizaciones de la Tesorería de Seguridad Social no están disponibles en GATH: '
    'verifíquelas antes de formalizar la jubilación.'
)


@dataclass(frozen=True)
class PeriodoServicio:
    """Tramo de servicio APN. `fin=None` es el tramo en curso (se proyecta hasta el corte)."""

    inicio: date
    fin: date | None = None


@dataclass(frozen=True)
class CriteriosJubilacion:
    edad_mujer: int = 55
    edad_hombre: int = 60
    anios_servicio_mujer: int = 25
    anios_servicio_hombre: int = 25
    meses_aviso: tuple[int, ...] = (12, 6, 3)
    exigir_cotizaciones: bool = False
    cotizaciones_minimas: int = 60

    def edad_para(self, sexo: str) -> int:
        return self.edad_mujer if normalizar_sexo(sexo) == 'MUJER' else self.edad_hombre

    def anios_para(self, sexo: str) -> int:
        return (
            self.anios_servicio_mujer
            if normalizar_sexo(sexo) == 'MUJER'
            else self.anios_servicio_hombre
        )


@dataclass(frozen=True)
class ResultadoJubilacion:
    estado: str
    hito: str
    fecha_elegibilidad: date | None
    fecha_edad: date | None
    fecha_servicio: date | None
    edad: int | None
    anios_servicio: float
    meses_restantes: int | None
    dias_restantes: int | None
    motivos: tuple[str, ...] = ()
    cotizaciones_por_verificar: bool = False
    edad_requerida: int | None = None
    anios_requeridos: int | None = None


def normalizar_sexo(sexo: str | None) -> str:
    """Devuelve 'MUJER', 'HOMBRE' o '' a partir del catálogo legado de sexo."""
    texto = ' '.join(str(sexo or '').strip().upper().split())
    if not texto:
        return ''
    if texto in {'F', 'MUJER', 'FEMENINO', 'DAMA', 'FEMENINA'} or texto.startswith('FEM'):
        return 'MUJER'
    if texto in {'M', 'HOMBRE', 'MASCULINO', 'CABALLERO', 'MASCULINA'} or texto.startswith('MASC'):
        return 'HOMBRE'
    return ''


def calcular_edad(fecha_nacimiento: date | None, corte: date) -> int | None:
    if fecha_nacimiento is None:
        return None
    return corte.year - fecha_nacimiento.year - (
        (corte.month, corte.day) < (fecha_nacimiento.month, fecha_nacimiento.day)
    )


def sumar_anios(fecha: date, anios: int) -> date:
    """Suma años de calendario; el 29 de febrero cae al 28 en años no bisiestos."""
    try:
        return fecha.replace(year=fecha.year + anios)
    except ValueError:
        return fecha.replace(year=fecha.year + anios, day=28)


def _dias_hasta(periodos: list[PeriodoServicio], corte: date) -> int:
    """Días comerciales acumulados a la fecha de corte (los tramos en curso se cortan)."""
    recortados: list[tuple[date, date]] = []
    for periodo in periodos:
        fin = periodo.fin or corte
        fin = min(fin, corte)
        if periodo.inicio > corte or fin < periodo.inicio:
            continue
        recortados.append((periodo.inicio, fin))
    return dias_comerciales_de_periodos(recortados)


def _fecha_para_dias(periodos: list[PeriodoServicio], objetivo: int, corte: date) -> date | None:
    """Primera fecha en que la antigüedad alcanza `objetivo` días comerciales.

    Solo se puede proyectar si hay un tramo en curso (`fin=None`). Se usa búsqueda
    binaria sobre los días porque los huecos y los solapamientos hacen que la
    antigüedad no avance de forma lineal.
    """
    actual = _dias_hasta(periodos, corte)
    if actual >= objetivo:
        return corte
    if not any(p.fin is None and p.inicio <= corte for p in periodos):
        return None

    faltan = objetivo - actual
    inicio_curso = min(p.inicio for p in periodos if p.fin is None)
    espera = max(0, (inicio_curso - corte).days)
    margen = min(MAX_DIAS_PROYECCION, max(faltan + espera + 366, 400))
    bajo, alto = 0, margen
    if _dias_hasta(periodos, corte + timedelta(days=alto)) < objetivo:
        return None
    while bajo < alto:
        medio = (bajo + alto) // 2
        if _dias_hasta(periodos, corte + timedelta(days=medio)) >= objetivo:
            alto = medio
        else:
            bajo = medio + 1
    return corte + timedelta(days=bajo)


def sumar_meses(fecha: date, meses: int) -> date:
    """Suma meses de calendario; si el día no existe en el mes destino, usa el último."""
    total = fecha.year * 12 + (fecha.month - 1) + meses
    anio, mes = divmod(total, 12)
    mes += 1
    dias_mes = (
        29 if mes == 2 and (anio % 4 == 0 and (anio % 100 != 0 or anio % 400 == 0))
        else 28 if mes == 2
        else 30 if mes in (4, 6, 9, 11)
        else 31
    )
    return date(anio, mes, min(fecha.day, dias_mes))


def meses_entre(desde: date, hasta: date) -> int:
    """Meses (aproximados) entre dos fechas, solo para mostrar al usuario."""
    if hasta <= desde:
        return 0
    return max(1, int((hasta - desde).days / 31 + 0.5))


def hito_para_fecha(fecha: date, corte: date, meses_aviso: tuple[int, ...]) -> str:
    """Primer umbral configurado en el que ya cae la fecha de elegibilidad."""
    umbrales = sorted({m for m in meses_aviso if m > 0})
    for meses in umbrales:
        if fecha <= sumar_meses(corte, meses):
            return f'MESES_{meses}'
    return HITO_LEJOS


def hito_para_meses(meses: int, meses_aviso: tuple[int, ...]) -> str:
    umbrales = sorted({m for m in meses_aviso if m > 0})
    aplicables = [m for m in umbrales if meses <= m]
    return f'MESES_{min(aplicables)}' if aplicables else HITO_LEJOS


def evaluar_jubilacion(
    *,
    fecha_nacimiento: date | None,
    sexo: str | None,
    periodos: list[PeriodoServicio] | None,
    criterios: CriteriosJubilacion,
    corte: date,
) -> ResultadoJubilacion:
    """Evalúa a una persona activa y devuelve su estado frente a la jubilación."""
    periodos = list(periodos or [])
    sexo_normalizado = normalizar_sexo(sexo)
    edad = calcular_edad(fecha_nacimiento, corte)
    anios_servicio = round(_dias_hasta(periodos, corte) / DIAS_POR_ANIO, 4)
    motivos: list[str] = []
    cotizaciones = criterios.exigir_cotizaciones

    if fecha_nacimiento is None:
        motivos.append(MOTIVO_SIN_NACIMIENTO)
    if not sexo_normalizado:
        motivos.append(MOTIVO_SEXO_DESCONOCIDO)
    if cotizaciones:
        motivos.append(f'{MOTIVO_COTIZACIONES} Mínimo configurado: {criterios.cotizaciones_minimas}.')

    if fecha_nacimiento is None or not sexo_normalizado:
        return ResultadoJubilacion(
            estado=ESTADO_DATOS_INCOMPLETOS,
            hito=HITO_DATOS_INCOMPLETOS,
            fecha_elegibilidad=None,
            fecha_edad=None,
            fecha_servicio=None,
            edad=edad,
            anios_servicio=anios_servicio,
            meses_restantes=None,
            dias_restantes=None,
            motivos=tuple(motivos),
            cotizaciones_por_verificar=cotizaciones,
        )

    edad_requerida = criterios.edad_para(sexo_normalizado)
    anios_requeridos = criterios.anios_para(sexo_normalizado)
    fecha_edad = sumar_anios(fecha_nacimiento, edad_requerida)
    fecha_servicio = _fecha_para_dias(periodos, anios_requeridos * DIAS_POR_ANIO, corte)

    if fecha_servicio is None:
        motivos.append(MOTIVO_SIN_SERVICIO)
        return ResultadoJubilacion(
            estado=ESTADO_ANTECEDENTES_INCOMPLETOS,
            hito=HITO_ANTECEDENTES_INCOMPLETOS,
            fecha_elegibilidad=None,
            fecha_edad=fecha_edad,
            fecha_servicio=None,
            edad=edad,
            anios_servicio=anios_servicio,
            meses_restantes=None,
            dias_restantes=None,
            motivos=tuple(motivos),
            cotizaciones_por_verificar=cotizaciones,
            edad_requerida=edad_requerida,
            anios_requeridos=anios_requeridos,
        )

    fecha_elegibilidad = max(fecha_edad, fecha_servicio)
    dias_restantes = max(0, (fecha_elegibilidad - corte).days)
    meses_restantes = meses_entre(corte, fecha_elegibilidad)
    if fecha_elegibilidad <= corte:
        estado, hito = ESTADO_ELEGIBLE, HITO_ELEGIBLE
        meses_restantes = 0
    else:
        hito = hito_para_fecha(fecha_elegibilidad, corte, criterios.meses_aviso)
        estado = ESTADO_PROXIMO if hito != HITO_LEJOS else ESTADO_LEJOS

    return ResultadoJubilacion(
        estado=estado,
        hito=hito,
        fecha_elegibilidad=fecha_elegibilidad,
        fecha_edad=fecha_edad,
        fecha_servicio=fecha_servicio,
        edad=edad,
        anios_servicio=anios_servicio,
        meses_restantes=meses_restantes,
        dias_restantes=dias_restantes,
        motivos=tuple(motivos),
        cotizaciones_por_verificar=cotizaciones,
        edad_requerida=edad_requerida,
        anios_requeridos=anios_requeridos,
    )


__all__ = [
    'ESTADO_ALERTA_ATENDIDA',
    'ESTADO_ALERTA_DESCARTADA',
    'ESTADO_ALERTA_PENDIENTE',
    'ESTADO_ANTECEDENTES_INCOMPLETOS',
    'ESTADO_DATOS_INCOMPLETOS',
    'ESTADO_ELEGIBLE',
    'ESTADO_LEJOS',
    'ESTADO_PROXIMO',
    'HITO_ANTECEDENTES_INCOMPLETOS',
    'HITO_DATOS_INCOMPLETOS',
    'HITO_ELEGIBLE',
    'HITO_LEJOS',
    'CriteriosJubilacion',
    'PeriodoServicio',
    'ResultadoJubilacion',
    'calcular_edad',
    'construir_clave_alerta',
    'evaluar_jubilacion',
    'hito_para_fecha',
    'hito_para_meses',
    'meses_entre',
    'normalizar_sexo',
    'sumar_anios',
    'sumar_meses',
]

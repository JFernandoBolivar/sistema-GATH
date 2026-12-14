"""
Cálculo de tiempo de servicio / APN (R-05, B4.3).

Vivía en `RAC/utils/tiempo_servicio.py`. Se traslada tal cual (sin cambiar
comportamiento) al paquete de dominio compartido entre `personal` activo y
pasivo (`apps/personal/shared/domain/services/`), porque `apps/personal`
todavía no separa submódulos `activo/`/`pasivo/` propios (B4.3/B4.4) y esta
lógica la usan serializers de ambos flujos.

Módulo puro (sin Django, sin ORM — regla B1): solo `datetime`.

⚠️ RIESGO DOCUMENTADO (D-05, pendiente — NO resuelto en esta tarea): el
modelo `Employee`/`EmployeeModel` persiste una columna `total_anos_apn`
(`DecimalField`, ver `RAC/models/personal_models.py` y
`apps/personal/infrastructure/models/personal_models.py:14`) que, según el
plan (§I.2.2 R-05, decisión D-05), se sospecha calculada también por un
trigger PL/pgSQL en producción. Eso significa que el "años de servicio" que
ve el usuario puede depender de **dos fuentes de cálculo distintas** (este
módulo Python vs. el trigger de BD) y no hay hoy evidencia de cuál gana en
cada pantalla. La decisión D-05 exige auditar el trigger real en producción
(acción pendiente **A-02**, DBA/Operaciones) y unificar en una única fuente
autoritativa (**B18**: prohibida la duplicación de reglas de negocio en
Python y BD). Resolver esa auditoría y la unificación está fuera de alcance
de esta reubicación mecánica.
"""
from datetime import date

# Fórmula de RRHH (2026-11-03): método comercial 30E/360 con día inclusivo según
# el mes de egreso y fusión de periodos solapados o contiguos. Reemplaza la
# versión anterior (+1 siempre, sin ajuste del día 31 ni fusión).

_MESES_DE_31_DIAS = {1, 3, 5, 7, 8, 10, 12}


def _ajustar_dia_30_360(dia: int) -> int:
    """Ajuste dia 31 -> 30 de la convencion europea 30E/360
    (equivalente al parametro VERDADERO de la funcion DIAS360 de Excel)."""
    return 30 if dia == 31 else dia


def calcular_tiempo_comercial(fecha_inicio: date, fecha_fin: date):
    """
    Retorna dict con years, months, days usando metodo comercial 30E/360.

    Suma 1 dia inclusivo (dia de inicio + dia de fin) solo cuando el mes de
    egreso tiene 30 dias o menos (abril, junio, septiembre, noviembre y
    febrero). Cuando el mes de egreso tiene 31 dias (enero, marzo, mayo,
    julio, agosto, octubre, diciembre) no se suma el dia inclusivo.
    """
    dia_inicio = _ajustar_dia_30_360(fecha_inicio.day)
    dia_fin = _ajustar_dia_30_360(fecha_fin.day)

    dia_inclusivo = 0 if fecha_fin.month in _MESES_DE_31_DIAS else 1

    dias_totales = (fecha_fin.year - fecha_inicio.year) * 360                  + (fecha_fin.month - fecha_inicio.month) * 30                  + (dia_fin - dia_inicio) + dia_inclusivo

    years = dias_totales // 360
    resto = dias_totales % 360
    months = resto // 30
    days = resto % 30
    return {"years": years, "months": months, "days": days, "total_dias": dias_totales}


def fusionar_periodos(periodos):
    """Fusiona periodos contiguos o solapados (egreso de uno >= ingreso del
    siguiente) para no aplicar el dia inclusivo dos veces sobre la misma
    fecha frontera compartida entre antecedentes."""
    ordenados = sorted(periodos, key=lambda p: p[0])
    fusionados = []
    for inicio, fin in ordenados:
        if fusionados and inicio <= fusionados[-1][1]:
            ultimo_inicio, ultimo_fin = fusionados[-1]
            fusionados[-1] = (ultimo_inicio, max(ultimo_fin, fin))
        else:
            fusionados.append((inicio, fin))
    return fusionados


# Compatibilidad con llamadores internos que usaban el nombre privado.
_fusionar_periodos = fusionar_periodos


def calcular_total_apn(
    antecedentes_qs,
    *,
    fecha_corte=None,
    fecha_ingreso_en_curso=None,
    fecha_egreso_en_curso=None,
):
    """
    Suma los antecedentes cerrados y, cuando se indica `fecha_corte`, el periodo
    EN CURSO en CONATEL (desde el antecedente abierto o, si falta, desde la
    fecha de ingreso de respaldo —el primer contrato vigente—) hasta la fecha
    de corte o de egreso. Los periodos solapados o contiguos se fusionan antes
    de calcular, para que el día inclusivo se aplique una sola vez por segmento
    real de tiempo servido.

    Sin `fecha_corte` conserva el comportamiento histórico (solo cerrados) y
    devuelve exactamente `{years, months, days}` para no romper a los llamadores
    que aún no piden el desglose.

    Con `fecha_corte` devuelve además:
      - `antecedentes`: tiempo de los ciclos cerrados;
      - `en_curso`: tiempo del periodo CONATEL en curso (o None);
      - `total_dias`: días comerciales totales;
      - `completo`: False si no hay fecha de ingreso para el periodo en curso.

    Acepta un QuerySet, una lista o el RelatedManager de `antecedentes_servicio`
    (el manager de la relación inversa no es iterable directamente).
    """
    if hasattr(antecedentes_qs, "all"):
        antecedentes_qs = antecedentes_qs.all()
    antecedentes = list(antecedentes_qs)

    cerrados = [
        (ant.fecha_ingreso, ant.fecha_egreso)
        for ant in antecedentes
        if ant.fecha_ingreso and ant.fecha_egreso
    ]
    abiertos = [
        ant.fecha_ingreso
        for ant in antecedentes
        if ant.fecha_ingreso and not ant.fecha_egreso
    ]

    antecedentes_resultado = _total_desde_periodos(cerrados)

    if fecha_corte is None:
        return antecedentes_resultado

    inicio_curso = min(abiertos) if abiertos else fecha_ingreso_en_curso
    fin_curso = fecha_egreso_en_curso or fecha_corte
    en_curso = None
    periodos = list(cerrados)
    completo = inicio_curso is not None
    if inicio_curso is not None and fin_curso >= inicio_curso:
        periodos.append((inicio_curso, fin_curso))
        en_curso = _total_desde_periodos([(inicio_curso, fin_curso)])

    total = _total_desde_periodos(periodos)
    return {
        **total,
        'total_dias': _dias_desde_periodos(periodos),
        'antecedentes': antecedentes_resultado,
        'en_curso': en_curso,
        'inicio_curso': inicio_curso,
        'completo': completo,
    }


def _dias_desde_periodos(periodos) -> int:
    return dias_comerciales_de_periodos(periodos)


def dias_comerciales_de_periodos(periodos) -> int:
    """Días comerciales 30E/360 de una lista de (inicio, fin), fusionando antes."""
    total_dias = 0
    for inicio, fin in fusionar_periodos(periodos):
        total_dias += calcular_tiempo_comercial(inicio, fin)["total_dias"]
    return total_dias


def _total_desde_periodos(periodos) -> dict:
    total_dias = _dias_desde_periodos(periodos)
    years = total_dias // 360
    resto = total_dias % 360
    months = resto // 30
    days = resto % 30
    return {"years": years, "months": months, "days": days}


def anios_fraccionarios(*, years: int, months: int, days: int) -> float:
    """Convierte el resultado oficial a años fraccionarios (G9).

    Es la ÚNICA conversión usada por `_total_anos_apn_calculado` y la que la
    anotación SQL debe reproducir (probada con tolerancia 1e-4).
    """
    return round(years + months / 12.0 + days / 365.0, 4)


def formatear_tiempo_servicio(anos) -> str:
    """Años fraccionarios → texto legible, sin decimales largos (FIX-QA14).

    Réplica de `formatearTiempoServicio` del frontend (Autogestión), para que
    pantalla, PDF y Excel muestren exactamente el mismo texto:
    «3 días de servicio en APN», «4 años y 6 meses de servicio en APN»…
    """
    try:
        valor = float(anos)
    except (TypeError, ValueError):
        valor = 0.0
    if valor <= 0:
        return '0 días de servicio en APN'

    if valor < 1:
        total_dias = round(valor * 365)
        if total_dias < 30:
            dias = max(1, total_dias)
            return f'{dias} {"día" if dias == 1 else "días"} de servicio en APN'
        meses = int(total_dias // 30.4375)
        dias_restantes = round(total_dias % 30.4375)
        if dias_restantes == 0 or meses >= 12:
            m = min(11, max(1, meses))
            return f'{m} {"mes" if m == 1 else "meses"} de servicio en APN'
        return (
            f'{meses} {"mes" if meses == 1 else "meses"} y '
            f'{dias_restantes} {"día" if dias_restantes == 1 else "días"} de servicio en APN'
        )

    anios_enteros = int(valor)
    meses = round((valor - anios_enteros) * 12)
    if meses == 0:
        return f'{anios_enteros} {"año" if anios_enteros == 1 else "años"} de servicio en APN'
    if meses >= 12:
        return f'{anios_enteros + 1} años de servicio en APN'
    return (
        f'{anios_enteros} {"año" if anios_enteros == 1 else "años"} y '
        f'{meses} {"mes" if meses == 1 else "meses"} de servicio en APN'
    )

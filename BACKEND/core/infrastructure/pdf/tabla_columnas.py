"""
Cálculo puro de anchos para tablas PDF configurables.

Las definiciones llegan como diccionarios desde la capa de reportes (contrato
JSON-like, sin importar `apps/` desde `core/`): cada una trae `ancho_min_mm` y
`peso`. El ancho disponible se reparte entre el mínimo garantizado y el
excedente proporcional al peso, de modo que la tabla nunca supera la página.
"""
from reportlab.lib.units import mm

TOLERANCIA_MM = 0.01


def calcular_anchos_columnas(
    definiciones: list[dict], ancho_disponible: float,
) -> list[float]:
    """Devuelve anchos en puntos que suman exactamente `ancho_disponible`."""
    if not definiciones:
        raise ValueError('La tabla necesita al menos una definición de columna.')
    minimos = [float(d.get('ancho_min_mm', 0) or 0) * mm for d in definiciones]
    if any(minimo <= 0 for minimo in minimos):
        raise ValueError('Cada columna debe tener un ancho mínimo positivo.')
    total_minimo = sum(minimos)
    if total_minimo > ancho_disponible + TOLERANCIA_MM * mm:
        raise ValueError(
            'La selección de columnas no cabe en el ancho disponible del PDF.'
        )
    excedente = max(0.0, ancho_disponible - total_minimo)
    pesos = [
        float(d.get('peso') or d.get('ancho_min_mm') or 1)
        for d in definiciones
    ]
    total_peso = sum(pesos)
    if total_peso <= 0:
        pesos = [1.0] * len(definiciones)
        total_peso = float(len(definiciones))
    anchos = [
        minimo + excedente * (peso / total_peso)
        for minimo, peso in zip(minimos, pesos)
    ]
    # Ajuste de coma flotante: la suma debe quedar dentro del ancho útil.
    diferencia = ancho_disponible - sum(anchos)
    if abs(diferencia) > 1e-7:
        anchos[-1] += diferencia
    return anchos

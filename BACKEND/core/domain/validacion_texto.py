"""Reglas puras de texto por tipo de campo (espejo del frontend).

El frontend valida antes de enviar y las Server Actions revalidan; estas reglas
son la tercera barrera en la API, para que un cliente directo tampoco pueda
guardar números sueltos o símbolos donde va un nombre.
"""
import re

# Mismo conjunto que `shared/domain/validation` del frontend.
TEXTO_INSTITUCIONAL_RE = re.compile(r"^[A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ\s.,'()&/-]+$")
TEXTO_MEDICO_RE = re.compile(r"^[A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ\s.,;:()'/%+\-]+$")
CODIGO_TEXTO_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]*$")
# Nombres de catálogo (país, parentesco, nómina, motivo, tipo de soporte):
# letras, espacios y signos propios del nombre; nunca cifras.
NOMBRE_PROPIO_RE = re.compile(r"^[A-Za-záéíóúüñàèìòùâêîôûäëïöüÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÄËÏÖÜ\s'’`\-.()]+$")
# `[^\W\d_]` con UNICODE equivale a una letra (incluye acentos y ñ).
LETRA_RE = re.compile(r"[^\W\d_]", re.UNICODE)


def _normalizar(valor) -> str:
    return " ".join(str(valor).split())


def _exigir_letra(valor: str, etiqueta: str) -> None:
    if not LETRA_RE.search(valor):
        raise ValueError(f"{etiqueta} debe incluir al menos una letra.")


def validar_texto_institucional(valor, *, etiqueta: str = "El texto") -> str | None:
    """Nombres institucionales: letras, números y signos de nombre; al menos una letra."""
    if valor is None:
        return None
    valor = _normalizar(valor)
    if not valor:
        return valor
    if not TEXTO_INSTITUCIONAL_RE.match(valor):
        raise ValueError(
            f"{etiqueta} solo admite letras, números y signos como . , ' ( ) & / -."
        )
    _exigir_letra(valor, etiqueta)
    return valor.upper()


def validar_texto_medico(valor, *, etiqueta: str = "El texto") -> str | None:
    """Condiciones médicas: admite cifras clínicas («Diabetes tipo 2»), exige letras."""
    if valor is None:
        return None
    valor = _normalizar(valor)
    if not valor:
        return valor
    if not TEXTO_MEDICO_RE.match(valor):
        raise ValueError(f"{etiqueta} solo admite letras, números y signos como . , ( ) / - + %.")
    _exigir_letra(valor, etiqueta)
    return valor.upper()


def validar_codigo_texto(valor, *, etiqueta: str = "El código") -> str | None:
    """Códigos, tallas y regiones: letras, números, punto, guion, barra y guion bajo."""
    if valor is None:
        return None
    valor = str(valor).strip()
    if not valor:
        return valor
    if not CODIGO_TEXTO_RE.match(valor):
        raise ValueError(
            f"{etiqueta} solo admite letras, números, punto, guion, barra y guion bajo."
        )
    return valor.upper()


def validar_nombre_propio(valor, *, etiqueta: str = "El nombre") -> str | None:
    """Nombres de catálogo: letras, espacios y signos del nombre; sin cifras."""
    if valor is None:
        return None
    valor = _normalizar(valor)
    if not valor:
        return valor
    if not NOMBRE_PROPIO_RE.match(valor):
        raise ValueError(
            f"{etiqueta} solo admite letras, espacios y signos como - ' ( ) .; no números."
        )
    _exigir_letra(valor, etiqueta)
    return valor.upper()

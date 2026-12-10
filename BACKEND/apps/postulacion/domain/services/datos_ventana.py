"""
Esquema mínimo y documentado del formulario de la Ventana 1 (`datos_ventana1`). Puro: sin Django.

Los formularios completos (familiares, vivienda, salud, tallas, planillas) vienen en tareas posteriores; este
esquema solo cubre lo básico y se reemplaza sin tocar el resto. Todas las claves son OPCIONALES al guardar un
borrador; las de `CAMPOS_OBLIGATORIOS_ENVIO` deben estar presentes para ENVIAR la Ventana 1. Una clave que no
está en el esquema se rechaza (nada de datos arbitrarios en el JSON).

    {
      "fecha_nacimiento":   "AAAA-MM-DD"       fecha pasada, no futura
      "sexo":               "M" | "F"
      "nacionalidad":       "V" | "E"
      "estado_civil":       texto, máx. 30
      "telefono_alterno":   teléfono válido (se normaliza a E.164)
    }

La dirección estructurada vive en la Ventana 2 (estado, municipio, parroquia, código postal y dirección exacta).
El contacto de emergencia también se pide en la Ventana 2 con el parentesco del catálogo.
"""
from datetime import date

from core.domain.exceptions import ValidationError
from core.domain.validacion_personas import validar_telefono

CAMPOS_OBLIGATORIOS_ENVIO: tuple[str, ...] = ('fecha_nacimiento', 'sexo')
_CLAVES = frozenset({
    'fecha_nacimiento', 'sexo', 'nacionalidad', 'estado_civil', 'telefono_alterno',
    'academico', 'experiencia', 'cv', 'disponibilidad', 'idiomas', 'certificaciones', 'referencias',
})
_BLOQUES = (
    'academico', 'experiencia', 'cv', 'disponibilidad', 'idiomas', 'certificaciones', 'referencias',
)
_NIVELES_IDIOMA = ('BASICO', 'INTERMEDIO', 'AVANZADO', 'NATIVO')
_CLAVES_ACADEMICO = frozenset({'nivel', 'titulo', 'institucion', 'anio'})
_CLAVES_EXPERIENCIA = frozenset({'empresa', 'cargo', 'desde', 'hasta', 'funciones'})
_CLAVES_CV = frozenset({'url'})
_CLAVES_DISPONIBILIDAD = frozenset({'fecha', 'modalidad', 'movilidad'})
_CLAVES_IDIOMA = frozenset({'idioma', 'nivel'})
_CLAVES_CERTIFICACION = frozenset({'nombre', 'institucion', 'anio'})
_CLAVES_REFERENCIA = frozenset({'nombre', 'relacion', 'telefono'})


def _texto(valor, etiqueta: str, campo: str, maximo: int) -> str:
    if not isinstance(valor, str):
        raise ValidationError(f"{etiqueta} debe ser un texto.", campo=campo)
    valor = ' '.join(valor.split())
    if len(valor) > maximo:
        raise ValidationError(f"{etiqueta} admite como máximo {maximo} caracteres.", campo=campo)
    return valor


def _telefono(valor, etiqueta: str, campo: str) -> str:
    try:
        return validar_telefono(_texto(valor, etiqueta, campo, 30), etiqueta=etiqueta) or ''
    except ValueError as e:
        raise ValidationError(str(e), campo=campo) from e


def validar_datos_ventana1(datos: dict, hoy: date) -> dict:
    """Devuelve los datos normalizados o lanza `ValidationError` indicando el campo."""
    if not isinstance(datos, dict):
        raise ValidationError("Los datos de la Ventana 1 deben ser un objeto.", campo='datos_ventana1')
    desconocidas = sorted(set(datos) - _CLAVES)
    if desconocidas:
        raise ValidationError(
            f"Datos no admitidos en la Ventana 1: {', '.join(desconocidas)}.", campo='datos_ventana1',
        )
    limpio: dict = {}
    for clave, valor in datos.items():
        campo = f'datos_ventana1.{clave}'
        if valor in (None, ''):
            continue  # un campo vacío equivale a no informado
        if clave == 'fecha_nacimiento':
            try:
                fecha = date.fromisoformat(str(valor))
            except ValueError as e:
                raise ValidationError("La fecha de nacimiento debe tener el formato AAAA-MM-DD.", campo=campo) from e
            if fecha > hoy:
                raise ValidationError("La fecha de nacimiento no puede ser futura.", campo=campo)
            limpio[clave] = fecha.isoformat()
        elif clave == 'sexo':
            if valor not in ('M', 'F'):
                raise ValidationError("El sexo debe ser M o F.", campo=campo)
            limpio[clave] = valor
        elif clave == 'nacionalidad':
            if valor not in ('V', 'E'):
                raise ValidationError("La nacionalidad debe ser V o E.", campo=campo)
            limpio[clave] = valor
        elif clave == 'estado_civil':
            limpio[clave] = _texto(valor, "El estado civil", campo, 30)
        elif clave == 'telefono_alterno':
            limpio[clave] = _telefono(valor, "El teléfono alterno", campo)
        elif clave == 'academico':
            limpio[clave] = _academico(valor, campo, hoy)
        elif clave == 'experiencia':
            limpio[clave] = _experiencia(valor, campo, hoy)
        elif clave == 'cv':
            limpio[clave] = _cv(valor, campo)
        elif clave == 'disponibilidad':
            limpio[clave] = _disponibilidad(valor, campo, hoy)
        elif clave == 'idiomas':
            limpio[clave] = _idiomas(valor, campo)
        elif clave == 'certificaciones':
            limpio[clave] = _certificaciones(valor, campo)
        elif clave == 'referencias':
            limpio[clave] = _referencias(valor, campo)
    return limpio


def _objeto(valor, permitidas: frozenset, nombre: str, campo: str) -> dict:
    if not isinstance(valor, dict):
        raise ValidationError(f"{nombre} debe ser un objeto.", campo=campo)
    desconocidas = sorted(set(valor) - permitidas)
    if desconocidas:
        raise ValidationError(f"Datos no admitidos en {nombre}: {', '.join(desconocidas)}.", campo=campo)
    return valor


def _fecha_opcional(valor, etiqueta: str, campo: str, hoy: date) -> str:
    try:
        fecha = date.fromisoformat(str(valor))
    except ValueError as e:
        raise ValidationError(f"{etiqueta} debe tener el formato AAAA-MM-DD.", campo=campo) from e
    if fecha > hoy:
        raise ValidationError(f"{etiqueta} no puede ser futura.", campo=campo)
    return fecha.isoformat()


def _lista(valor, nombre: str, campo: str, maximo: int) -> list:
    if not isinstance(valor, list):
        raise ValidationError(f"{nombre} debe ser una lista.", campo=campo)
    if len(valor) > maximo:
        raise ValidationError(f"{nombre} admite como máximo {maximo} elementos.", campo=campo)
    return valor


def _anio(valor, campo: str) -> str:
    texto = _texto(valor, "El año", campo, 4)
    if texto and (not texto.isdigit() or not (1900 <= int(texto) <= 2100)):
        raise ValidationError("El año debe ser un número entre 1900 y 2100.", campo=campo)
    return texto


def _academico(valor, campo: str, hoy: date) -> dict:
    v = _objeto(valor, _CLAVES_ACADEMICO, "los datos académicos", campo)
    return {
        clave: (
            _anio(v[clave], f'{campo}.{clave}') if clave == 'anio'
            else _texto(v[clave], f"El campo {clave}", f'{campo}.{clave}', 200)
        )
        for clave in _CLAVES_ACADEMICO if v.get(clave)
    }


def _experiencia(valor, campo: str, hoy: date) -> dict:
    v = _objeto(valor, _CLAVES_EXPERIENCIA, "la experiencia", campo)
    salida: dict = {}
    for clave in _CLAVES_EXPERIENCIA:
        if not v.get(clave):
            continue
        if clave in ('desde', 'hasta'):
            salida[clave] = _fecha_opcional(v[clave], f"La fecha «{clave}»", f'{campo}.{clave}', hoy)
        else:
            salida[clave] = _texto(v[clave], f"El campo {clave}", f'{campo}.{clave}', 500)
    if salida.get('desde') and salida.get('hasta') and salida['hasta'] < salida['desde']:
        raise ValidationError("La fecha de fin no puede ser anterior a la de inicio.", campo=f'{campo}.hasta')
    return salida


def _cv(valor, campo: str) -> dict:
    v = _objeto(valor, _CLAVES_CV, "el CV", campo)
    return {'url': _texto(v['url'], "El enlace del CV", f'{campo}.url', 500)} if v.get('url') else {}


def _disponibilidad(valor, campo: str, hoy: date) -> dict:
    v = _objeto(valor, _CLAVES_DISPONIBILIDAD, "la disponibilidad", campo)
    salida: dict = {}
    if v.get('fecha'):
        try:
            salida['fecha'] = date.fromisoformat(str(v['fecha'])).isoformat()
        except ValueError as e:
            raise ValidationError("La fecha de disponibilidad debe tener el formato AAAA-MM-DD.", campo=f'{campo}.fecha') from e
    for clave in ('modalidad', 'movilidad'):
        if v.get(clave):
            salida[clave] = _texto(v[clave], f"El campo {clave}", f'{campo}.{clave}', 200)
    return salida


def _idiomas(valor, campo: str) -> list:
    lista = _lista(valor, "Los idiomas", campo, 10)
    salida = []
    for i, item in enumerate(lista):
        base = f'{campo}.{i}'
        v = _objeto(item, _CLAVES_IDIOMA, f"el idioma {i + 1}", base)
        nivel = str(v.get('nivel') or '').upper()
        if nivel and nivel not in _NIVELES_IDIOMA:
            raise ValidationError(f"El nivel debe ser {', '.join(_NIVELES_IDIOMA)}.", campo=f'{base}.nivel')
        salida.append({
            'idioma': _texto(v.get('idioma'), "El idioma", f'{base}.idioma', 60),
            **({'nivel': nivel} if nivel else {}),
        })
    return salida


def _certificaciones(valor, campo: str) -> list:
    lista = _lista(valor, "Las certificaciones", campo, 20)
    salida = []
    for i, item in enumerate(lista):
        base = f'{campo}.{i}'
        v = _objeto(item, _CLAVES_CERTIFICACION, f"la certificación {i + 1}", base)
        salida.append({
            'nombre': _texto(v.get('nombre'), "El nombre", f'{base}.nombre', 200),
            **({'institucion': _texto(v['institucion'], "La institución", f'{base}.institucion', 200)} if v.get('institucion') else {}),
            **({'anio': _anio(v['anio'], f'{base}.anio')} if v.get('anio') else {}),
        })
    return salida


def _referencias(valor, campo: str) -> list:
    lista = _lista(valor, "Las referencias", campo, 5)
    salida = []
    for i, item in enumerate(lista):
        base = f'{campo}.{i}'
        v = _objeto(item, _CLAVES_REFERENCIA, f"la referencia {i + 1}", base)
        salida.append({
            'nombre': _texto(v.get('nombre'), "El nombre", f'{base}.nombre', 150),
            **({'relacion': _texto(v['relacion'], "La relación", f'{base}.relacion', 80)} if v.get('relacion') else {}),
            **({'telefono': _telefono(v['telefono'], "El teléfono", f'{base}.telefono')} if v.get('telefono') else {}),
        })
    return salida


def faltantes_bloques(datos: dict | None, bloques: dict | None) -> list[str]:
    """Bloques OBLIGATORIOS que aún no tienen el mínimo requerido."""
    datos = datos or {}
    faltan: list[str] = []
    for bloque, estado in (bloques or {}).items():
        if estado != 'OBLIGATORIO':
            continue
        valor = datos.get(bloque)
        if not valor:
            faltan.append(bloque)
            continue
        if bloque == 'academico' and not (valor.get('nivel') or valor.get('titulo')):
            faltan.append(bloque)
        elif bloque == 'experiencia' and not (valor.get('empresa') and valor.get('cargo')):
            faltan.append(bloque)
        elif bloque == 'cv' and not valor.get('url'):
            faltan.append(bloque)
        elif bloque == 'disponibilidad' and not (valor.get('fecha') or valor.get('modalidad')):
            faltan.append(bloque)
        elif bloque in ('idiomas', 'certificaciones', 'referencias') and not valor:
            faltan.append(bloque)
    return faltan


def campos_obligatorios_faltantes(datos: dict | None) -> list[str]:
    """Claves de `CAMPOS_OBLIGATORIOS_ENVIO` que aún no están en el borrador."""
    datos = datos or {}
    return [c for c in CAMPOS_OBLIGATORIOS_ENVIO if not datos.get(c)]

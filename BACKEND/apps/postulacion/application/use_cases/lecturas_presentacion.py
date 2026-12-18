"""Lecturas de apoyo para presentar el ingreso de personal (sin Django ni ORM).

Reciben los puertos (`CatalogoPropuesta`, `PuestosVacantes`, `BuscadorEmpleados`) y devuelven datos ya resueltos para
que la capa de presentación solo serialice. Aquí viven las lecturas que antes estaban mezcladas en `_comun.py`.
"""
from __future__ import annotations

from collections.abc import Sequence

from apps.postulacion.domain.entities.bandeja import PropuestaCatalogo
from apps.postulacion.domain.entities.expediente import ExpedientePostulacion
from apps.postulacion.domain.entities.periodo import PuestoConvocado
from apps.postulacion.domain.entities.postulante import Postulante
from apps.postulacion.domain.entities.vacantes import PuestoVacante
from apps.postulacion.domain.ports.repos import BuscadorEmpleados, CatalogoPropuesta, PuestosVacantes


def propuesta_catalogo_de_expediente(exp: ExpedientePostulacion) -> PropuestaCatalogo:
    """Ids de la propuesta del expediente en la forma que consumen los catálogos."""
    return PropuestaCatalogo(
        cargo_propuesto_id=exp.cargo_propuesto_id,
        cargo_especifico_propuesto_id=exp.cargo_especifico_propuesto_id,
        tipo_nomina_propuesto_id=exp.tipo_nomina_propuesto_id,
        dependencia_id=exp.dependencia_id,
        direccion_general_id=exp.direccion_general_id,
        direccion_linea_id=exp.direccion_linea_id,
        coordinacion_id=exp.coordinacion_id,
    )


def nombres_de_propuesta_expediente(
    exp: ExpedientePostulacion, catalogo: CatalogoPropuesta,
) -> dict[str, str]:
    """Nombres de catálogo de la propuesta del expediente (cargo, oficina, específico, nómina)."""
    return catalogo.nombres_de_propuesta(propuesta_catalogo_de_expediente(exp))


def nombres_de_puestos_convocados(
    puestos: Sequence[PuestoConvocado], catalogo: CatalogoPropuesta,
) -> dict[str, dict[str, str]]:
    """Nombres de catálogo de todos los puestos de un período en lote (una consulta por catálogo)."""
    if not puestos:
        return {}
    propuestas = [
        PropuestaCatalogo(
            cargo_propuesto_id=p.cargo_id,
            cargo_especifico_propuesto_id=p.cargo_especifico_id,
            tipo_nomina_propuesto_id=p.tipo_nomina_id,
            dependencia_id=p.dependencia_id,
            direccion_general_id=p.direccion_general_id,
            direccion_linea_id=p.direccion_linea_id,
            coordinacion_id=p.coordinacion_id,
        )
        for p in puestos
    ]
    resultados = catalogo.nombres_de_propuestas(propuestas)
    return {p.id: resultado for p, resultado in zip(puestos, resultados)}


def resolver_nombres_historial(
    transiciones,
    postulante: Postulante | None = None,
    buscador: BuscadorEmpleados | None = None,
) -> dict[str, str]:
    """Resuelve el nombre del actor para cada transición del historial.

    Usa `registrado_por` del asiento, el nombre del postulante o, si se inyecta `buscador`, el empleado por cédula.
    Sin `buscador` solo resuelve los nombres que ya vienen en los datos (útil para tests/serialización pura).
    """
    nombres: dict[str, str] = {}
    cedulas_pendientes: set[str] = set()
    for t in transiciones:
        cedula = (t.actor_cedula or '').strip()
        if not cedula:
            continue
        extra = t.datos_extra or {}
        if extra.get('registrado_por'):
            nombres[cedula] = str(extra['registrado_por'])
        elif postulante and cedula == postulante.cedula:
            nombres[cedula] = f'{postulante.nombres} {postulante.apellidos}'.strip()
        else:
            cedulas_pendientes.add(cedula)
    if cedulas_pendientes and buscador is not None:
        if hasattr(buscador, 'nombres_por_cedulas'):
            resueltos = buscador.nombres_por_cedulas(sorted(cedulas_pendientes))
        else:  # compatibilidad con dobles antiguos de prueba
            resueltos = {}
            for cedula in cedulas_pendientes:
                emp = buscador.por_cedula(cedula)
                if emp is not None:
                    resueltos[cedula] = f'{emp.nombres} {emp.apellidos}'.strip()
        # El nombre explícito del asiento (`registrado_por`) o del postulante no se sobrescribe con el empleado.
        for cedula, nombre in resueltos.items():
            if nombre and cedula not in nombres:
                nombres[cedula] = nombre
    return nombres


def resolver_nombre_usuario(user, buscador: BuscadorEmpleados) -> str:
    """Nombre de quien actúa: nombres del trabajador de la cuenta o respaldo del empleado por cédula."""
    empleado = getattr(user, 'cedula', None)
    nombre = ' '.join(
        str(getattr(empleado, campo, '') or '').strip() for campo in ('nombres', 'apellidos')
    ).strip() if empleado is not None and not isinstance(empleado, (str, int)) else ''
    nombre = nombre or str(getattr(user, 'nombre_completo', '') or '').strip()
    if not nombre:
        cedula = str(getattr(user, 'cedula_id', '') or '').strip()
        previo = buscador.por_cedula(cedula) if cedula else None
        if previo is not None:
            nombre = f'{previo.nombres} {previo.apellidos}'.strip()
    return nombre


def resolver_etiquetas_cargo_oficina(
    solicitudes: Sequence[tuple[ExpedientePostulacion, int | None]],
    catalogo: CatalogoPropuesta,
    puestos: PuestosVacantes,
) -> list[tuple[str, str]]:
    """Resuelve `(cargo, oficina)` legibles de varias filas en lote (catálogo y luego plaza reservada como respaldo)."""
    resultado: list[list[str]] = []
    propuestas_pendientes: dict[int, PropuestaCatalogo] = {}
    for idx, (exp, _puesto_id) in enumerate(solicitudes):
        cargo = (exp.cargo_propuesto_texto or '').strip()
        oficina = (exp.oficina_propuesta_texto or '').strip()
        if cargo == 'Cargo sin texto':
            cargo = ''
        resultado.append([cargo, oficina])
        if not cargo or not oficina:
            propuesta = propuesta_catalogo_de_expediente(exp)
            if propuesta.con_valores():
                propuestas_pendientes[idx] = propuesta

    if propuestas_pendientes:
        indices = list(propuestas_pendientes)
        listas = catalogo.nombres_de_propuestas([propuestas_pendientes[i] for i in indices])
        for idx, nombres in zip(indices, listas):
            if not resultado[idx][0]:
                resultado[idx][0] = nombres.get('cargo_especifico') or nombres.get('cargo') or ''
            if not resultado[idx][1]:
                partes = [nombres.get(k, '') for k in ('direccion_general', 'direccion_linea', 'coordinacion')]
                resultado[idx][1] = ' › '.join(p for p in partes if p) or nombres.get('dependencia', '')

    ids_puesto = {
        puesto_id
        for idx, (_exp, puesto_id) in enumerate(solicitudes)
        if puesto_id and (not resultado[idx][0] or not resultado[idx][1])
    }
    if ids_puesto:
        por_id = puestos.obtener_puestos(sorted(ids_puesto))
        for idx, (_exp, puesto_id) in enumerate(solicitudes):
            if not puesto_id or (resultado[idx][0] and resultado[idx][1]):
                continue
            puesto: PuestoVacante | None = por_id.get(puesto_id)
            if puesto is None:
                continue
            if not resultado[idx][0]:
                resultado[idx][0] = puesto.cargo_especifico_nombre or puesto.cargo_nombre or ''
            if not resultado[idx][1]:
                partes = [
                    puesto.direccion_general_nombre,
                    puesto.direccion_linea_nombre,
                    puesto.coordinacion_nombre,
                ]
                resultado[idx][1] = ' › '.join(p for p in partes if p) or puesto.dependencia_nombre or ''
    return [(cargo, oficina) for cargo, oficina in resultado]

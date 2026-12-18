"""Pruebas unitarias de las lecturas de presentación: resolución en lote (sin N+1) y precedencia de nombres."""
from types import SimpleNamespace

from apps.postulacion.application.use_cases.lecturas_presentacion import (
    nombres_de_propuesta_expediente,
    nombres_de_puestos_convocados,
    propuesta_catalogo_de_expediente,
    resolver_etiquetas_cargo_oficina,
    resolver_nombres_historial,
    resolver_nombre_usuario,
)


class BuscadorFalso:
    def __init__(self):
        self.llamadas_lote = 0
        self.llamadas_individuales = 0

    def por_cedula(self, cedula):
        self.llamadas_individuales += 1
        return SimpleNamespace(nombres='Ana', apellidos='Pérez')

    def nombres_por_cedulas(self, cedulas):
        self.llamadas_lote += 1
        assert cedulas == sorted(set(cedulas))
        return {c: f'Empleado {c}' for c in cedulas if c != '999'}


class CatalogoFalso:
    def __init__(self):
        self.llamadas_propuesta = 0
        self.llamadas_lote = 0

    def nombres_de_propuesta(self, propuesta):
        self.llamadas_propuesta += 1
        return {'cargo': 'ANALISTA', 'direccion_general': 'GESTION HUMANA'}

    def nombres_de_propuestas(self, propuestas):
        self.llamadas_lote += 1
        return [
            {'cargo': f'CARGO {i}', 'cargo_especifico': f'ESP {i}', 'direccion_general': f'DG {i}'}
            for i, _ in enumerate(propuestas)
        ]


class PuestosFalso:
    def __init__(self):
        self.llamadas_lote = 0
        self.ids_solicitados = None

    def obtener_puestos(self, ids):
        self.llamadas_lote += 1
        self.ids_solicitados = ids
        return {
            7: SimpleNamespace(
                cargo_nombre='CHOFER', cargo_especifico_nombre='CHOFER II',
                direccion_general_nombre='LEGAL', direccion_linea_nombre='', coordinacion_nombre='',
                dependencia_nombre='NIVEL CENTRAL',
            )
        }


def transicion(cedula, **extra):
    return SimpleNamespace(actor_cedula=cedula, datos_extra=extra)


def test_nombres_historial_resuelve_en_lote_y_no_sobrescribe_registrado_por():
    buscador = BuscadorFalso()
    transiciones = [
        transicion(' 123 ', registrado_por='Nombre Manual'),
        transicion('456'),
        transicion('456'),
        transicion('789'),
        transicion('999'),
        transicion(''),
    ]
    nombres = resolver_nombres_historial(transiciones, None, buscador)
    assert buscador.llamadas_lote == 1
    assert buscador.llamadas_individuales == 0
    assert nombres == {
        '123': 'Nombre Manual',
        '456': 'Empleado 456',
        '789': 'Empleado 789',
    }


def test_nombres_historial_sin_buscador_no_consulta_y_usa_postulante():
    postulante = SimpleNamespace(cedula='123', nombres='Ana', apellidos='Pérez')
    nombres = resolver_nombres_historial([transicion('123'), transicion('456')], postulante, None)
    assert nombres == {'123': 'Ana Pérez'}


def test_nombre_usuario_prioriza_datos_de_cuenta_y_luego_buscador():
    buscador = BuscadorFalso()
    con_empleado = SimpleNamespace(
        cedula=SimpleNamespace(nombres='Luis', apellidos='Gómez'),
        nombre_completo='Otro Nombre', cedula_id='123',
    )
    assert resolver_nombre_usuario(con_empleado, buscador) == 'Luis Gómez'
    assert buscador.llamadas_individuales == 0
    solo_cuenta = SimpleNamespace(cedula=None, nombre_completo='María López', cedula_id='123')
    assert resolver_nombre_usuario(solo_cuenta, buscador) == 'María López'
    sin_nombre = SimpleNamespace(cedula=None, nombre_completo='', cedula_id='123')
    assert resolver_nombre_usuario(sin_nombre, buscador) == 'Ana Pérez'
    assert buscador.llamadas_individuales == 1


def test_nombres_de_puestos_y_propuesta_en_lote():
    catalogo = CatalogoFalso()
    puestos = [
        SimpleNamespace(id='p1', cargo_id=1, cargo_especifico_id=None, tipo_nomina_id=None, dependencia_id=None,
                        direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None),
        SimpleNamespace(id='p2', cargo_id=2, cargo_especifico_id=None, tipo_nomina_id=None, dependencia_id=None,
                        direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None),
    ]
    resultado = nombres_de_puestos_convocados(puestos, catalogo)
    assert catalogo.llamadas_lote == 1
    assert resultado['p1']['cargo'] == 'CARGO 0' and resultado['p2']['cargo'] == 'CARGO 1'
    assert nombres_de_puestos_convocados([], catalogo) == {}
    assert catalogo.llamadas_lote == 1

    exp = SimpleNamespace(
        id='e1', cargo_propuesto_id=10, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=20, direccion_linea_id=None, coordinacion_id=None,
    )
    assert propuesta_catalogo_de_expediente(exp).con_valores() == {
        'cargo_propuesto_id': 10, 'direccion_general_id': 20,
    }
    assert nombres_de_propuesta_expediente(exp, catalogo)['cargo'] == 'ANALISTA'
    assert catalogo.llamadas_propuesta == 1


def test_etiquetas_cargo_oficina_resuelve_lote_y_respeta_orden_y_textos():
    catalogo = CatalogoFalso()
    puestos = PuestosFalso()
    exp_texto = SimpleNamespace(
        cargo_propuesto_texto='Analista legado', oficina_propuesta_texto='Oficina legada',
        cargo_propuesto_id=None, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None,
    )
    exp_ids = SimpleNamespace(
        cargo_propuesto_texto='', oficina_propuesta_texto='',
        cargo_propuesto_id=1, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=2, direccion_linea_id=None, coordinacion_id=None,
    )
    exp_puesto = SimpleNamespace(
        cargo_propuesto_texto='Cargo sin texto', oficina_propuesta_texto='',
        cargo_propuesto_id=None, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None,
    )
    exp_vacio = SimpleNamespace(
        cargo_propuesto_texto='', oficina_propuesta_texto='',
        cargo_propuesto_id=None, cargo_especifico_propuesto_id=None, tipo_nomina_propuesto_id=None,
        dependencia_id=None, direccion_general_id=None, direccion_linea_id=None, coordinacion_id=None,
    )
    solicitudes = [(exp_texto, None), (exp_ids, None), (exp_puesto, 7), (exp_vacio, None)]
    assert resolver_etiquetas_cargo_oficina([], catalogo, puestos) == []
    resultado = resolver_etiquetas_cargo_oficina(solicitudes, catalogo, puestos)
    assert catalogo.llamadas_lote == 1
    assert puestos.llamadas_lote == 1 and puestos.ids_solicitados == [7]
    assert resultado == [
        ('Analista legado', 'Oficina legada'),
        ('ESP 0', 'DG 0'),
        ('CHOFER II', 'LEGAL'),
        ('', ''),
    ]

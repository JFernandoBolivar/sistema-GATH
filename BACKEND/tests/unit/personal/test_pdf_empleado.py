"""
Tests del generador de PDF del expediente de empleado. No usan BD: construyen
el `EmpleadoDTO` a mano, con y sin secciones opcionales, y mockean
`construir_config_pdf()` para no depender de SeaweedFS.
"""
from unittest.mock import patch

from apps.personal.application.dtos.personal_dtos import EmpleadoDTO
from apps.personal.infrastructure.pdf_empleado import construir_pdf_expediente_empleado


def _dto_base(**overrides) -> EmpleadoDTO:
    base = dict(
        id=1,
        cedula="12345678",
        nombres="Juan",
        apellidos="Pérez",
        nombre_completo="Juan Pérez",
        sexo_id=1,
        sexo_nombre="MASCULINO",
        correo="juan@example.com",
        total_anos_apn=5.5,
        datos_vivienda={"estado_nombre": "Miranda", "direccion_exacta": "Calle Falsa 123"},
        perfil_salud={"grupo_sanguineo_nombre": "O+", "alergias_nombres": [], "patologias_cronicas_nombres": [], "discapacidades_nombres": []},
        perfil_fisico={"talla_camisa_nombre": "M"},
        formacion_academica=[
            {"nivel_academico_nombre": "Universitario", "carrera_nombre": "Ingeniería", "mencion_nombre": None, "institucion_nombre": "UCV"},
        ],
        contratos=[{"fecha_ingreso": "2015-03-01", "n_contrato": "C-1"}],
        contrato_actual={"n_contrato": "C-1", "fecha_culminacion": None, "politica_nombre": "Regular", "es_fijo": True},
        antecedentes=[{"fecha_ingreso": "2010-01-01", "fecha_egreso": "2014-01-01", "organismo_nombre": "Ministerio X"}],
        asignaciones=[
            {"codigo": "C-01", "denominacion_cargo_especifico": "Analista", "grado": "III",
             "tipo_nomina": "EMPLEADO", "coordinacion": None, "direccion_linea": None, "direccion_general": "Dirección General X"},
        ],
        encargadurias=[
            {"cargo_encargado": "Jefe de División", "titular_nombre": "Ana Gómez", "titular_cedula": "87654321",
             "fecha_inicio": "2023-01-01", "fecha_fin": None, "estatus_nombre": "ACTIVO"},
        ],
    )
    base.update(overrides)
    return EmpleadoDTO(**base)


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_contrato_actual_no_muestra_etiqueta_legacy_suplente_contratado(_mock_config):
    from reportlab.platypus import Paragraph
    textos = []
    orig_init = Paragraph.__init__

    def init(self, text, *a, **kw):
        textos.append(text)
        orig_init(self, text, *a, **kw)

    dto = _dto_base(
        contrato_actual={
            "n_contrato": "A-30799436-01",
            "fecha_culminacion": None,
            "politica_nombre": "CONTRATO  DE TIEMPO INDETERMINADO",
            "es_fijo": False,
        }
    )
    with patch.object(Paragraph, "__init__", init):
        pdf = construir_pdf_expediente_empleado(dto)
    assert pdf.startswith(b"%PDF")
    texto = " ".join(textos)
    assert "Suplente/Contratado" not in texto
    assert "CONTRATO  DE TIEMPO INDETERMINADO" in texto
    assert "Indefinido" in texto


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_genera_pdf_valido_con_todas_las_secciones_pobladas(_mock_config):
    pdf = construir_pdf_expediente_empleado(_dto_base(), usuario_nombre="Admin Prueba")
    assert pdf.startswith(b"%PDF")


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_genera_pdf_valido_con_secciones_opcionales_vacias(_mock_config):
    dto = _dto_base(
        datos_vivienda=None,
        perfil_salud=None,
        perfil_fisico=None,
        contrato_actual=None,
        contratos=[],
        antecedentes=[],
        asignaciones=[],
        encargadurias=[],
        formacion_academica=[],
    )
    pdf = construir_pdf_expediente_empleado(dto)
    assert pdf.startswith(b"%PDF")


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value={"tipo_cintillo": "GENERICO"})
def test_respeta_cintillo_generico(_mock_config):
    pdf = construir_pdf_expediente_empleado(_dto_base())
    assert pdf.startswith(b"%PDF")


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_quien_genero_va_en_el_pie_y_no_arriba(_mock_config):
    from reportlab.pdfgen.canvas import Canvas
    dibujadas = []
    orig = Canvas.drawCentredString

    def captura(self, x, y, text, *a, **kw):
        dibujadas.append(text)
        return orig(self, x, y, text, *a, **kw)

    with patch.object(Canvas, "drawCentredString", captura):
        pdf = construir_pdf_expediente_empleado(_dto_base(), usuario_nombre="Admin Prueba (3333333)")
    assert pdf.startswith(b"%PDF")
    assert any(t.startswith("Generado el ") and "por Admin Prueba (3333333)" in t and "Página 1 de " in t for t in dibujadas)
    assert not any(t.startswith("Usuario:") for t in dibujadas)


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_contactos_de_emergencia_limita_a_tres_con_nota(_mock_config):
    from reportlab.pdfgen.canvas import Canvas

    contactos = [
        {"id": i, "nombres": f"Nom{i}", "apellidos": "Ape", "telefono": "04141234567", "relacion_nombre": "HERMANO"}
        for i in (5, 1, 4, 2, 3)
    ]
    from reportlab.platypus import Paragraph
    textos = []
    orig_init = Paragraph.__init__

    def init(self, text, *a, **kw):
        textos.append(text)
        orig_init(self, text, *a, **kw)

    with patch.object(Paragraph, "__init__", init):
        pdf = construir_pdf_expediente_empleado(_dto_base(contacto_emergencia=contactos))
    assert pdf.startswith(b"%PDF")
    assert "Se muestran 3 de 5 contactos registrados." in textos
    nombres = [t for t in textos if t.startswith("Nom") and t.endswith(" Ape")]
    assert list(dict.fromkeys(nombres)) == ["Nom1 Ape", "Nom2 Ape", "Nom3 Ape"]


def test_total_apn_texto_muestra_anos_meses_y_dias():
    from apps.personal.infrastructure.pdf_empleado import _total_apn_texto
    dto = _dto_base(antecedentes=[
        {"fecha_ingreso": "2010-04-11", "fecha_egreso": "2013-11-14", "organismo_nombre": "X"},
        {"fecha_ingreso": "2020-01-01", "fecha_egreso": None, "organismo_nombre": "Abierto"},
    ])
    # Fecha de corte fija (O8: el periodo en curso suma hasta hoy).
    from datetime import date as _date
    corte = _date(2021, 1, 1)

    class _FechaFija(_date):
        @classmethod
        def today(cls):
            return corte

    with patch("apps.personal.infrastructure.pdf_empleado.date", _FechaFija):
        # Cerrado: 3*360 + 7*30 + 3 + 1 = 1294; en curso 2020-01-01..2021-01-01 = 360.
        assert _total_apn_texto(dto) == "4 años, 7 meses, 4 días"
        assert _total_apn_texto(_dto_base(antecedentes=[])) == "0 años, 0 meses, 0 días"


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_historial_de_cargos_y_oficina_gerencia(_mock_config):
    from reportlab.platypus import Paragraph
    textos = []
    orig_init = Paragraph.__init__

    def init(self, text, *a, **kw):
        textos.append(text)
        orig_init(self, text, *a, **kw)

    historial = [
        {"desde": "2024-03-01", "hasta": None, "es_egreso": False, "movimiento": "Traslado",
         "codigo": "C-02", "cargo": "Coordinador", "oficina": "Coordinación Y"},
        {"desde": "2015-03-01", "hasta": "2024-03-01", "es_egreso": False, "movimiento": "Ingreso",
         "codigo": "C-01", "cargo": "Analista", "oficina": "Dirección X"},
    ]
    with patch.object(Paragraph, "__init__", init):
        pdf = construir_pdf_expediente_empleado(_dto_base(), usuario_nombre="Admin", historial_cargos=historial)
    assert pdf.startswith(b"%PDF")
    texto = " ".join(textos)
    assert "HISTORIAL DE CARGOS" in texto.upper()
    assert "01/03/2015" in texto and "Presente" in texto
    assert "Oficina/Gerencia: Dirección General X" in texto
    assert "Dependencia:" not in texto


def test_reducir_imagen_para_pdf_achica_imagenes_grandes():
    from io import BytesIO
    from PIL import Image as PILImage
    from core.infrastructure.pdf.pdf_components import reducir_imagen_para_pdf
    buf = BytesIO()
    PILImage.effect_noise((3000, 2000), 80).convert("RGB").save(buf, "PNG")
    original = buf.getvalue()
    reducida = reducir_imagen_para_pdf(original, 600)
    assert len(reducida) < len(original)
    with PILImage.open(BytesIO(reducida)) as img:
        assert max(img.size) <= 600


@patch("apps.personal.infrastructure.pdf_empleado.construir_config_pdf", return_value=None)
def test_tabla_partida_lleva_titulo_de_continuacion(_mock_config):
    from reportlab.platypus import Paragraph
    textos = []
    orig_init = Paragraph.__init__

    def init(self, text, *a, **kw):
        textos.append(text)
        orig_init(self, text, *a, **kw)

    antecedentes = [
        {"fecha_ingreso": f"{1980 + i}-01-01", "fecha_egreso": f"{1980 + i}-06-30", "organismo_nombre": f"Organismo {i}"}
        for i in range(40)
    ]
    with patch.object(Paragraph, "__init__", init):
        pdf = construir_pdf_expediente_empleado(_dto_base(antecedentes=antecedentes))
    assert pdf.startswith(b"%PDF")
    assert "ANTECEDENTES LABORALES (CONTINUACIÓN)" in textos


def _asig(**sobre):
    base = {"denominacion_cargo_especifico": "Analista", "dependencia": "NIVEL DE APOYO",
            "direccion_general": "OFICINA DE SISTEMAS Y TECNOLOGIA DE LA INFORMACION",
            "direccion_linea": "N/A", "coordinacion": "N/A"}
    base.update(sobre)
    return base


def test_tarjeta_muestra_direccion_general_y_no_la_dependencia_nivel():
    from apps.personal.infrastructure.pdf_empleado import _lineas_tarjeta
    lineas = _lineas_tarjeta(_dto_base(asignaciones=[_asig()]), "V-1")
    assert "Oficina/Gerencia: OFICINA DE SISTEMAS Y TECNOLOGIA DE LA INFORMACION" in lineas
    assert not any("NIVEL DE APOYO" in linea for linea in lineas)


def test_tarjeta_omite_oficina_si_la_direccion_general_es_sin_dato():
    from apps.personal.infrastructure.pdf_empleado import _lineas_tarjeta
    lineas = _lineas_tarjeta(_dto_base(asignaciones=[_asig(direccion_general="N/A")]), "V-1")
    assert not any(linea.startswith("Oficina/Gerencia") for linea in lineas)
    assert not any("NIVEL DE APOYO" in linea for linea in lineas)


def test_direccion_resumida_ignora_n_a_de_coordinacion_y_linea():
    from apps.personal.infrastructure.pdf_empleado import _direccion_resumida
    assert _direccion_resumida(_asig()) == "OFICINA DE SISTEMAS Y TECNOLOGIA DE LA INFORMACION"
    assert _direccion_resumida(_asig(coordinacion="COORD X")) == "COORD X"
    assert _direccion_resumida(_asig(direccion_general="N/A")) == "No especificado"

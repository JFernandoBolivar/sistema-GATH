"""Serializers de entrada y de documentación de la API de postulación (D-4)."""
from rest_framework import serializers

from core.presentation.validadores_personas import validar_cedula, validar_drf, validar_nombre, validar_telefono


class AccesoSerializer(serializers.Serializer):
    cedula = serializers.CharField(max_length=15)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class ActivarEnlaceSerializer(serializers.Serializer):
    """`POST activar/`: el token del enlace, la cédula (segundo factor) y la contraseña que elige el postulante."""

    token = serializers.CharField(max_length=200, trim_whitespace=True)
    cedula = serializers.CharField(max_length=15)
    clave_nueva = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class EnlaceValidoSerializer(serializers.Serializer):
    valido = serializers.BooleanField()
    numero = serializers.CharField(help_text="Número del expediente (EXP-AAAA-NNNNN).")
    vence_el = serializers.DateTimeField()


class EnlaceEnviadoSerializer(serializers.Serializer):
    enviado_a = serializers.CharField(help_text="Correo enmascarado, p. ej. ju***@gmail.com.")
    vence_el = serializers.DateTimeField()


class CambiarClaveSerializer(serializers.Serializer):
    clave_actual = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)
    clave_nueva = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class BorradorSerializer(serializers.Serializer):
    nombres = serializers.CharField(max_length=150)
    apellidos = serializers.CharField(max_length=150)
    correo = serializers.EmailField(max_length=254, required=False, allow_blank=True)
    telefono_movil = serializers.CharField(max_length=30, required=False, allow_blank=True)
    datos_ventana1 = serializers.DictField(
        required=False,
        help_text=(
            "Esquema (todas las claves opcionales): fecha_nacimiento (AAAA-MM-DD), sexo (M|F), nacionalidad (V|E), "
            "estado_civil, telefono_alterno. La dirección estructurada y el contacto de emergencia se capturan en la "
            "Ventana 2. "
            "Omitido = sin cambios; presente = reemplaza. Para enviar la Ventana 1 se exigen fecha_nacimiento y sexo."
        ),
    )


class DocumentoCamposSerializer(serializers.Serializer):
    """Solo documentación: los valores se validan contra los campos propios de la plantilla (tipo y obligatoriedad)."""

    valores = serializers.DictField(help_text='{clave del campo propio: valor}. Los vacíos se aceptan mientras se llena.')


class FirmarDocumentoSerializer(serializers.Serializer):
    acepto = serializers.BooleanField(help_text='Casilla de conformidad: «Acepto y declaro». Sin ella no se firma.')


class Ventana2Serializer(serializers.Serializer):
    """
    Solo documentación: el cuerpo del borrador de la Ventana 2 se valida en el dominio (rechaza claves desconocidas). Cada
    sección enviada REEMPLAZA a la anterior; las omitidas no cambian. Esquema completo en `services/datos_ventana2.py`.
    """

    familiares = serializers.ListField(child=serializers.DictField(), required=False, max_length=20)
    sin_familiares = serializers.BooleanField(required=False)
    vivienda = serializers.DictField(required=False)
    salud = serializers.DictField(required=False)
    tallas = serializers.DictField(required=False)


class FotoCarnetSerializer(serializers.Serializer):
    """Multipart: `foto` (JPEG o PNG, firma real, <= 5 MB, mínimo 300 x 300 px). Una por expediente: reemplaza la anterior."""

    foto = serializers.FileField(allow_empty_file=False)


class ContactadoSerializer(serializers.Serializer):
    nota = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class AltaPostulanteSerializer(serializers.Serializer):
    cedula = serializers.CharField(max_length=15)
    nombres = serializers.CharField(max_length=150)
    apellidos = serializers.CharField(max_length=150)
    nacionalidad = serializers.ChoiceField(
        choices=[('V', 'Venezolana'), ('E', 'Extranjera')], required=False, default='V',
    )
    correo = serializers.EmailField(max_length=254, required=False, allow_blank=True, default='')
    telefono_movil = serializers.CharField(max_length=30, required=False, allow_blank=True, default='')
    periodo_id = serializers.UUIDField(required=False, allow_null=True)
    entrega = serializers.ChoiceField(
        choices=['persona', 'correo'], required=False, default='persona',
        help_text="`persona` (contraseña temporal mostrada una vez) o `correo` (enlace de activación; requiere correo).",
    )

    def validate_cedula(self, value):
        return validar_drf(validar_cedula, value) or ''

    def validate_nombres(self, value):
        return validar_drf(validar_nombre, value, edicion=True, etiqueta="Los nombres")

    def validate_apellidos(self, value):
        return validar_drf(validar_nombre, value, edicion=True, etiqueta="Los apellidos")

    def validate_telefono_movil(self, value):
        return validar_drf(validar_telefono, value, tipo='movil') or ''


# --- Solo documentación de las respuestas (el sobre C-1 envuelve `data`) ---
class ExpedienteResumenSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    numero = serializers.CharField()
    estado = serializers.CharField()
    ventana = serializers.IntegerField(allow_null=True)
    vence_el = serializers.DateTimeField(allow_null=True)


class SesionInvitadoSerializer(serializers.Serializer):
    token = serializers.CharField(help_text="JWT de invitado: enviar como `Authorization: Bearer <token>`.")
    tipo = serializers.CharField()
    scope = serializers.CharField(help_text="`expediente:<id>`")
    expira_el = serializers.DateTimeField()
    expira_en_segundos = serializers.IntegerField()
    debe_cambiar_clave = serializers.BooleanField()
    expediente = ExpedienteResumenSerializer()


class MiExpedienteSerializer(serializers.Serializer):
    expediente = serializers.JSONField()
    postulante = serializers.JSONField()
    datos_ventana1 = serializers.JSONField()
    bloques_ventana1 = serializers.JSONField()
    ventana_actual = serializers.IntegerField(allow_null=True, help_text="1 o 2: la ventana en que está el expediente.")
    formulario = serializers.CharField(allow_null=True, help_text="`ventana1` o `ventana2`: qué formulario mostrar.")
    datos_ventana2 = serializers.JSONField()
    tiene_foto = serializers.BooleanField()
    faltantes_ventana2 = serializers.ListField(child=serializers.JSONField())
    campos_pendientes = serializers.ListField(child=serializers.CharField())


class Ventana2RespuestaSerializer(serializers.Serializer):
    expediente = serializers.JSONField()
    datos_ventana2 = serializers.JSONField()
    faltantes = serializers.ListField(child=serializers.JSONField(), help_text="`[{seccion, campo, mensaje}]`; vacío = lista para enviar.")
    completa = serializers.BooleanField()
    foto = serializers.JSONField()


class EnvioSerializer(serializers.Serializer):
    sesion_cerrada = serializers.BooleanField()
    expediente = serializers.JSONField()


class CredencialEmitidaSerializer(serializers.Serializer):
    usuario = serializers.CharField(help_text="La cédula del postulante.")
    clave_temporal = serializers.CharField(
        required=False, help_text="Se muestra UNA sola vez; no se puede volver a consultar. Ausente con `entrega=correo`.",
    )
    enlace = EnlaceEnviadoSerializer(required=False, help_text="Solo con `entrega=correo`.")
    ventana = serializers.IntegerField()
    vence_el = serializers.DateTimeField()
    debe_cambiar_clave = serializers.BooleanField()


class AltaPostulanteRespuestaSerializer(serializers.Serializer):
    postulante = serializers.JSONField()
    expediente = ExpedienteResumenSerializer()
    es_reingreso = serializers.BooleanField()
    credencial = CredencialEmitidaSerializer()


# --- Bandeja y flujo de Captación (D-7, D-8) ---
class FiltrosBandejaSerializer(serializers.Serializer):
    """Query: `estado` repetible o separado por comas, `q`, `desde`, `hasta` (fecha del último cambio) y `por_contactar`."""

    por_contactar = serializers.BooleanField(required=False, default=False)
    estado = serializers.ListField(child=serializers.CharField(max_length=30), required=False)
    q = serializers.CharField(max_length=100, required=False, allow_blank=True)
    desde = serializers.DateField(required=False)
    hasta = serializers.DateField(required=False)


class TransicionSerializer(serializers.Serializer):
    destino = serializers.CharField(max_length=30)
    entrega = serializers.ChoiceField(
        choices=['persona', 'correo'], required=False, default='persona',
        help_text="Solo al reabrir la Ventana 2 (CONSOLIDANDO): cómo se entrega el acceso. Ver `POST postulantes/`.",
    )
    motivo = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')
    datos = serializers.DictField(
        required=False, default=dict,
        help_text=(
            "Solo al abrir hacia Presupuesto: cargo_id, cargo_especifico_id, tipo_nomina_id, direccion_general_id, "
            "direccion_linea_id, coordinacion_id, dependencia_id (ids de catálogo, la oficina es la jerarquía "
            "organizativa), cargo_texto, oficina_texto, observaciones. Se exige un cargo y una oficina (id o texto)."
        ),
    )


class PsicofisicoSerializer(serializers.Serializer):
    """Multipart: `resultado` (APTO|NO_APTO), `fecha_aplicacion` (AAAA-MM-DD), `observaciones?`, `informe?` (PDF ≤ 10 MB)."""

    resultado = serializers.ChoiceField(choices=['APTO', 'NO_APTO'])
    fecha_aplicacion = serializers.DateField()
    observaciones = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')
    informe = serializers.FileField(required=False, allow_empty_file=False)


class ExpedienteDetalleSerializer(serializers.Serializer):
    expediente = serializers.JSONField()
    flujo = serializers.JSONField(required=False)
    postulante = serializers.JSONField()
    datos_ventana1 = serializers.JSONField()
    datos_ventana2 = serializers.JSONField()
    datos_ventana2_legible = serializers.JSONField(allow_null=True)
    enlace_activacion = serializers.JSONField(allow_null=True, required=False)
    ventana2_faltantes = serializers.JSONField(allow_null=True)
    foto = serializers.JSONField()
    reserva = serializers.JSONField(allow_null=True, required=False)
    puesto = serializers.JSONField(allow_null=True, required=False)
    punto_cuenta = serializers.JSONField(allow_null=True, required=False)
    documentos = serializers.JSONField(required=False)
    historial = serializers.ListField(child=serializers.JSONField())
    psicofisico = serializers.JSONField(allow_null=True)
    acciones = serializers.ListField(child=serializers.JSONField())


class AprobacionCaptacionSerializer(serializers.Serializer):
    """Multipart o JSON: fecha de la firma en papel (no futura) y PDF firmado escaneado opcional."""

    fecha_firma = serializers.DateField()
    pdf_firmado = serializers.FileField(required=False, allow_empty_file=False)


class AdjuntarPuntoCuentaFirmadoSerializer(serializers.Serializer):
    """Multipart: PDF firmado escaneado (≤ 10 MB, PDF)."""

    pdf_firmado = serializers.FileField(allow_empty_file=False)


class BandejaRespuestaSerializer(serializers.Serializer):
    resultados = serializers.ListField(child=serializers.JSONField())
    total = serializers.IntegerField()
    pagina = serializers.IntegerField()
    tamano = serializers.IntegerField()
    total_paginas = serializers.IntegerField()


class PsicofisicoRespuestaSerializer(serializers.Serializer):
    resultado = serializers.CharField()
    fecha_aplicacion = serializers.DateField()
    observaciones = serializers.CharField(allow_blank=True)
    tiene_informe = serializers.BooleanField()
    informe_tamano = serializers.IntegerField()
    registrado_por = serializers.CharField(allow_blank=True)
    registrado_el = serializers.DateTimeField()
    sugiere_rechazo = serializers.BooleanField()


# --- Presupuesto y Dirección General (E-1 a E-6) ---
class FiltrosSolicitudesSerializer(serializers.Serializer):
    """Query: `vista`, `estado` repetible o separado por comas, `q`, `desde`, `hasta` (fecha del último cambio)."""

    vista = serializers.CharField(max_length=12, required=False, allow_blank=True)
    estado = serializers.ListField(child=serializers.CharField(max_length=30), required=False)
    q = serializers.CharField(max_length=100, required=False, allow_blank=True)
    desde = serializers.DateField(required=False)
    hasta = serializers.DateField(required=False)


class FiltrosVacantesSerializer(serializers.Serializer):
    """Query: `cargo`, `cargo_especifico`, `tipo_nomina`, `oficina` (dirección general), `dependencia`,
    `direccion_linea`, `coordinacion`, `q` y `todas` (ignorar la propuesta en los grupos sin filtro)."""

    cargo = serializers.IntegerField(min_value=1, required=False)
    cargo_especifico = serializers.IntegerField(min_value=1, required=False)
    tipo_nomina = serializers.IntegerField(min_value=1, required=False)
    oficina = serializers.IntegerField(min_value=1, required=False)
    dependencia = serializers.IntegerField(min_value=1, required=False)
    direccion_linea = serializers.IntegerField(min_value=1, required=False)
    coordinacion = serializers.IntegerField(min_value=1, required=False)
    q = serializers.CharField(max_length=100, required=False, allow_blank=True)
    todas = serializers.BooleanField(required=False, default=False)


class TransicionAreaSerializer(serializers.Serializer):
    destino = serializers.CharField(max_length=30)
    motivo = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')


class ReservaSerializer(serializers.Serializer):
    puesto_id = serializers.IntegerField(min_value=1)
    # Obligatorio (mín. 3 caracteres) cuando la plaza difiere de la propuesta de Captación; se registra en auditoría.
    motivo = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class LiberarReservaSerializer(serializers.Serializer):
    motivo = serializers.CharField(max_length=200, required=False, allow_blank=True, default='')


class ConstanciaSerializer(serializers.Serializer):
    """Multipart: `referencia` (partida u oficio), `observaciones?`, `adjunto?` (PDF ≤ 10 MB)."""

    referencia = serializers.CharField(max_length=100)
    observaciones = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')
    adjunto = serializers.FileField(required=False, allow_empty_file=False)


class DetalleAreaSerializer(serializers.Serializer):
    expediente = serializers.JSONField()
    postulante = serializers.JSONField()
    reserva = serializers.JSONField(allow_null=True)
    puesto = serializers.JSONField(allow_null=True)
    coincide_propuesta = serializers.BooleanField()
    constancia = serializers.JSONField(allow_null=True)
    punto_cuenta = serializers.JSONField(allow_null=True)
    documentos = serializers.JSONField()
    historial = serializers.ListField(child=serializers.JSONField())
    acciones = serializers.ListField(child=serializers.JSONField())
    capacidades = serializers.JSONField()


class VacantesRespuestaSerializer(serializers.Serializer):
    resultados = serializers.ListField(child=serializers.JSONField())
    total = serializers.IntegerField()
    pagina = serializers.IntegerField()
    tamano = serializers.IntegerField()
    total_paginas = serializers.IntegerField()
    filtros = serializers.JSONField()
    reserva = serializers.JSONField(allow_null=True)

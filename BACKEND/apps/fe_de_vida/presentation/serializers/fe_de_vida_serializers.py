"""
Serializers de la fe de vida: toda entrada (cuerpo y parámetros de consulta) se valida aquí y la salida
se arma con las funciones `a_dict_*` (enums a texto, sin rutas de archivos) para fijar el contrato OpenAPI.
"""
from core.domain.limites_texto import MOTIVO_MIN, MOTIVO_MAX, mensajes_texto
from core.presentation.valores_propuestos import con_cedula_generada
from rest_framework import serializers

from apps.fe_de_vida.application.dtos.fe_de_vida_dtos import (
    DetalleRevision,
    DetalleSolicitud,
    ItemPasivoPresencial,
    ProcesoVigente,
    VerificacionConstancia,
)
from apps.fe_de_vida.domain.entities.cambio_acta import CambioActa
from apps.fe_de_vida.domain.entities.estadisticas import EstadisticasFeDeVida, PasivoEstadistica
from apps.fe_de_vida.domain.entities.pasivo import PasivoCobertura
from apps.fe_de_vida.domain.entities.proceso import ProcesoFeDeVida, ProrrogaProceso, ResumenProrrogas
from apps.fe_de_vida.domain.entities.solicitud import SolicitudFeDeVida
from apps.fe_de_vida.domain.constantes import MAX_JUSTIFICACION_SIN_CORREO
from apps.fe_de_vida.domain.value_objects.estados import (
    CANALES_SOLICITUD,
    EstadoProceso,
    EstadoSolicitud,
    OrigenEvidencia,
)

ACCIONES_CAMBIO = ('MODIFICAR', 'CREAR')
MAX_CAMBIOS_BORRADOR = 60
MAX_LONGITUD_MOTIVO = MOTIVO_MAX
MAX_TIPOS = 50
MAX_RECORDATORIOS = 10


# ── Entrada: parámetros de consulta ──
class PaginaSerializer(serializers.Serializer):
    limit = serializers.IntegerField(required=False, min_value=1, help_text='Por defecto 10, máximo 50.')
    offset = serializers.IntegerField(required=False, min_value=0)


class FiltroBandejaSerializer(PaginaSerializer):
    texto = serializers.CharField(required=False, max_length=80, help_text='Cédula o nombre del pasivo.')
    estado = serializers.ChoiceField(required=False, choices=[e.value for e in EstadoSolicitud])
    proceso_id = serializers.UUIDField(required=False)
    desde = serializers.DateField(required=False, help_text='Fecha de envío desde (inclusive).')
    hasta = serializers.DateField(required=False, help_text='Fecha de envío hasta (inclusive).')
    historico = serializers.BooleanField(required=False, default=False, help_text='true: lista solicitudes de procesos cerrados.')

    def validate(self, datos):
        if datos.get('desde') and datos.get('hasta') and datos['desde'] > datos['hasta']:
            raise serializers.ValidationError('El rango de fechas es inválido: "desde" es posterior a "hasta".')
        return datos


class FiltroHistorialSerializer(PaginaSerializer):
    estado = serializers.ChoiceField(required=False, choices=[e.value for e in EstadoSolicitud])


class ExportarBandejaSerializer(FiltroBandejaSerializer):
    formato = serializers.ChoiceField(choices=['pdf', 'excel'], required=False, default='excel')


class FiltroParticipantesProrrogaSerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=160)
    limit = serializers.IntegerField(required=False, min_value=1, max_value=200)


class ProrrogarLoteSerializer(serializers.Serializer):
    cedulas = serializers.ListField(
        child=serializers.CharField(max_length=15), allow_empty=False, max_length=200,
        error_messages={'max_length': 'Se pueden prorrogar hasta 200 pasivos a la vez.'},
        help_text='Cédulas de pasivos del alcance.',
    )
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=5, max_length=500)


class ParticipanteProrrogaSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombres = serializers.CharField()
    apellidos = serializers.CharField()


class FiltroProcesosSerializer(PaginaSerializer):
    estado = serializers.ChoiceField(required=False, choices=[e.value for e in EstadoProceso])


class FiltroCoberturaSerializer(PaginaSerializer):
    texto = serializers.CharField(required=False, max_length=80, help_text='Cédula o nombre.')
    tipo_nomina_id = serializers.IntegerField(required=False, min_value=1, help_text='Tipo de pensión (TipoNomina).')
    sin_correo = serializers.BooleanField(required=False, default=False)
    sin_cuenta = serializers.BooleanField(required=False, default=False)


class FiltroEstadisticasSerializer(PaginaSerializer):
    """Filtros de la pantalla y de las exportaciones (proceso, tipo, estado, canal y fechas)."""

    proceso_id = serializers.UUIDField(required=False, help_text='Por defecto, el proceso ABIERTO más reciente.')
    tipo_nomina_id = serializers.IntegerField(required=False, min_value=1, help_text='Tipo de pasivo (TipoNomina).')
    estado = serializers.ChoiceField(required=False, choices=[e.value for e in EstadoSolicitud])
    canal = serializers.ChoiceField(required=False, choices=list(CANALES_SOLICITUD))
    desde = serializers.DateField(required=False, help_text='Fecha de envío desde (inclusive).')
    hasta = serializers.DateField(required=False, help_text='Fecha de envío hasta (inclusive).')

    def validate(self, datos):
        if datos.get('desde') and datos.get('hasta') and datos['desde'] > datos['hasta']:
            raise serializers.ValidationError('El rango de fechas es inválido: "desde" es posterior a "hasta".')
        return datos


class ExportarEstadisticasSerializer(FiltroEstadisticasSerializer):
    """Parámetros de la exportación configurada de estadísticas de fe de vida (O25)."""

    formato = serializers.ChoiceField(choices=['pdf', 'excel'], required=False, default='excel')
    incluir_resumen = serializers.BooleanField(required=False, default=True)
    incluir_graficos = serializers.BooleanField(required=False, default=True)
    incluir_listado = serializers.BooleanField(required=False, default=True)
    alcance_listado = serializers.ChoiceField(
        choices=['faltan', 'respondieron', 'ambos'],
        required=False,
        default='faltan',
        help_text='Qué pasivos incluir en el listado: faltan, respondieron o ambos.',
    )
    listado = serializers.ChoiceField(choices=['faltantes', 'celda'], required=False)

    def validate(self, datos):
        datos = super().validate(datos)
        if datos.get('listado') == 'celda' and not datos.get('estado'):
            raise serializers.ValidationError('Para exportar una casilla debe indicar el estado.')
        resumen = datos.get('incluir_resumen', True)
        graficos = datos.get('incluir_graficos', True)
        listado = datos.get('incluir_listado', True)
        if not (resumen or graficos or listado):
            raise serializers.ValidationError('Debe seleccionar al menos una sección para el reporte.')
        return datos


class BuscarPasivoPresencialSerializer(PaginaSerializer):
    texto = serializers.CharField(required=True, min_length=1, max_length=80, help_text='Cédula o nombre del pasivo.')


class IniciarSolicitudPresencialSerializer(serializers.Serializer):
    cedula = serializers.CharField(required=True, max_length=15)


class EnviarPresencialSerializer(serializers.Serializer):
    declaracion_presencial = serializers.BooleanField(
        required=True,
        help_text='true: El funcionario certifica que el pasivo compareció y declaró presencialmente.',
    )


# ── Entrada: cuerpos ──
class CambioActaEntradaSerializer(serializers.Serializer):
    seccion = serializers.CharField(max_length=30)
    entidad = serializers.CharField(max_length=40)
    accion = serializers.ChoiceField(choices=ACCIONES_CAMBIO)
    campo = serializers.CharField(max_length=60, help_text="Campo a modificar; '*' al CREAR un registro.")
    valor = serializers.JSONField(allow_null=True)
    entidad_id = serializers.CharField(max_length=32, required=False, allow_null=True, allow_blank=True)


class GuardarBorradorSerializer(serializers.Serializer):
    cambios = CambioActaEntradaSerializer(many=True, max_length=MAX_CAMBIOS_BORRADOR, allow_empty=True)
    # O39: excepción presencial «No tiene correo» (solo aplica al canal presencial).
    sin_correo_alternativo = serializers.BooleanField(required=False, default=False)
    justificacion_sin_correo = serializers.CharField(
        required=False, allow_blank=True, default='', max_length=MAX_JUSTIFICACION_SIN_CORREO,
    )


class SubirEvidenciaSerializer(serializers.Serializer):
    file = serializers.FileField()
    origen = serializers.ChoiceField(choices=[o.value for o in OrigenEvidencia], help_text='CAMARA o ARCHIVO.')
    metadatos = serializers.JSONField(required=False, help_text='Datos de captura (p. ej. dispositivo, resolución).')

    def validate_metadatos(self, valor):
        if not isinstance(valor, dict) or len(str(valor)) > 2000:
            raise serializers.ValidationError('Los metadatos deben ser un objeto pequeño.')
        return valor


class MotivoSerializer(serializers.Serializer):
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX, error_messages=mensajes_texto('El motivo', MOTIVO_MIN, MOTIVO_MAX))


class JustificacionSerializer(serializers.Serializer):
    justificacion = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX, error_messages=mensajes_texto('La justificación', MOTIVO_MIN, MOTIVO_MAX))


class DevolverSerializer(MotivoSerializer):
    requiere_nueva_foto = serializers.BooleanField(
        required=False, default=False, help_text='true: el pasivo debe tomar o subir una foto nueva.',
    )


class _ConfiguracionProcesoMixin(serializers.Serializer):
    tipos_nomina = serializers.ListField(
        child=serializers.IntegerField(min_value=1), required=False, max_length=MAX_TIPOS,
        help_text='Ids de TipoNomina (ver procesos/tipos-pension/). Vacía u omitida = todos los pasivos.',
    )
    dias_recordatorio = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=365), required=False, max_length=MAX_RECORDATORIOS,
        help_text='Días antes del cierre en que se avisa (p. ej. [7, 3, 1]). Vacía u omitida = sin recordatorios.',
    )


class CrearProcesoSerializer(_ConfiguracionProcesoMixin):
    nombre = serializers.CharField(min_length=3, max_length=160)
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()


class EditarProcesoSerializer(_ConfiguracionProcesoMixin):
    """PATCH: solo los campos enviados. En BORRADOR admite todo; ABIERTO, solo `dias_recordatorio`."""

    nombre = serializers.CharField(min_length=3, max_length=160, required=False)
    fecha_apertura = serializers.DateTimeField(required=False)
    fecha_cierre = serializers.DateTimeField(required=False)


class ProrrogarSerializer(serializers.Serializer):
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX, error_messages=mensajes_texto('El motivo', MOTIVO_MIN, MOTIVO_MAX))
    cedula = serializers.CharField(
        required=False, allow_blank=True, max_length=15,
        help_text='Con cédula: prórroga individual. Vacía u omitida: prórroga general (todos los pasivos).',
    )


class ExtenderProrrogaSerializer(serializers.Serializer):
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField(min_length=MOTIVO_MIN, max_length=MOTIVO_MAX, error_messages=mensajes_texto('El motivo', MOTIVO_MIN, MOTIVO_MAX))


# ── Salida ──
class DecisionSerializer(serializers.Serializer):
    tipo = serializers.CharField()
    rol = serializers.CharField()
    actor_cedula = serializers.CharField()
    envio = serializers.IntegerField()
    motivo = serializers.CharField(allow_blank=True)
    fecha = serializers.DateTimeField()
    actor_nombre = serializers.CharField(
        required=False, help_text='Solo en el detalle de revisión: nombre de quien decidió (cédula si no se halla).',
    )


class SolicitudSerializer(serializers.Serializer):
    id = serializers.CharField()
    proceso_id = serializers.CharField()
    cedula = serializers.CharField()
    nombre = serializers.CharField(required=False)
    estado = serializers.CharField()
    canal = serializers.CharField(required=False, default='EN_LINEA')
    registrada_por = serializers.CharField(required=False, allow_blank=True, default='')
    registrada_por_cedula = serializers.CharField(required=False, allow_blank=True, default='')
    version = serializers.IntegerField()
    envios = serializers.IntegerField()
    origen_evidencia = serializers.CharField(allow_null=True)
    tiene_evidencia = serializers.BooleanField()
    via_aprobacion = serializers.CharField(allow_null=True)
    fecha_envio = serializers.DateTimeField(allow_null=True)
    fecha_validacion = serializers.DateTimeField(allow_null=True)
    requiere_nueva_foto = serializers.BooleanField()
    decisiones = DecisionSerializer(many=True)


class CambioSerializer(serializers.Serializer):
    id = serializers.CharField()
    seccion = serializers.CharField()
    accion = serializers.CharField()
    entidad = serializers.CharField()
    entidad_id = serializers.CharField(allow_null=True)
    campo = serializers.CharField()
    valor_anterior = serializers.JSONField(allow_null=True)
    valor_propuesto = serializers.JSONField(allow_null=True)


class CambioComparadoSerializer(CambioSerializer):
    valor_actual = serializers.JSONField(allow_null=True)
    conflicto = serializers.BooleanField(help_text='La ficha cambió desde que el pasivo propuso el valor.')


class DetalleSolicitudSerializer(serializers.Serializer):
    solicitud = SolicitudSerializer()
    cambios = CambioSerializer(many=True)


class DetalleRevisionSerializer(serializers.Serializer):
    solicitud = SolicitudSerializer()
    cambios = CambioComparadoSerializer(many=True)
    proceso_nombre = serializers.CharField(allow_blank=True)
    ficha = serializers.JSONField(
        allow_null=True,
        help_text='Datos actuales del pasivo, solo lectura: {empleado, familiares, datos_complementarios} con el contrato '
                  'de `autogestion/mi-expediente`. Nulo sin el permiso `fe_de_vida.revisar`.',
    )
    acciones_disponibles = serializers.ListField(
        child=serializers.ChoiceField(choices=[
            'dar_check', 'aprobar_directo', 'devolver', 'rechazar', 'retirar_check',
            'reenviar_constancia', 'regenerar_constancia',
        ]),
        help_text='Acciones que el usuario actual puede ejecutar hoy; las decide el dominio.',
    )
    proceso_cerrado = serializers.BooleanField(
        help_text='El proceso está cerrado y ninguna prórroga vigente alcanza a esta cédula: no hay decisiones.',
    )


class ReenvioConstanciaRespuestaSerializer(serializers.Serializer):
    numero = serializers.CharField()
    destinatario = serializers.CharField()
    destinatario_enmascarado = serializers.CharField()
    copia = serializers.CharField(allow_null=True, required=False)
    copia_enmascarada = serializers.CharField(allow_null=True, required=False)
    reenvios_hoy = serializers.IntegerField()
    limite_diario = serializers.IntegerField()


class RegenerarConstanciaEntradaSerializer(serializers.Serializer):
    reenviar = serializers.BooleanField(default=False, required=False)


class RegenerarConstanciaRespuestaSerializer(serializers.Serializer):
    numero = serializers.CharField()
    plantilla_version = serializers.IntegerField()
    reenviado = serializers.BooleanField()
    destinatario_enmascarado = serializers.CharField(allow_null=True, required=False)
    copia_enmascarada = serializers.CharField(allow_null=True, required=False)
    reenvios_hoy = serializers.IntegerField(allow_null=True, required=False)



class TipoPensionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField()


class ResumenProrrogasSerializer(serializers.Serializer):
    total = serializers.IntegerField(help_text='Prórrogas concedidas en el proceso (histórico completo).')
    vigentes = serializers.IntegerField(help_text='Prórrogas aún en plazo; > 0 = la ventana sigue abierta.')
    general_vigente = serializers.BooleanField(help_text='Hay una prórroga general vigente (alcanza a todos).')
    individuales_vigentes = serializers.IntegerField(help_text='Prórrogas individuales vigentes.')
    hasta = serializers.DateTimeField(allow_null=True, help_text='Fecha límite más lejana entre las vigentes.')


class ProcesoSerializer(serializers.Serializer):
    id = serializers.CharField()
    nombre = serializers.CharField()
    estado = serializers.CharField()
    fecha_apertura = serializers.DateTimeField()
    fecha_cierre = serializers.DateTimeField()
    fecha_cierre_real = serializers.DateTimeField(allow_null=True)
    tipos_nomina = TipoPensionSerializer(many=True, help_text='Alcance; lista vacía = todos los pasivos.')
    dias_recordatorio = serializers.ListField(child=serializers.IntegerField())
    prorrogas = ResumenProrrogasSerializer(
        required=False,
        help_text='Resumen de prórrogas. `vigentes > 0` = el proceso sigue admitiendo respuestas y revisiones '
                  'aunque esté cerrado.',
    )


class ProcesoVigenteSerializer(serializers.Serializer):
    proceso = ProcesoSerializer()
    solicitud = SolicitudSerializer(allow_null=True)
    puede_enviar = serializers.BooleanField()
    guia_vista = serializers.BooleanField(default=False)


class MarcarGuiaVistaSerializer(serializers.Serializer):
    proceso_id = serializers.UUIDField(help_text='ID del proceso de fe de vida cuya guía fue vista.')


class ProrrogaSerializer(serializers.Serializer):
    id = serializers.CharField()
    proceso_id = serializers.CharField()
    cedula = serializers.CharField(allow_blank=True)
    general = serializers.BooleanField()
    nueva_fecha_limite = serializers.DateTimeField()
    motivo = serializers.CharField()
    concedida_por = serializers.CharField()
    estado = serializers.CharField(help_text='VIGENTE, REEMPLAZADA o VENCIDA.')
    reemplazada_por = serializers.CharField(allow_null=True)
    reemplazada_en = serializers.DateTimeField(allow_null=True)


class ProcesoResumenSerializer(serializers.Serializer):
    id = serializers.CharField()
    nombre = serializers.CharField()
    estado = serializers.CharField()
    apertura = serializers.DateTimeField(allow_null=True)
    cierre = serializers.DateTimeField(allow_null=True)
    prorrogas = ResumenProrrogasSerializer(
        required=False,
        help_text='Solo en el proceso elegido: si `vigentes > 0`, la ventana sigue abierta aunque esté cerrado.',
    )


class KpisEstadisticasSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    respondieron = serializers.IntegerField()
    faltan = serializers.IntegerField()
    validadas = serializers.IntegerField()
    porcentaje_respondieron = serializers.FloatField()
    porcentaje_faltan = serializers.FloatField()
    porcentaje_validadas = serializers.FloatField()


class FilaTipoSerializer(serializers.Serializer):
    tipo_nomina_id = serializers.IntegerField(allow_null=True)
    tipo_nomina = serializers.CharField()
    total = serializers.IntegerField()
    respondieron = serializers.IntegerField()
    faltan = serializers.IntegerField()
    validadas = serializers.IntegerField()


class FilaEstadoSerializer(serializers.Serializer):
    estado = serializers.CharField()
    total = serializers.IntegerField()


class FilaCanalSerializer(serializers.Serializer):
    canal = serializers.CharField(allow_blank=True)
    total = serializers.IntegerField()


class FilaMatrizSerializer(serializers.Serializer):
    tipo_nomina_id = serializers.IntegerField(allow_null=True)
    tipo_nomina = serializers.CharField()
    estado = serializers.CharField()
    total = serializers.IntegerField()


class FiltrosAplicadosSerializer(serializers.Serializer):
    proceso_id = serializers.CharField(allow_null=True)
    tipo_nomina_id = serializers.IntegerField(allow_null=True)
    estado = serializers.CharField(allow_null=True)
    canal = serializers.CharField(allow_null=True)
    desde = serializers.DateField(allow_null=True)
    hasta = serializers.DateField(allow_null=True)


class EstadisticasSerializer(serializers.Serializer):
    proceso = ProcesoResumenSerializer(allow_null=True)
    procesos = ProcesoResumenSerializer(many=True)
    tipos = TipoPensionSerializer(many=True)
    kpis = KpisEstadisticasSerializer()
    por_tipo = FilaTipoSerializer(many=True)
    por_estado = FilaEstadoSerializer(many=True)
    por_canal = FilaCanalSerializer(many=True)
    matriz = FilaMatrizSerializer(many=True)
    filtros = FiltrosAplicadosSerializer()


class PasivoEstadisticaSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombre_completo = serializers.CharField()
    tipo_nomina = serializers.CharField(allow_blank=True)
    correo = serializers.CharField(allow_blank=True)
    telefono = serializers.CharField(allow_blank=True)
    estado = serializers.CharField(allow_blank=True)
    canal = serializers.CharField(allow_blank=True)
    fecha_envio = serializers.DateTimeField(allow_null=True)


class PasivoCoberturaSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombre_completo = serializers.CharField()
    tipo_nomina = serializers.CharField()
    correo = serializers.CharField(allow_blank=True)
    correo_alternativo = serializers.CharField(required=False, allow_blank=True, default='')
    alternativo_validado = serializers.BooleanField(required=False, default=False)
    sin_correo = serializers.BooleanField()
    tiene_cuenta = serializers.BooleanField()
    canal = serializers.CharField(required=False, allow_blank=True, default='')


class PasivoPresencialSerializer(serializers.Serializer):
    cedula = serializers.CharField()
    nombre_completo = serializers.CharField()
    tipo_nomina = serializers.CharField()
    correo = serializers.CharField(allow_blank=True)
    tiene_cuenta = serializers.BooleanField()
    proceso_vigente = serializers.DictField(allow_null=True)
    solicitud = SolicitudSerializer(allow_null=True)
    constancia_numero = serializers.CharField(allow_null=True, required=False)
    puede_iniciar = serializers.BooleanField()
    puede_continuar = serializers.BooleanField()
    puede_imprimir = serializers.BooleanField()


class CertificanteSerializer(serializers.Serializer):
    nombre = serializers.CharField()
    cedula = serializers.CharField()
    rol = serializers.CharField()


class ConstanciaVerificadaSerializer(serializers.Serializer):
    """Verificación interna: datos completos, certificantes y enlace a la solicitud."""

    numero = serializers.CharField()
    emitida_en = serializers.DateTimeField(allow_null=True)
    proceso_nombre = serializers.CharField()
    nombre_completo = serializers.CharField()
    cedula = serializers.CharField(help_text='Cédula completa.')
    estado = serializers.CharField(help_text='Estado de la solicitud.')
    solicitud_id = serializers.UUIDField()
    certificada_por = CertificanteSerializer(many=True)


class ConstanciaPublicaSerializer(serializers.Serializer):
    """Verificación pública: sin certificantes, cédula completa, ids internos ni foto."""

    numero = serializers.CharField()
    emitida_en = serializers.DateTimeField(allow_null=True)
    proceso_nombre = serializers.CharField()
    nombre_completo = serializers.CharField()
    cedula_enmascarada = serializers.CharField(help_text='Dígitos centrales ocultos, p. ej. 10****23.')
    estado = serializers.ChoiceField(choices=['VALIDA'])


def a_cambio_acta(d: dict) -> CambioActa:
    return CambioActa(
        seccion=d['seccion'], accion=d['accion'], entidad_destino=d['entidad'], campo=d['campo'],
        valor_propuesto=d['valor'], entidad_id=d.get('entidad_id') or None,
    )


def pagina(total: int, limite: int, desplazamiento: int, resultados: list) -> dict:
    return {'count': total, 'limit': limite, 'offset': desplazamiento, 'results': resultados}


def a_dict_solicitud(s: SolicitudFeDeVida, nombre: str | None = None, nombres_actores: dict | None = None) -> dict:
    datos = {
        'id': s.id, 'proceso_id': s.proceso_id, 'cedula': s.cedula, 'estado': s.estado.value, 'version': s.version,
        'canal': getattr(s, 'canal', 'EN_LINEA') or 'EN_LINEA',
        'registrada_por': getattr(s, 'registrada_por', '') or '',
        'registrada_por_cedula': getattr(s, 'registrada_por_cedula', '') or '',
        'envios': s.envios, 'origen_evidencia': s.origen_evidencia.value if s.origen_evidencia else None,
        'tiene_evidencia': bool(s.evidencia_clave), 'via_aprobacion': s.via_aprobacion.value if s.via_aprobacion else None,
        'fecha_envio': s.fecha_envio, 'fecha_validacion': s.fecha_validacion,
        'requiere_nueva_foto': s.requiere_nueva_foto,
        'sin_correo_alternativo': s.sin_correo_alternativo,
        'justificacion_sin_correo': s.justificacion_sin_correo,
        'registrador_tambien_aprobo': s.registrador_tambien_aprobo,
        'decisiones': [
            {'tipo': d.tipo.value, 'rol': d.rol.value, 'actor_cedula': d.actor_cedula, 'envio': d.envio,
             'motivo': d.motivo, 'fecha': d.fecha,
             **({'actor_nombre': nombres_actores.get(d.actor_cedula, d.actor_cedula)} if nombres_actores is not None else {})}
            for d in s.decisiones
        ],
    }
    if nombre is not None:
        datos['nombre'] = nombre
    return datos


def a_dict_cambio(c: CambioActa, cedula_titular: str = '') -> dict:
    valor_propuesto = c.valor_propuesto
    if c.entidad_destino == 'familiar':
        # Un alta de hijo sin cédula muestra la que se generará al aprobar; el
        # helper solo actúa sobre dicts de registro nuevo sin cédula propia.
        valor_propuesto = con_cedula_generada(valor_propuesto, cedula_titular)
    return {
        'id': c.id, 'seccion': c.seccion, 'accion': c.accion, 'entidad': c.entidad_destino, 'entidad_id': c.entidad_id,
        'campo': c.campo, 'valor_anterior': c.valor_anterior, 'valor_propuesto': valor_propuesto,
    }


def a_dict_detalle(d: DetalleSolicitud) -> dict:
    return {
        'solicitud': a_dict_solicitud(d.solicitud),
        'cambios': [a_dict_cambio(c, d.solicitud.cedula) for c in d.cambios],
    }


def a_dict_revision(d: DetalleRevision) -> dict:
    return {
        'solicitud': a_dict_solicitud(d.solicitud, d.nombre_pasivo, d.nombres_actores),
        'cambios': [
            {**a_dict_cambio(c.cambio, d.solicitud.cedula), 'valor_actual': c.valor_actual, 'conflicto': c.conflicto}
            for c in d.cambios
        ],
        'proceso_nombre': d.proceso_nombre, 'ficha': d.ficha, 'acciones_disponibles': list(d.acciones),
        'proceso_cerrado': d.proceso_cerrado,
    }


def a_dict_resumen_prorrogas(r: ResumenProrrogas) -> dict:
    return {
        'total': r.total, 'vigentes': r.vigentes, 'general_vigente': r.general_vigente,
        'individuales_vigentes': r.individuales_vigentes, 'hasta': r.hasta,
    }


def a_dict_proceso(
    p: ProcesoFeDeVida, nombres_tipos: dict[int, str] | None = None, resumen_prorrogas: ResumenProrrogas | None = None,
) -> dict:
    """`nombres_tipos` (id -> nombre) los resuelve la vista por consulta; sin nombre se devuelve el id como texto."""
    nombres = nombres_tipos or {}
    datos = {
        'id': p.id, 'nombre': p.nombre, 'estado': p.estado.value, 'fecha_apertura': p.fecha_apertura,
        'fecha_cierre': p.fecha_cierre, 'fecha_cierre_real': p.fecha_cierre_real,
        'tipos_nomina': [{'id': t, 'nombre': nombres.get(t, str(t))} for t in p.tipos_nomina],
        'dias_recordatorio': list(p.dias_recordatorio),
    }
    if resumen_prorrogas is not None:
        datos['prorrogas'] = a_dict_resumen_prorrogas(resumen_prorrogas)
    return datos


def a_dict_vigente(v: ProcesoVigente, nombres_tipos: dict[int, str] | None = None) -> dict:
    return {
        'proceso': a_dict_proceso(v.proceso, nombres_tipos), 'solicitud': a_dict_solicitud(v.solicitud) if v.solicitud else None,
        'puede_enviar': v.puede_enviar,
        'guia_vista': getattr(v, 'guia_vista', False),
    }


def a_dict_prorroga(p: ProrrogaProceso, ahora) -> dict:
    return {
        'id': p.id, 'proceso_id': p.proceso_id, 'cedula': p.cedula, 'general': p.general,
        'nueva_fecha_limite': p.nueva_fecha_limite, 'motivo': p.motivo, 'concedida_por': p.concedida_por,
        'estado': p.estado(ahora), 'reemplazada_por': p.reemplazada_por, 'reemplazada_en': p.reemplazada_en,
    }


def a_dict_cobertura(p: PasivoCobertura) -> dict:
    return {
        'cedula': p.cedula, 'nombre_completo': p.nombre_completo, 'tipo_nomina': p.tipo_nomina, 'correo': p.correo,
        'correo_alternativo': getattr(p, 'correo_alternativo', '') or '',
        'alternativo_validado': bool(getattr(p, 'alternativo_validado', False)),
        'sin_correo': p.sin_correo, 'tiene_cuenta': p.tiene_cuenta,
        'canal': getattr(p, 'canal', '') or '',
    }


ESTADO_CONSTANCIA_VALIDA = 'VALIDA'


def a_dict_verificacion(v: VerificacionConstancia) -> dict:
    return {
        'numero': v.numero, 'emitida_en': v.emitida_en, 'proceso_nombre': v.proceso_nombre,
        'nombre_completo': v.nombre_completo, 'cedula': v.cedula, 'estado': v.estado, 'solicitud_id': v.solicitud_id,
        'certificada_por': [{'nombre': x.nombre, 'cedula': x.cedula, 'rol': x.rol} for x in v.certificada_por],
    }


def a_dict_verificacion_publica(v: VerificacionConstancia) -> dict:
    return {
        'numero': v.numero, 'emitida_en': v.emitida_en, 'proceso_nombre': v.proceso_nombre,
        'nombre_completo': v.nombre_completo, 'cedula_enmascarada': v.cedula, 'estado': ESTADO_CONSTANCIA_VALIDA,
    }


def a_dict_item_presencial(item: ItemPasivoPresencial) -> dict:
    vigente = item.proceso_vigente
    return {
        'cedula': item.cedula,
        'nombre_completo': item.nombre_completo,
        'tipo_nomina': item.tipo_nomina,
        'correo': item.correo,
        'tiene_cuenta': item.tiene_cuenta,
        'proceso_vigente': {
            'id': vigente.proceso.id,
            'nombre': vigente.proceso.nombre,
            'estado': vigente.proceso.estado.value,
            'puede_enviar': vigente.puede_enviar,
        } if vigente else None,
        'solicitud': a_dict_solicitud(item.solicitud, item.nombre_completo) if item.solicitud else None,
        'constancia_numero': item.constancia_numero,
        'puede_iniciar': item.puede_iniciar,
        'puede_continuar': item.puede_continuar,
        'puede_imprimir': item.puede_imprimir,
    }


def a_dict_estadisticas(e: EstadisticasFeDeVida) -> dict:
    conteos = e.conteos
    return {
        'proceso': {
            'id': e.proceso.id, 'nombre': e.proceso.nombre, 'estado': e.proceso.estado,
            'apertura': e.proceso.apertura, 'cierre': e.proceso.cierre,
            'prorrogas': a_dict_resumen_prorrogas(e.prorrogas),
        } if e.proceso else None,
        'procesos': [
            {'id': p.id, 'nombre': p.nombre, 'estado': p.estado, 'apertura': p.apertura, 'cierre': p.cierre}
            for p in e.procesos
        ],
        'tipos': [{'id': t.id, 'nombre': t.nombre} for t in e.tipos],
        'kpis': {
            'total': conteos.total, 'respondieron': conteos.respondieron, 'faltan': conteos.faltan,
            'validadas': conteos.validadas,
            'porcentaje_respondieron': e.porcentaje_respondieron,
            'porcentaje_faltan': e.porcentaje_faltan,
            'porcentaje_validadas': e.porcentaje_validadas,
        },
        'por_tipo': [
            {
                'tipo_nomina_id': f.tipo_nomina_id, 'tipo_nomina': f.tipo_nomina, 'total': f.total,
                'respondieron': f.respondieron, 'faltan': f.faltan, 'validadas': f.validadas,
            }
            for f in conteos.por_tipo
        ],
        'por_estado': [{'estado': f.estado, 'total': f.total} for f in conteos.por_estado],
        'por_canal': [{'canal': f.canal, 'total': f.total} for f in conteos.por_canal],
        'matriz': [
            {
                'tipo_nomina_id': f.tipo_nomina_id, 'tipo_nomina': f.tipo_nomina,
                'estado': f.estado, 'total': f.total,
            }
            for f in conteos.matriz
        ],
        'filtros': {
            'proceso_id': e.filtro.proceso_id, 'tipo_nomina_id': e.filtro.tipo_nomina_id,
            'estado': e.filtro.estado, 'canal': e.filtro.canal,
            'desde': e.filtro.desde, 'hasta': e.filtro.hasta,
        },
    }


def a_dict_pasivo_estadistica(p: PasivoEstadistica) -> dict:
    return {
        'cedula': p.cedula, 'nombre_completo': p.nombre_completo, 'tipo_nomina': p.tipo_nomina,
        'correo': p.correo, 'telefono': p.telefono, 'estado': p.estado, 'canal': p.canal,
        'fecha_envio': p.fecha_envio,
    }

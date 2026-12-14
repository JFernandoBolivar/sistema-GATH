"""
Claves y lectura tolerante de los parámetros del sistema (D9).

El kernel solo conoce el contrato y las claves: cada módulo pide el valor al
puerto `LectorConfiguracion` (`core.domain.ports`) y nunca lee
`django.conf.settings` para estos parámetros. Los valores por defecto viven en
`apps.configuracion.domain.parametros` y la implementación del puerto los usa
como respaldo cuando la fila todavía no existe. Puro: sin Django.
"""

CLAVE_NOTIFICAR_BIENESTAR_POR_CORREO = 'notificaciones.bienestar_por_correo'
CLAVE_NOTIFICAR_MOVIMIENTOS_POR_CORREO = 'notificaciones.movimientos_por_correo'
CLAVE_AVISAR_CUENTA_CREADA_POR_CORREO = 'notificaciones.correos_de_acceso'

CLAVE_PASSWORD_INICIAL_DIAS = 'plazos.password_inicial_dias'
CLAVE_AUTOGESTION_MAX_PRORROGAS = 'plazos.autogestion_max_prorrogas'
CLAVE_AUTOGESTION_AVISO_DIAS = 'plazos.autogestion_aviso_dias'
CLAVE_REGISTRO_BORRADOR_DIAS = 'plazos.registro_borrador_dias'

CLAVE_GENERAR_PUNTOS_CUENTA = 'puntocuenta.generar'

CLAVE_FE_DE_VIDA_RECORDATORIOS = 'fe_de_vida.dias_recordatorio'
CLAVE_FE_DE_VIDA_REGISTRADOR_PUEDE_CHECAR = 'fe_de_vida.registrador_puede_checar'
CLAVE_FE_DE_VIDA_ADMIN_REGISTRADORA_PUEDE_APROBAR = 'fe_de_vida.admin_registradora_puede_aprobar'
CLAVE_CARGA_MASIVA_APROBACION = 'carga_masiva.requiere_aprobacion'

# Jubilaciones (alertas de Bienestar Social para activos próximos a pasar a pasivo).
CLAVE_JUBILACION_ALERTAS_HABILITADAS = 'jubilaciones.alertas_habilitadas'
CLAVE_JUBILACION_EDAD_MUJER = 'jubilaciones.edad_mujer'
CLAVE_JUBILACION_EDAD_HOMBRE = 'jubilaciones.edad_hombre'
CLAVE_JUBILACION_ANIOS_SERVICIO_MUJER = 'jubilaciones.anios_servicio_mujer'
CLAVE_JUBILACION_ANIOS_SERVICIO_HOMBRE = 'jubilaciones.anios_servicio_hombre'
CLAVE_JUBILACION_MESES_AVISO = 'jubilaciones.meses_aviso'
CLAVE_JUBILACION_EXIGIR_COTIZACIONES = 'jubilaciones.exigir_cotizaciones'
CLAVE_JUBILACION_COTIZACIONES_MINIMAS = 'jubilaciones.cotizaciones_minimas'
CLAVE_JUBILACION_NOTIFICAR_CORREO = 'jubilaciones.notificar_correo'
CLAVE_JUBILACION_AVISAR_DATOS_INCOMPLETOS = 'jubilaciones.avisar_datos_incompletos'

# O12: solicitudes de actualización por condición del trabajador.
CLAVE_AUTOGESTION_ACTIVOS_HABILITADO = 'autogestion.activos_habilitado'
CLAVE_AUTOGESTION_ACTIVOS_SECCIONES = 'autogestion.activos_secciones'
CLAVE_AUTOGESTION_PASIVOS_HABILITADO = 'autogestion.pasivos_habilitado'
CLAVE_AUTOGESTION_PASIVOS_SECCIONES = 'autogestion.pasivos_secciones'

# O48: bloqueo por solicitud pendiente y espera tras aprobación.
CLAVE_AUTOGESTION_BLOQUEO_PENDIENTE = 'autogestion.bloqueo_solicitud_pendiente'
CLAVE_AUTOGESTION_ESPERA_CONTACTO = 'autogestion.espera_dias_contacto'
CLAVE_AUTOGESTION_ESPERA_FORMACION = 'autogestion.espera_dias_formacion'
CLAVE_AUTOGESTION_ESPERA_IDENTIDAD = 'autogestion.espera_dias_identidad'
CLAVE_AUTOGESTION_ESPERA_ACCIONES = 'autogestion.espera_acciones'

# E5: retencion de datos operativos (nunca auditoria ni constancias).
CLAVE_RETENCION_EVIDENCIAS_DIAS = 'retencion.evidencias_dias'
CLAVE_RETENCION_SOPORTES_DIAS = 'retencion.soportes_dias'
CLAVE_RETENCION_NOTIFICACIONES_DIAS = 'retencion.notificaciones_dias'
CLAVE_RETENCION_OUTBOX_DIAS = 'retencion.outbox_dias'

# O44 (E1, E9): alcance y vencimiento del carnet digital.
CLAVE_CARNETIZACION_MI_CARNET_ALCANCE = 'carnetizacion.mi_carnet_alcance'
CLAVE_CARNETIZACION_MI_CARNET_USUARIOS = 'carnetizacion.mi_carnet_usuarios'
CLAVE_CARNETIZACION_VENCIMIENTO_MESES = 'carnetizacion.vencimiento_meses'
# Vigencia por tipo de carnet (la global de arriba es el respaldo si el del tipo falta o vale 0).
CLAVE_CARNETIZACION_VIGENCIA_TRABAJADOR_MESES = 'carnetizacion.vigencia_trabajador_meses'
CLAVE_CARNETIZACION_VIGENCIA_PASIVO_MESES = 'carnetizacion.vigencia_pasivo_meses'
CLAVE_CARNETIZACION_VIGENCIA_EXTERNO_DIAS = 'carnetizacion.vigencia_externo_dias'
# Tamaño mínimo (mm) del QR de una plantilla publicada para que SILOG lo lea con un teléfono.
CLAVE_CARNETIZACION_QR_TAMANO_MINIMO_MM = 'carnetizacion.qr_tamano_minimo_mm'
CLAVE_CARNETIZACION_SANGRADO_MM = 'carnetizacion.sangrado_mm'

# Fase 2, Captación (C-3, C-4, C-6, C-7).
CLAVE_CAPTACION_VIGENCIA_VENTANA1_DIAS = 'captacion.vigencia_ventana1_dias'
CLAVE_CAPTACION_VIGENCIA_VENTANA2_DIAS = 'captacion.vigencia_ventana2_dias'
CLAVE_CAPTACION_VIGENCIA_RESERVA_PUESTO_DIAS = 'captacion.vigencia_reserva_puesto_dias'
CLAVE_CAPTACION_PSICOFISICO_OBLIGATORIO = 'captacion.psicofisico_obligatorio'
CLAVE_CAPTACION_RETENCION_RECHAZADOS_MESES = 'captacion.retencion_rechazados_meses'
CLAVE_CAPTACION_ESPERA_DIFERIDO_DIAS = 'captacion.espera_diferido_dias'
# G-1: horas sin contactar al postulante tras reabrir su ventana antes de escalar la tarea.
CLAVE_CAPTACION_HORAS_ESCALAMIENTO_CONTACTO = 'captacion.horas_escalamiento_contacto'
# D-10: horas de vigencia del enlace de activación enviado por correo (nunca más allá de la ventana del expediente).
CLAVE_CAPTACION_HORAS_VIGENCIA_ENLACE_ACTIVACION = 'captacion.horas_vigencia_enlace_activacion'

# M-1: proceso de ingreso configurable. Iguales para todos los ingresos; cada expediente guarda una copia de lo vigente al
# crearse (cambiarlos no altera los expedientes en curso). Con la casilla desactivada, esa etapa ocurre fuera del sistema.
CLAVE_CAPTACION_REQUIERE_PRESUPUESTO = 'captacion.requiere_presupuesto'
CLAVE_CAPTACION_REQUIERE_DIRECCION_GENERAL = 'captacion.requiere_direccion_general'

# C-9: qué pasa cuando un jubilado o pensionado (trabajador PASIVO) reingresa por Captación. También se copia al expediente.
CLAVE_CAPTACION_REINGRESO_PASIVO = 'captacion.reingreso_pasivo'
REINGRESO_PASIVO_PERMITIR = 'permitir'
REINGRESO_PASIVO_CERRAR_AL_CONTRATAR = 'cerrar_al_contratar'
REINGRESO_PASIVO_NO_PERMITIR = 'no_permitir'
REINGRESO_PASIVO_MODOS = (
    REINGRESO_PASIVO_PERMITIR, REINGRESO_PASIVO_CERRAR_AL_CONTRATAR, REINGRESO_PASIVO_NO_PERMITIR,
)

ALCANCE_CARNET_NADIE = 'nadie'
ALCANCE_CARNET_TODOS = 'todos'
ALCANCE_CARNET_ACTIVOS = 'activos'
ALCANCE_CARNET_PASIVOS = 'pasivos'
ALCANCE_CARNET_ESPECIFICOS = 'usuarios_especificos'
ALCANCES_CARNET = (
    ALCANCE_CARNET_NADIE,
    ALCANCE_CARNET_TODOS,
    ALCANCE_CARNET_ACTIVOS,
    ALCANCE_CARNET_PASIVOS,
    ALCANCE_CARNET_ESPECIFICOS,
)

VERDADEROS = frozenset({'1', 'true', 'si', 'sí', 'yes', 'on'})


def como_booleano(texto: str | None, por_defecto: bool = False) -> bool:
    if texto is None:
        return por_defecto
    return texto.strip().lower() in VERDADEROS


def como_entero(texto: str | None, por_defecto: int = 0) -> int:
    if texto is None:
        return por_defecto
    try:
        return int(str(texto).strip())
    except (TypeError, ValueError):
        return por_defecto


def como_dias(texto: str | None, por_defecto: tuple[int, ...] = ()) -> tuple[int, ...]:
    """Lista de días separada por comas; descarta repetidos/inválidos y ordena descendente."""
    if not texto:
        return por_defecto
    dias: set[int] = set()
    for parte in str(texto).replace(';', ',').split(','):
        parte = parte.strip()
        if not parte:
            continue
        try:
            dia = int(parte)
        except ValueError:
            continue
        if 1 <= dia <= 365:
            dias.add(dia)
    if not dias:
        return por_defecto
    return tuple(sorted(dias, reverse=True))

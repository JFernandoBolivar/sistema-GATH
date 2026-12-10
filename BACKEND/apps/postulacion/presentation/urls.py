"""Rutas de postulación bajo `/api/v1/postulacion/` (B12: minúsculas y barra final)."""
from django.urls import path

from apps.postulacion.presentation.views.captacion_views import (
    AltaPostulanteView,
    AprobacionCaptacionView,
    AsignarView,
    BandejaView,
    ContactadoView,
    DocumentoExpedienteArchivoView,
    DocumentosExpedienteView,
    EnviarEnlaceView,
    ExpedienteDetalleView,
    FotoExpedienteView,
    InformePsicofisicoView,
    PsicofisicoView,
    PuntoCuentaCaptacionView,
    PuntoCuentaFirmadoCaptacionView,
    ReponerCredencialView,
    ReservaCaptacionView,
    TransicionView,
    VacantesCaptacionView,
)
from apps.postulacion.presentation.views.direccion_views import (
    IngresoConstanciaAdjuntoView,
    IngresoDetalleView,
    IngresoPuntoCuentaDocumentoView,
    IngresosView,
    IngresoTransicionView,
)
from apps.postulacion.presentation.views.periodo_views import (
    AbrirPeriodoView,
    AsignarPeriodoExpedienteView,
    AutorizarExcepcionView,
    CerrarPeriodoView,
    CopiarPeriodoView,
    DocumentoDetalleView,
    DocumentosView,
    EvaluacionPostulacionView,
    ExcepcionesDocumentalesView,
    ExportarPeriodoView,
    MetricasPeriodoView,
    OnboardingEmpleadoView,
    OnboardingEstandarView,
    OnboardingView,
    PeriodoDetalleView,
    PeriodosView,
    PostulacionCargoDetalleView,
    PostulacionesExpedienteView,
    PuestoDetalleView,
    PuestosView,
    ReasignarPostulacionCargoView,
    RequisitoDetalleView,
    RequisitosView,
    RevocarExcepcionView,
    TareaIncorporacionView,
    VerificacionDocumentalView,
)
from apps.postulacion.presentation.views.postulante_views import (
    AccesoView,
    ActivarEnlaceView,
    BorradorView,
    CambiarClaveView,
    EnviarView,
    MiExpedienteView,
    MisCargosView,
    Ventana2CatalogosView,
    Ventana2DocumentoArchivoView,
    Ventana2DocumentoCamposView,
    Ventana2DocumentoFirmarView,
    Ventana2DocumentosView,
    Ventana2DocumentoVistaPreviaView,
    Ventana2FotoView,
    Ventana2View,
)
from apps.postulacion.presentation.views.presupuesto_views import (
    ConstanciaAdjuntoView,
    ConstanciaView,
    PuntoCuentaDocumentoView,
    ReservaView,
    SolicitudDetalleView,
    SolicitudesView,
    SolicitudTransicionView,
    VacantesView,
)

urlpatterns = [
    # Postulante (sesión de invitado)
    path('acceso/', AccesoView.as_view(), name='postulacion_acceso'),
    path('activar/', ActivarEnlaceView.as_view(), name='postulacion_activar'),
    path('cambiar-clave/', CambiarClaveView.as_view(), name='postulacion_cambiar_clave'),
    path('mi-expediente/', MiExpedienteView.as_view(), name='postulacion_mi_expediente'),
    path('mi-expediente/cargos/', MisCargosView.as_view(), name='postulacion_mis_cargos'),
    path('borrador/', BorradorView.as_view(), name='postulacion_borrador'),
    path('enviar/', EnviarView.as_view(), name='postulacion_enviar'),
    path('ventana2/', Ventana2View.as_view(), name='postulacion_ventana2'),
    path('ventana2/catalogos/', Ventana2CatalogosView.as_view(), name='postulacion_ventana2_catalogos'),
    path('ventana2/foto/', Ventana2FotoView.as_view(), name='postulacion_ventana2_foto'),
    path('ventana2/documentos/', Ventana2DocumentosView.as_view(), name='postulacion_ventana2_documentos'),
    path(
        'ventana2/documentos/<str:codigo>/', Ventana2DocumentoCamposView.as_view(), name='postulacion_ventana2_documento',
    ),
    path(
        'ventana2/documentos/<str:codigo>/vista-previa/', Ventana2DocumentoVistaPreviaView.as_view(),
        name='postulacion_ventana2_documento_vista_previa',
    ),
    path(
        'ventana2/documentos/<str:codigo>/firmar/', Ventana2DocumentoFirmarView.as_view(),
        name='postulacion_ventana2_documento_firmar',
    ),
    path(
        'ventana2/documentos/<str:codigo>/archivo/', Ventana2DocumentoArchivoView.as_view(),
        name='postulacion_ventana2_documento_archivo',
    ),
    # Captación (personal con permiso)
    path('postulantes/', AltaPostulanteView.as_view(), name='postulacion_alta'),
    path(
        'expedientes/<uuid:expediente_id>/reponer-credencial/', ReponerCredencialView.as_view(),
        name='postulacion_reponer_credencial',
    ),
    path(
        'expedientes/<uuid:expediente_id>/enviar-enlace/', EnviarEnlaceView.as_view(),
        name='postulacion_enviar_enlace',
    ),
    path('expedientes/', BandejaView.as_view(), name='postulacion_bandeja'),
    path('expedientes/<uuid:expediente_id>/', ExpedienteDetalleView.as_view(), name='postulacion_expediente_detalle'),
    path(
        'expedientes/<uuid:expediente_id>/transicion/', TransicionView.as_view(), name='postulacion_transicion',
    ),
    path(
        'expedientes/<uuid:expediente_id>/contactado/', ContactadoView.as_view(), name='postulacion_contactado',
    ),
    path('expedientes/<uuid:expediente_id>/asignar/', AsignarView.as_view(), name='postulacion_asignar'),
    path('expedientes/<uuid:expediente_id>/foto/', FotoExpedienteView.as_view(), name='postulacion_foto'),
    path(
        'expedientes/<uuid:expediente_id>/documentos/', DocumentosExpedienteView.as_view(),
        name='postulacion_expediente_documentos',
    ),
    path(
        'expedientes/<uuid:expediente_id>/documentos/<str:codigo>/archivo/', DocumentoExpedienteArchivoView.as_view(),
        name='postulacion_expediente_documento_archivo',
    ),
    path(
        'expedientes/<uuid:expediente_id>/psicofisico/', PsicofisicoView.as_view(), name='postulacion_psicofisico',
    ),
    path(
        'expedientes/<uuid:expediente_id>/psicofisico/informe/', InformePsicofisicoView.as_view(),
        name='postulacion_psicofisico_informe',
    ),
    path(
        'expedientes/<uuid:expediente_id>/vacantes/', VacantesCaptacionView.as_view(),
        name='postulacion_expediente_vacantes',
    ),
    path(
        'expedientes/<uuid:expediente_id>/reserva/', ReservaCaptacionView.as_view(),
        name='postulacion_expediente_reserva',
    ),
    path(
        'expedientes/<uuid:expediente_id>/punto-cuenta/', PuntoCuentaCaptacionView.as_view(),
        name='postulacion_expediente_punto_cuenta',
    ),
    path(
        'expedientes/<uuid:expediente_id>/aprobacion/', AprobacionCaptacionView.as_view(),
        name='postulacion_expediente_aprobacion',
    ),
    path(
        'expedientes/<uuid:expediente_id>/punto-cuenta-firmado/', PuntoCuentaFirmadoCaptacionView.as_view(),
        name='postulacion_expediente_punto_cuenta_firmado',
    ),
    # Presupuesto (`ver_solicitudes`, `reservar_puesto`, `declarar_disponibilidad`, `devolver_solicitud`, `emitir_punto_cuenta`)
    path('solicitudes/', SolicitudesView.as_view(), name='postulacion_solicitudes'),
    path('solicitudes/<uuid:expediente_id>/', SolicitudDetalleView.as_view(), name='postulacion_solicitud_detalle'),
    path(
        'solicitudes/<uuid:expediente_id>/vacantes/', VacantesView.as_view(), name='postulacion_solicitud_vacantes',
    ),
    path('solicitudes/<uuid:expediente_id>/reserva/', ReservaView.as_view(), name='postulacion_solicitud_reserva'),
    path(
        'solicitudes/<uuid:expediente_id>/constancia/', ConstanciaView.as_view(), name='postulacion_solicitud_constancia',
    ),
    path(
        'solicitudes/<uuid:expediente_id>/constancia/adjunto/', ConstanciaAdjuntoView.as_view(),
        name='postulacion_solicitud_constancia_adjunto',
    ),
    path(
        'solicitudes/<uuid:expediente_id>/punto-cuenta/', PuntoCuentaDocumentoView.as_view(),
        name='postulacion_solicitud_punto_cuenta',
    ),
    path(
        'solicitudes/<uuid:expediente_id>/transicion/', SolicitudTransicionView.as_view(),
        name='postulacion_solicitud_transicion',
    ),
    # Dirección General (`ver_ingresos`, `aprobar_ingreso`)
    path('ingresos/', IngresosView.as_view(), name='postulacion_ingresos'),
    path('ingresos/<uuid:expediente_id>/', IngresoDetalleView.as_view(), name='postulacion_ingreso_detalle'),
    path(
        'ingresos/<uuid:expediente_id>/punto-cuenta/', IngresoPuntoCuentaDocumentoView.as_view(),
        name='postulacion_ingreso_punto_cuenta',
    ),
    path(
        'ingresos/<uuid:expediente_id>/constancia/adjunto/', IngresoConstanciaAdjuntoView.as_view(),
        name='postulacion_ingreso_constancia_adjunto',
    ),
    path(
        'ingresos/<uuid:expediente_id>/transicion/', IngresoTransicionView.as_view(), name='postulacion_ingreso_transicion',
    ),
    # Períodos de captación (A2) y cargos/requisitos/documentos (A3)
    path('periodos/', PeriodosView.as_view(), name='postulacion_periodos'),
    path('periodos/<uuid:periodo_id>/', PeriodoDetalleView.as_view(), name='postulacion_periodo_detalle'),
    path('periodos/<uuid:periodo_id>/metricas/', MetricasPeriodoView.as_view(), name='postulacion_periodo_metricas'),
    path('periodos/<uuid:periodo_id>/exportar/', ExportarPeriodoView.as_view(), name='postulacion_periodo_exportar'),
    path('periodos/<uuid:periodo_id>/abrir/', AbrirPeriodoView.as_view(), name='postulacion_periodo_abrir'),
    path('periodos/<uuid:periodo_id>/cerrar/', CerrarPeriodoView.as_view(), name='postulacion_periodo_cerrar'),
    path('periodos/<uuid:periodo_id>/copiar/', CopiarPeriodoView.as_view(), name='postulacion_periodo_copiar'),
    path('periodos/<uuid:periodo_id>/puestos/', PuestosView.as_view(), name='postulacion_periodo_puestos'),
    path('puestos/<uuid:puesto_id>/', PuestoDetalleView.as_view(), name='postulacion_puesto_detalle'),
    path('puestos/<uuid:puesto_id>/requisitos/', RequisitosView.as_view(), name='postulacion_puesto_requisitos'),
    path('requisitos/<uuid:requisito_id>/', RequisitoDetalleView.as_view(), name='postulacion_requisito_detalle'),
    path('periodos/<uuid:periodo_id>/documentos/', DocumentosView.as_view(), name='postulacion_periodo_documentos'),
    path('documentos/<uuid:documento_id>/', DocumentoDetalleView.as_view(), name='postulacion_documento_detalle'),
    # Postulaciones por cargo (A4)
    path(
        'expedientes/<uuid:expediente_id>/postulaciones/', PostulacionesExpedienteView.as_view(),
        name='postulacion_expediente_postulaciones',
    ),
    path(
        'expedientes/<uuid:expediente_id>/periodo/', AsignarPeriodoExpedienteView.as_view(),
        name='postulacion_expediente_periodo',
    ),
    path(
        'postulaciones/<uuid:postulacion_id>/', PostulacionCargoDetalleView.as_view(),
        name='postulacion_cargo_detalle',
    ),
    path(
        'postulaciones/<uuid:postulacion_id>/reasignar/', ReasignarPostulacionCargoView.as_view(),
        name='postulacion_cargo_reasignar',
    ),
    path(
        'postulaciones/<uuid:postulacion_id>/evaluacion/', EvaluacionPostulacionView.as_view(),
        name='postulacion_cargo_evaluacion',
    ),
    path(
        'expedientes/<uuid:expediente_id>/verificacion/', VerificacionDocumentalView.as_view(),
        name='postulacion_expediente_verificacion',
    ),
    path(
        'expedientes/<uuid:expediente_id>/onboarding/', OnboardingView.as_view(),
        name='postulacion_expediente_onboarding',
    ),
    path(
        'expedientes/<uuid:expediente_id>/onboarding/estandar/', OnboardingEstandarView.as_view(),
        name='postulacion_expediente_onboarding_estandar',
    ),
    path('tareas/<uuid:tarea_id>/', TareaIncorporacionView.as_view(), name='postulacion_tarea'),
    path('onboarding-empleado/<str:cedula>/', OnboardingEmpleadoView.as_view(), name='postulacion_onboarding_empleado'),
    path(
        'expedientes/<uuid:expediente_id>/excepciones/', ExcepcionesDocumentalesView.as_view(),
        name='postulacion_expediente_excepciones',
    ),
    path(
        'excepciones/<uuid:excepcion_id>/autorizar/', AutorizarExcepcionView.as_view(),
        name='postulacion_excepcion_autorizar',
    ),
    path(
        'excepciones/<uuid:excepcion_id>/revocar/', RevocarExcepcionView.as_view(),
        name='postulacion_excepcion_revocar',
    ),
]

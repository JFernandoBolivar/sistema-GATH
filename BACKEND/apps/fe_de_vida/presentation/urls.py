from django.urls import path

from apps.fe_de_vida.presentation.views.cobertura_views import CoberturaPasivosView, VerificarConstanciaView
from apps.fe_de_vida.presentation.views.pasivo_views import (
    BorradorView,
    EnviarView,
    EvidenciaView,
    IniciarSolicitudView,
    MiConstanciaView,
    MisSolicitudesView,
    MarcarGuiaVistaView,
    MiSolicitudView,
    ProcesoVigenteView,
)
from apps.fe_de_vida.presentation.views.proceso_views import (
    ParticipantesProrrogaView,
    ProrrogasLoteView,
    AbrirProcesoView,
    CerrarProcesoView,
    ExtenderProrrogaView,
    ProcesoView,
    ProcesosView,
    TiposPensionView,
    ProrrogasView,
)
from apps.fe_de_vida.presentation.views.presencial_views import (
    BorradorPresencialView,
    BuscarPasivoPresencialView,
    EnviarPresencialView,
    EvidenciaPresencialView,
    IniciarOSolicitudPresencialView,
)
from apps.fe_de_vida.presentation.views.estadisticas_views import (
    EstadisticasView,
    ExportarEstadisticasView,
    PasivosEstadisticaView,
)
from apps.fe_de_vida.presentation.views.exportar_bandeja_views import ExportarBandejaView
from apps.fe_de_vida.presentation.views.revision_views import (
    AprobarDirectoView,
    BandejaView,
    CheckView,
    ConstanciaBienestarView,
    DetalleRevisionView,
    DevolverView,
    EvidenciaRevisionView,
    PlanillaView,
    RechazarView,
    ReenviarConstanciaView,
    RegenerarConstanciaView,
    RetirarCheckView,
)
from apps.fe_de_vida.presentation.views.verificacion_publica_views import VerificarConstanciaPublicaView

app_name = 'fe_de_vida'

urlpatterns = [
    # Pasivo (permiso fe_de_vida.* + condición PASIVO)
    path('procesos/vigente/', ProcesoVigenteView.as_view(), name='proceso_vigente'),
    path('procesos/vigente/guia-vista/', MarcarGuiaVistaView.as_view(), name='marcar_guia_vista'),
    path('procesos/vigente/solicitud/', IniciarSolicitudView.as_view(), name='iniciar_solicitud'),
    path('mis-solicitudes/', MisSolicitudesView.as_view(), name='mis_solicitudes'),
    path('mis-solicitudes/<uuid:solicitud_id>/', MiSolicitudView.as_view(), name='mi_solicitud'),
    path('mis-solicitudes/<uuid:solicitud_id>/borrador/', BorradorView.as_view(), name='borrador'),
    path('mis-solicitudes/<uuid:solicitud_id>/evidencia/', EvidenciaView.as_view(), name='subir_evidencia'),
    path('mis-solicitudes/<uuid:solicitud_id>/enviar/', EnviarView.as_view(), name='enviar'),
    path('mis-solicitudes/<uuid:solicitud_id>/constancia/', MiConstanciaView.as_view(), name='mi_constancia'),
    # Bienestar
    path('solicitudes/', BandejaView.as_view(), name='bandeja'),
    path('solicitudes/exportar/', ExportarBandejaView.as_view(), name='bandeja_exportar'),
    path('solicitudes/<uuid:solicitud_id>/', DetalleRevisionView.as_view(), name='detalle_revision'),
    path('solicitudes/<uuid:solicitud_id>/evidencia/', EvidenciaRevisionView.as_view(), name='evidencia_revision'),
    path('solicitudes/<uuid:solicitud_id>/check/', CheckView.as_view(), name='check'),
    path('solicitudes/<uuid:solicitud_id>/retirar-check/', RetirarCheckView.as_view(), name='retirar_check'),
    path('solicitudes/<uuid:solicitud_id>/aprobar-directo/', AprobarDirectoView.as_view(), name='aprobar_directo'),
    path('solicitudes/<uuid:solicitud_id>/rechazar/', RechazarView.as_view(), name='rechazar'),
    path('solicitudes/<uuid:solicitud_id>/devolver/', DevolverView.as_view(), name='devolver'),
    path('solicitudes/<uuid:solicitud_id>/reenviar-constancia/', ReenviarConstanciaView.as_view(), name='reenviar_constancia'),
    path('solicitudes/<uuid:solicitud_id>/regenerar-constancia/', RegenerarConstanciaView.as_view(), name='regenerar_constancia'),
    path('solicitudes/<uuid:solicitud_id>/constancia/', ConstanciaBienestarView.as_view(), name='solicitud_constancia'),
    path('solicitudes/<uuid:solicitud_id>/planilla/', PlanillaView.as_view(), name='solicitud_planilla'),
    # Fe de vida presencial (Bienestar)
    path('presencial/buscar/', BuscarPasivoPresencialView.as_view(), name='presencial_buscar'),
    path('presencial/solicitudes/', IniciarOSolicitudPresencialView.as_view(), name='presencial_iniciar_solicitud'),
    path('presencial/solicitudes/<uuid:solicitud_id>/borrador/', BorradorPresencialView.as_view(), name='presencial_borrador'),
    path('presencial/solicitudes/<uuid:solicitud_id>/evidencia/', EvidenciaPresencialView.as_view(), name='presencial_evidencia'),
    path('presencial/solicitudes/<uuid:solicitud_id>/enviar/', EnviarPresencialView.as_view(), name='presencial_enviar'),
    # Procesos y prórrogas
    path('procesos/', ProcesosView.as_view(), name='procesos'),
    path('procesos/tipos-pension/', TiposPensionView.as_view(), name='tipos_pension'),
    path('procesos/<uuid:proceso_id>/', ProcesoView.as_view(), name='proceso'),
    path('procesos/<uuid:proceso_id>/abrir/', AbrirProcesoView.as_view(), name='abrir_proceso'),
    path('procesos/<uuid:proceso_id>/cerrar/', CerrarProcesoView.as_view(), name='cerrar_proceso'),
    path(
        'procesos/<uuid:proceso_id>/participantes/',
        ParticipantesProrrogaView.as_view(), name='participantes_prorroga',
    ),
    path('procesos/<uuid:proceso_id>/prorrogas/', ProrrogasView.as_view(), name='prorrogas'),
    path(
        'procesos/<uuid:proceso_id>/prorrogas/lote/',
        ProrrogasLoteView.as_view(), name='prorrogas_lote',
    ),
    path(
        'procesos/<uuid:proceso_id>/prorrogas/<uuid:prorroga_id>/extender/',
        ExtenderProrrogaView.as_view(), name='extender_prorroga',
    ),
    # Cobertura y verificación
    path('cobertura/pasivos/', CoberturaPasivosView.as_view(), name='cobertura_pasivos'),
    # Estadísticas (O21)
    path('estadisticas/', EstadisticasView.as_view(), name='estadisticas'),
    path('estadisticas/pasivos/', PasivosEstadisticaView.as_view(), name='estadisticas_pasivos'),
    path('estadisticas/exportar/', ExportarEstadisticasView.as_view(), name='estadisticas_exportar'),
    path('constancias/verificar/<str:codigo>/', VerificarConstanciaView.as_view(), name='verificar_constancia'),
    path('constancias/publica/<str:codigo>/', VerificarConstanciaPublicaView.as_view(), name='verificar_constancia_publica'),
]

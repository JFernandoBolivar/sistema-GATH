from django.urls import path

from apps.autogestion.presentation.views.autogestion_views import (
    CensoConsultarView,
    CensoEmpleadoView,
    CensoExcelView,
    MetricasCensoView,
    MiCarnetAccesoView,
    MiCarnetPdfView,
    MiCarnetVistaPreviaView,
    MiExpedienteView,
    PreguntasCensoListView,
    ReporteCensoDependenciasView,
    SolicitarCarnetView,
    CancelarSolicitudCarnetView,
)

from apps.autogestion.presentation.views.catalogos_views import (
    CatalogoAutogestionView,
    TiposSoporteAutogestionView,
)
from apps.autogestion.presentation.views.guia_vista_views import GuiasVistasView
from apps.autogestion.presentation.views.proceso_actualizacion_views import (
    AbrirProcesoView,
    AnularProcesoView,
    CatalogoAlcanceView,
    CerrarProcesoView,
    CoberturaExportView,
    CoberturaView,
    ExtenderProrrogaView,
    ParticipantesProcesoView,
    ProcesoView,
    ProcesosView,
    ProrrogasLoteView,
    ProrrogasView,
    TrabajadoresAlcanceView,
)
from apps.autogestion.presentation.views.solicitud_bienestar_views import (
    BandejaView,
    ComparativoView,
    DatosComplementariosRRHHView,
    DecidirView,
    DetalleBienestarView,
    DevolverView,
    HabilitarVentanaView,
    ProrrogarVentanaView,
    RechazarView,
    SeccionConfigurarView,
)
from apps.autogestion.presentation.views.solicitud_trabajador_views import (
    BorradorView,
    EnviarSolicitudView,
    MiPoliticaAutogestionView,
    MisDatosComplementariosView,
    SeccionesView,
    SolicitudDetalleView,
    SolicitudesView,
    SoporteArchivoView,
    SoporteBorrarView,
    SoportesView,
)

app_name = 'autogestion'

urlpatterns = [
    # Actualización de datos por solicitud (trabajador ACTIVO)
    path('solicitudes/', SolicitudesView.as_view(), name='solicitudes'),
    path('solicitudes/<uuid:solicitud_id>/', SolicitudDetalleView.as_view(), name='solicitud-detalle'),
    path('solicitudes/<uuid:solicitud_id>/borrador/', BorradorView.as_view(), name='solicitud-borrador'),
    path('solicitudes/<uuid:solicitud_id>/soportes/', SoportesView.as_view(), name='solicitud-soportes'),
    path('solicitudes/<uuid:solicitud_id>/soportes/<uuid:soporte_id>/', SoporteBorrarView.as_view(), name='solicitud-soporte-borrar'),
    path('solicitudes/<uuid:solicitud_id>/enviar/', EnviarSolicitudView.as_view(), name='solicitud-enviar'),
    path('soportes/<uuid:soporte_id>/archivo/', SoporteArchivoView.as_view(), name='soporte-archivo'),
    path('catalogos/tipos-soporte/', TiposSoporteAutogestionView.as_view(), name='catalogo-tipos-soporte'),
    path('catalogos/<str:clave>/', CatalogoAutogestionView.as_view(), name='catalogo'),
    path('secciones/', SeccionesView.as_view(), name='secciones'),
    path('mi-politica/', MiPoliticaAutogestionView.as_view(), name='mi-politica'),
    path('mis-datos-complementarios/', MisDatosComplementariosView.as_view(), name='mis-datos-complementarios'),

    # Bienestar Social · procesos de actualización iniciados por RRHH
    path('bienestar/procesos/', ProcesosView.as_view(), name='bienestar-procesos'),
    path('bienestar/procesos/catalogo-alcance/', CatalogoAlcanceView.as_view(), name='bienestar-procesos-alcance'),
    path(
        'bienestar/procesos/trabajadores/',
        TrabajadoresAlcanceView.as_view(), name='bienestar-procesos-trabajadores',
    ),
    path('bienestar/procesos/<uuid:proceso_id>/', ProcesoView.as_view(), name='bienestar-proceso'),
    path('bienestar/procesos/<uuid:proceso_id>/abrir/', AbrirProcesoView.as_view(), name='bienestar-proceso-abrir'),
    path('bienestar/procesos/<uuid:proceso_id>/cerrar/', CerrarProcesoView.as_view(), name='bienestar-proceso-cerrar'),
    path('bienestar/procesos/<uuid:proceso_id>/anular/', AnularProcesoView.as_view(), name='bienestar-proceso-anular'),
    path('bienestar/procesos/<uuid:proceso_id>/prorrogas/', ProrrogasView.as_view(), name='bienestar-proceso-prorrogas'),
    path(
        'bienestar/procesos/<uuid:proceso_id>/prorrogas/lote/',
        ProrrogasLoteView.as_view(), name='bienestar-proceso-prorrogas-lote',
    ),
    path(
        'bienestar/procesos/<uuid:proceso_id>/participantes/',
        ParticipantesProcesoView.as_view(), name='bienestar-proceso-participantes',
    ),
    path(
        'bienestar/procesos/<uuid:proceso_id>/prorrogas/<uuid:prorroga_id>/extender/',
        ExtenderProrrogaView.as_view(), name='bienestar-proceso-prorroga-extender',
    ),
    path('bienestar/procesos/<uuid:proceso_id>/cobertura/', CoberturaView.as_view(), name='bienestar-proceso-cobertura'),
    path(
        'bienestar/procesos/<uuid:proceso_id>/cobertura/exportar/',
        CoberturaExportView.as_view(), name='bienestar-proceso-cobertura-exportar',
    ),

    # Bienestar Social
    path('bienestar/solicitudes/', BandejaView.as_view(), name='bienestar-bandeja'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/', DetalleBienestarView.as_view(), name='bienestar-detalle'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/comparativo/', ComparativoView.as_view(), name='bienestar-comparativo'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/habilitar/', HabilitarVentanaView.as_view(), name='bienestar-habilitar'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/prorrogar/', ProrrogarVentanaView.as_view(), name='bienestar-prorrogar'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/decidir/', DecidirView.as_view(), name='bienestar-decidir'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/devolver/', DevolverView.as_view(), name='bienestar-devolver'),
    path('bienestar/solicitudes/<uuid:solicitud_id>/rechazar/', RechazarView.as_view(), name='bienestar-rechazar'),
    path('bienestar/secciones/<str:codigo>/', SeccionConfigurarView.as_view(), name='bienestar-seccion'),
    path('datos-complementarios/<str:cedula>/', DatosComplementariosRRHHView.as_view(), name='datos-complementarios'),

    # Mi expediente integral (datos de empleado y cargas familiares)
    path('mi-expediente/', MiExpedienteView.as_view(), name='mi-expediente'),
    path('solicitar-carnet/', SolicitarCarnetView.as_view(), name='solicitar-carnet'),
    path(
        'solicitud-carnet/<str:solicitud_id>/cancelar/',
        CancelarSolicitudCarnetView.as_view(),
        name='cancelar-solicitud-carnet',
    ),
    path('mi-carnet/acceso/', MiCarnetAccesoView.as_view(), name='mi-carnet-acceso'),
    path('mi-carnet/vista-previa/', MiCarnetVistaPreviaView.as_view(), name='mi-carnet-vista-previa'),
    path('mi-carnet/pdf/', MiCarnetPdfView.as_view(), name='mi-carnet-pdf'),

    # Preguntas activas
    path('preguntas/', PreguntasCensoListView.as_view(), name='censo-preguntas-list'),

    # Consultar censos (todos o por cédula)
    path('censo/consultar/', CensoConsultarView.as_view(), name='censo-consultar-todos'),
    path('censo/consultar/<str:cedula>/', CensoConsultarView.as_view(), name='censo-consultar-empleado'),
    path('censo-vivienda/consultar/', CensoConsultarView.as_view(), name='censo-vivienda-consultar-todos'),
    path('censo-vivienda/consultar/<str:cedula>/', CensoConsultarView.as_view(), name='censo-vivienda-consultar-empleado'),

    # Reporte dependencias para gráficos
    path('censo/reporte-dependencias/', ReporteCensoDependenciasView.as_view(), name='censo-reporte-dependencias'),
    path('censo-vivienda/reporte-dependencias/', ReporteCensoDependenciasView.as_view(), name='censo-vivienda-reporte-dependencias'),

    # Métricas agregadas
    path('censo/metricas/', MetricasCensoView.as_view(), name='censo-metricas'),

    # Exportación Excel
    path('censo/export/excel/', CensoExcelView.as_view(), name='censo-export-excel'),
    path('censo-vivienda/exportar-excel/', CensoExcelView.as_view(), name='censo-vivienda-exportar-excel'),

    # Registro y consulta individual por cédula
    path('censo/<str:cedula>/', CensoEmpleadoView.as_view(), name='censo-empleado'),
    path('censo-vivienda/<str:cedula>/', CensoEmpleadoView.as_view(), name='censo-vivienda-empleado'),

    # Guías interactivas (O35)
    path('guias/', GuiasVistasView.as_view(), name='guias-vistas'),
]

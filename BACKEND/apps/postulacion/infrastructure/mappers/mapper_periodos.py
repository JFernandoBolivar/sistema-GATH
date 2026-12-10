"""Mapeadores ORM → entidades de períodos de captación."""
from apps.postulacion.domain.entities.periodo import (
    CategoriaRequisito,
    DocumentoRequerido,
    Elegibilidad,
    EstadoExcepcion,
    EstadoPeriodo,
    EstadoPostulacionCargo,
    EstadoTarea,
    EstadoVerificacion,
    EtapaDocumento,
    ExcepcionDocumental,
    PeriodoCaptacion,
    PostulacionCargo,
    PrioridadPostulacion,
    PuestoConvocado,
    RequisitoCargo,
    TareaIncorporacion,
    VerificacionDocumento,
)
from apps.postulacion.infrastructure.models.cierre_models import (
    ExcepcionDocumentalModel,
    TareaIncorporacionModel,
    VerificacionDocumentoModel,
)
from apps.postulacion.infrastructure.models.periodo_models import (
    DocumentoRequeridoModel,
    PeriodoCaptacionModel,
    PostulacionCargoModel,
    PuestoConvocadoModel,
    RequisitoCargoModel,
)


def periodo_a_entidad(m: PeriodoCaptacionModel) -> PeriodoCaptacion:
    return PeriodoCaptacion(
        id=str(m.pk), nombre=m.nombre, descripcion=m.descripcion, fecha_apertura=m.fecha_apertura,
        fecha_cierre=m.fecha_cierre, estado=EstadoPeriodo(m.estado), permite_alternativas=m.permite_alternativas,
        permite_postulante_elegir=m.permite_postulante_elegir,
        exigir_cargo_principal=m.exigir_cargo_principal,
        max_alternativas=m.max_alternativas, bloques_ventana1=m.bloques_ventana1 or {}, snapshot=m.snapshot or {},
        creado_por=m.creado_por,
        abierto_por=m.abierto_por, cerrado_por=m.cerrado_por, fecha_cierre_real=m.fecha_cierre_real,
        puestos=getattr(m, 'puestos_count', 0),
    )


def puesto_a_entidad(m: PuestoConvocadoModel) -> PuestoConvocado:
    return PuestoConvocado(
        id=str(m.pk), periodo_id=str(m.periodo_id), titulo=m.titulo, codigo=m.codigo, cargo_id=m.cargo_id,
        cargo_especifico_id=m.cargo_especifico_id, tipo_nomina_id=m.tipo_nomina_id,
        direccion_general_id=m.direccion_general_id, direccion_linea_id=m.direccion_linea_id,
        coordinacion_id=m.coordinacion_id, dependencia_id=m.dependencia_id, plazas=m.plazas,
        ubicacion=m.ubicacion, modalidad=m.modalidad, activo=m.activo,
        requisitos=getattr(m, 'requisitos_count', 0),
    )


def requisito_a_entidad(m: RequisitoCargoModel) -> RequisitoCargo:
    return RequisitoCargo(
        id=str(m.pk), puesto_id=str(m.puesto_id), categoria=CategoriaRequisito(m.categoria), campo=m.campo,
        operador=m.operador, valor=m.valor, descripcion=m.descripcion, justificacion=m.justificacion,
        orden=m.orden, activo=m.activo,
    )


def documento_a_entidad(m: DocumentoRequeridoModel) -> DocumentoRequerido:
    return DocumentoRequerido(
        id=str(m.pk), periodo_id=str(m.periodo_id), tipo=m.tipo, nombre=m.nombre,
        puesto_id=str(m.puesto_id) if m.puesto_id else None, obligatorio=m.obligatorio,
        etapa=EtapaDocumento(m.etapa), formatos=m.formatos, tamano_max=m.tamano_max, activo=m.activo,
        requiere_juridica=m.requiere_juridica,
    )


def postulacion_cargo_a_entidad(m: PostulacionCargoModel) -> PostulacionCargo:
    return PostulacionCargo(
        id=str(m.pk), expediente_id=str(m.expediente_id), puesto_id=str(m.puesto_id),
        prioridad=PrioridadPostulacion(m.prioridad), estado=EstadoPostulacionCargo(m.estado),
        elegibilidad=Elegibilidad(m.elegibilidad), resultado_sugerido=m.resultado_sugerido,
        evaluacion=m.evaluacion or {}, evaluacion_calculada_en=m.evaluacion_calculada_en,
        observaciones=m.observaciones, motivo=m.motivo,
        puesto_snapshot=m.puesto_snapshot or {}, evaluado_por=m.evaluado_por, evaluado_en=m.evaluado_en,
        puesto_titulo=m.puesto.titulo, puesto_codigo=m.puesto.codigo,
        periodo_id=str(m.puesto.periodo_id), periodo_nombre=m.puesto.periodo.nombre,
    )


def verificacion_a_entidad(m: VerificacionDocumentoModel) -> VerificacionDocumento:
    return VerificacionDocumento(
        id=str(m.pk), expediente_id=str(m.expediente_id), documento_requerido_id=str(m.documento_requerido_id),
        estado=EstadoVerificacion(m.estado), observaciones=m.observaciones, verificado_por=m.verificado_por,
        verificado_en=m.verificado_en, documento_nombre=m.documento_requerido.nombre,
        documento_tipo=m.documento_requerido.tipo, documento_etapa=m.documento_requerido.etapa,
        documento_obligatorio=m.documento_requerido.obligatorio,
        documento_requiere_juridica=m.documento_requerido.requiere_juridica,
    )


def tarea_a_entidad(m: TareaIncorporacionModel) -> TareaIncorporacion:
    return TareaIncorporacion(
        id=str(m.pk), expediente_id=str(m.expediente_id), titulo=m.titulo, descripcion=m.descripcion,
        responsable=m.responsable, estado=EstadoTarea(m.estado), evidencia=m.evidencia, orden=m.orden,
        fecha_limite=m.fecha_limite, completada_por=m.completada_por, completada_en=m.completada_en,
        empleado_cedula=m.empleado_cedula,
    )


def excepcion_a_entidad(m: ExcepcionDocumentalModel) -> ExcepcionDocumental:
    return ExcepcionDocumental(
        id=str(m.pk), expediente_id=str(m.expediente_id), motivo=m.motivo, autoridad=m.autoridad,
        referencia=m.referencia, documentos=[str(d) for d in (m.documentos or [])],
        estado=EstadoExcepcion(m.estado), solicitada_por=m.solicitada_por, solicitada_en=m.solicitada_en,
        autorizada_por=m.autorizada_por, autorizada_en=m.autorizada_en, aprobacion_juridica=m.aprobacion_juridica,
        referencia_juridica=m.referencia_juridica, revocada_por=m.revocada_por, revocada_en=m.revocada_en,
        motivo_revocacion=m.motivo_revocacion,
    )

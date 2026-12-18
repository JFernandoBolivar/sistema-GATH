"""Casos de uso de períodos de captación, cargos, requisitos y documentos (A2/A3). Sin Django."""
from dataclasses import replace
from datetime import datetime

from apps.postulacion.domain.entities.periodo import (
    CategoriaRequisito,
    DocumentoRequerido,
    EstadoPeriodo,
    EtapaDocumento,
    PeriodoCaptacion,
    PuestoConvocado,
    RequisitoCargo,
    snapshot_de,
)
from apps.postulacion.domain.ports.repos_periodos import RepoPeriodosCaptacion
from core.domain.exceptions import ConflictError, NotFoundError, ValidationError

MAX_NOMBRE = 160
MAX_DESCRIPCION = 2000
MAX_ALTERNATIVAS = 10
MAX_PLAZAS = 999
BLOQUES_VENTANA1 = (
    'academico', 'experiencia', 'cv', 'disponibilidad', 'idiomas', 'certificaciones', 'referencias',
)
ESTADOS_BLOQUE = ('OCULTO', 'OPCIONAL', 'OBLIGATORIO')


def normalizar_bloques(bloques: dict | None) -> dict:
    """Completa los siete bloques; por defecto quedan OCULTOS (comportamiento anterior)."""
    salida = {b: 'OCULTO' for b in BLOQUES_VENTANA1}
    for clave, valor in (bloques or {}).items():
        if clave not in BLOQUES_VENTANA1:
            raise ValidationError(f"El bloque «{clave}» no existe.", campo='bloques_ventana1')
        if valor not in ESTADOS_BLOQUE:
            raise ValidationError(
                f"El estado del bloque «{clave}» debe ser {', '.join(ESTADOS_BLOQUE)}.", campo='bloques_ventana1',
            )
        salida[clave] = valor
    return salida


def _texto(valor, etiqueta: str, *, maximo: int, obligatorio: bool = True) -> str:
    valor = ' '.join((valor or '').split())
    if obligatorio and not valor:
        raise ValidationError(f"{etiqueta} es obligatorio.")
    if len(valor) > maximo:
        raise ValidationError(f"{etiqueta} admite como máximo {maximo} caracteres.")
    return valor


def _fechas(apertura: datetime, cierre: datetime) -> None:
    if apertura is None or cierre is None:
        raise ValidationError("Indique la fecha de apertura y la de cierre.")
    if cierre <= apertura:
        raise ValidationError("La fecha de cierre debe ser posterior a la de apertura.", campo='fecha_cierre')


def _obtener(repo: RepoPeriodosCaptacion, periodo_id: str, bloquear: bool = False) -> PeriodoCaptacion:
    periodo = repo.obtener_periodo(periodo_id, bloquear=bloquear)
    if periodo is None:
        raise NotFoundError("El período de captación no existe.")
    return periodo


def _exigir_borrador(periodo: PeriodoCaptacion) -> None:
    if not periodo.editable:
        raise ConflictError(
            f"El período está {periodo.estado.value}: su configuración ya no se puede modificar. "
            "Cree uno nuevo o cópielo.",
        )


def _obtener_puesto(repo: RepoPeriodosCaptacion, puesto_id: str, bloquear: bool = False) -> PuestoConvocado:
    puesto = repo.obtener_puesto(puesto_id, bloquear=bloquear)
    if puesto is None:
        raise NotFoundError("El puesto convocado no existe.")
    return puesto


# ------------------------------------------------------------------------------------------------ períodos
def crear_periodo(
    repo: RepoPeriodosCaptacion, *, nombre: str, descripcion: str, fecha_apertura: datetime, fecha_cierre: datetime,
    permite_alternativas: bool = False, permite_postulante_elegir: bool = False,
    exigir_cargo_principal: bool = True, max_alternativas: int = 0,
    bloques_ventana1: dict | None = None, actor: str = '',
) -> PeriodoCaptacion:
    nombre = _texto(nombre, "El nombre del período", maximo=MAX_NOMBRE)
    descripcion = _texto(descripcion, "La descripción", maximo=MAX_DESCRIPCION, obligatorio=False)
    _fechas(fecha_apertura, fecha_cierre)
    max_alternativas = 0 if not permite_alternativas else int(max_alternativas or 0)
    if permite_alternativas and not 1 <= max_alternativas <= MAX_ALTERNATIVAS:
        raise ValidationError(f"Indique entre 1 y {MAX_ALTERNATIVAS} alternativas.", campo='max_alternativas')
    with repo.transaccion():
        return repo.crear_periodo(PeriodoCaptacion(
            id='', nombre=nombre, descripcion=descripcion, fecha_apertura=fecha_apertura, fecha_cierre=fecha_cierre,
            permite_alternativas=permite_alternativas, permite_postulante_elegir=permite_postulante_elegir,
            exigir_cargo_principal=exigir_cargo_principal,
            max_alternativas=max_alternativas, bloques_ventana1=normalizar_bloques(bloques_ventana1),
            creado_por=actor,
        ))


def editar_periodo(repo: RepoPeriodosCaptacion, *, periodo_id: str, cambios: dict) -> PeriodoCaptacion:
    with repo.transaccion():
        periodo = _obtener(repo, periodo_id, bloquear=True)
        _exigir_borrador(periodo)
        permitidos = {
            'nombre', 'descripcion', 'fecha_apertura', 'fecha_cierre', 'permite_alternativas',
            'permite_postulante_elegir', 'exigir_cargo_principal', 'max_alternativas', 'bloques_ventana1',
        }
        if not cambios or set(cambios) - permitidos:
            raise ValidationError("Indique al menos un campo editable del período.")
        nombre = _texto(cambios.get('nombre', periodo.nombre), "El nombre del período", maximo=MAX_NOMBRE)
        descripcion = _texto(
            cambios.get('descripcion', periodo.descripcion), "La descripción", maximo=MAX_DESCRIPCION,
            obligatorio=False,
        )
        apertura = cambios.get('fecha_apertura', periodo.fecha_apertura)
        cierre = cambios.get('fecha_cierre', periodo.fecha_cierre)
        _fechas(apertura, cierre)
        permite = bool(cambios.get('permite_alternativas', periodo.permite_alternativas))
        maximo = 0 if not permite else int(cambios.get('max_alternativas', periodo.max_alternativas) or 0)
        if permite and not 1 <= maximo <= MAX_ALTERNATIVAS:
            raise ValidationError(f"Indique entre 1 y {MAX_ALTERNATIVAS} alternativas.", campo='max_alternativas')
        return repo.guardar_periodo(replace(
            periodo, nombre=nombre, descripcion=descripcion, fecha_apertura=apertura, fecha_cierre=cierre,
            permite_alternativas=permite,
            permite_postulante_elegir=bool(cambios.get('permite_postulante_elegir', periodo.permite_postulante_elegir)),
            exigir_cargo_principal=bool(cambios.get('exigir_cargo_principal', periodo.exigir_cargo_principal)),
            max_alternativas=maximo,
            bloques_ventana1=normalizar_bloques(cambios.get('bloques_ventana1', periodo.bloques_ventana1)),
        ))


def abrir_periodo(
    repo: RepoPeriodosCaptacion, *, periodo_id: str, actor: str, ahora: datetime,
) -> PeriodoCaptacion:
    with repo.transaccion():
        periodo = _obtener(repo, periodo_id, bloquear=True)
        if periodo.estado is EstadoPeriodo.ABIERTO:
            return periodo
        if periodo.estado is EstadoPeriodo.CERRADO:
            raise ConflictError("Un período cerrado no se reabre: copie su configuración a uno nuevo.")
        puestos = [p for p in repo.listar_puestos(periodo.id) if p.activo]
        if not puestos:
            raise ValidationError("Agregue al menos un cargo activo antes de abrir el período.", campo='puestos')
        requisitos = {p.id: repo.listar_requisitos(p.id) for p in puestos}
        documentos = [d for d in repo.listar_documentos(periodo.id) if d.activo]
        return repo.guardar_periodo(replace(
            periodo, estado=EstadoPeriodo.ABIERTO, abierto_por=actor,
            snapshot=snapshot_de(periodo, puestos, requisitos, documentos),
        ))


def cerrar_periodo(
    repo: RepoPeriodosCaptacion, *, periodo_id: str, actor: str, ahora: datetime,
) -> PeriodoCaptacion:
    with repo.transaccion():
        periodo = _obtener(repo, periodo_id, bloquear=True)
        if periodo.estado is EstadoPeriodo.CERRADO:
            return periodo
        if periodo.estado is EstadoPeriodo.BORRADOR:
            raise ConflictError("Un período en BORRADOR no se cierra: ábralo primero o elimínelo.")
        return repo.guardar_periodo(replace(
            periodo, estado=EstadoPeriodo.CERRADO, cerrado_por=actor, fecha_cierre_real=ahora,
        ))


def copiar_periodo(
    repo: RepoPeriodosCaptacion, *, periodo_id: str, nombre: str, fecha_apertura: datetime,
    fecha_cierre: datetime, actor: str = '',
) -> PeriodoCaptacion:
    _fechas(fecha_apertura, fecha_cierre)
    with repo.transaccion():
        origen = _obtener(repo, periodo_id, bloquear=True)
        puestos = repo.listar_puestos(origen.id)
        requisitos = {p.id: repo.listar_requisitos(p.id) for p in puestos}
        documentos = repo.listar_documentos(origen.id)
        nuevo = repo.crear_periodo(PeriodoCaptacion(
            id='', nombre=_texto(nombre or f'Copia de {origen.nombre}', "El nombre del período", maximo=MAX_NOMBRE),
            descripcion=origen.descripcion, fecha_apertura=fecha_apertura, fecha_cierre=fecha_cierre,
            permite_alternativas=origen.permite_alternativas,
            permite_postulante_elegir=origen.permite_postulante_elegir,
            exigir_cargo_principal=origen.exigir_cargo_principal,
            max_alternativas=origen.max_alternativas, bloques_ventana1=origen.bloques_ventana1,
            creado_por=actor,
        ))
        mapa: dict[str, str] = {}
        for p in puestos:
            copia = repo.crear_puesto(PuestoConvocado(
                id='', periodo_id=nuevo.id, titulo=p.titulo, codigo=p.codigo, cargo_id=p.cargo_id,
                cargo_especifico_id=p.cargo_especifico_id, tipo_nomina_id=p.tipo_nomina_id,
                direccion_general_id=p.direccion_general_id, direccion_linea_id=p.direccion_linea_id,
                coordinacion_id=p.coordinacion_id, dependencia_id=p.dependencia_id, plazas=p.plazas,
                ubicacion=p.ubicacion, modalidad=p.modalidad, activo=p.activo,
            ))
            mapa[p.id] = copia.id
            for r in requisitos.get(p.id, []):
                repo.crear_requisito(RequisitoCargo(
                    id='', puesto_id=copia.id, categoria=r.categoria, campo=r.campo, operador=r.operador,
                    valor=r.valor, descripcion=r.descripcion, justificacion=r.justificacion, orden=r.orden,
                    activo=r.activo,
                ))
        for d in documentos:
            repo.crear_documento(DocumentoRequerido(
                id='', periodo_id=nuevo.id, tipo=d.tipo, nombre=d.nombre,
                puesto_id=mapa.get(d.puesto_id) if d.puesto_id else None, obligatorio=d.obligatorio,
                etapa=d.etapa, formatos=d.formatos, tamano_max=d.tamano_max, activo=d.activo,
                requiere_juridica=d.requiere_juridica,
            ))
        return repo.obtener_periodo(nuevo.id)


# ------------------------------------------------------------------------------------------------ puestos
def crear_puesto(
    repo: RepoPeriodosCaptacion, *, periodo_id: str, titulo: str, codigo: str = '', cargo_id: int | None = None,
    cargo_especifico_id: int | None = None, tipo_nomina_id: int | None = None,
    direccion_general_id: int | None = None, direccion_linea_id: int | None = None,
    coordinacion_id: int | None = None, dependencia_id: int | None = None, plazas: int = 1,
    ubicacion: str = '', modalidad: str = '', activo: bool = True,
) -> PuestoConvocado:
    with repo.transaccion():
        periodo = _obtener(repo, periodo_id, bloquear=True)
        _exigir_borrador(periodo)
        plazas = int(plazas or 0)
        if not 1 <= plazas <= MAX_PLAZAS:
            raise ValidationError(f"Las plazas deben estar entre 1 y {MAX_PLAZAS}.", campo='plazas')
        return repo.crear_puesto(PuestoConvocado(
            id='', periodo_id=periodo.id, titulo=_texto(titulo, "El título del cargo", maximo=200),
            codigo=_texto(codigo, "El código", maximo=50, obligatorio=False), cargo_id=cargo_id,
            cargo_especifico_id=cargo_especifico_id, tipo_nomina_id=tipo_nomina_id,
            direccion_general_id=direccion_general_id, direccion_linea_id=direccion_linea_id,
            coordinacion_id=coordinacion_id, dependencia_id=dependencia_id, plazas=plazas,
            ubicacion=_texto(ubicacion, "La ubicación", maximo=200, obligatorio=False),
            modalidad=_texto(modalidad, "La modalidad", maximo=80, obligatorio=False), activo=activo,
        ))


def editar_puesto(repo: RepoPeriodosCaptacion, *, puesto_id: str, cambios: dict) -> PuestoConvocado:
    with repo.transaccion():
        puesto = _obtener_puesto(repo, puesto_id, bloquear=True)
        _exigir_borrador(_obtener(repo, puesto.periodo_id, bloquear=True))
        permitidos = {
            'titulo', 'codigo', 'cargo_id', 'cargo_especifico_id', 'tipo_nomina_id', 'direccion_general_id',
            'direccion_linea_id', 'coordinacion_id', 'dependencia_id', 'plazas', 'ubicacion', 'modalidad', 'activo',
        }
        if not cambios or set(cambios) - permitidos:
            raise ValidationError("Indique al menos un campo editable del cargo.")
        plazas = int(cambios.get('plazas', puesto.plazas) or 0)
        if not 1 <= plazas <= MAX_PLAZAS:
            raise ValidationError(f"Las plazas deben estar entre 1 y {MAX_PLAZAS}.", campo='plazas')
        return repo.guardar_puesto(replace(
            puesto,
            titulo=_texto(cambios.get('titulo', puesto.titulo), "El título del cargo", maximo=200),
            codigo=_texto(cambios.get('codigo', puesto.codigo), "El código", maximo=50, obligatorio=False),
            plazas=plazas,
            **{c: cambios[c] for c in permitidos - {'titulo', 'codigo', 'plazas'} if c in cambios},
        ))


def eliminar_puesto(repo: RepoPeriodosCaptacion, *, puesto_id: str) -> None:
    with repo.transaccion():
        puesto = _obtener_puesto(repo, puesto_id, bloquear=True)
        _exigir_borrador(_obtener(repo, puesto.periodo_id, bloquear=True))
        repo.eliminar_puesto(puesto.id)


# ------------------------------------------------------------------------------------------------ requisitos
def crear_requisito(
    repo: RepoPeriodosCaptacion, *, puesto_id: str, categoria: str, campo: str, operador: str, valor: str = '',
    descripcion: str = '', justificacion: str = '', orden: int = 0, activo: bool = True,
) -> RequisitoCargo:
    with repo.transaccion():
        puesto = _obtener_puesto(repo, puesto_id, bloquear=True)
        _exigir_borrador(_obtener(repo, puesto.periodo_id, bloquear=True))
        categoria = _categoria(categoria)
        justificacion = _texto(
            justificacion, "La justificación", maximo=1000,
            obligatorio=categoria in (CategoriaRequisito.LEGAL, CategoriaRequisito.INSTITUCIONAL),
        )
        return repo.crear_requisito(RequisitoCargo(
            id='', puesto_id=puesto.id, categoria=categoria,
            campo=_texto(campo, "El campo evaluado", maximo=80),
            operador=_texto(operador, "El operador", maximo=40),
            valor=_texto(valor, "El valor esperado", maximo=200, obligatorio=False),
            descripcion=_texto(descripcion, "La descripción", maximo=300),
            justificacion=justificacion, orden=int(orden or 0), activo=activo,
        ))


def editar_requisito(repo: RepoPeriodosCaptacion, *, requisito_id: str, cambios: dict) -> RequisitoCargo:
    with repo.transaccion():
        requisito = repo.obtener_requisito(requisito_id, bloquear=True)
        if requisito is None:
            raise NotFoundError("El requisito no existe.")
        puesto = _obtener_puesto(repo, requisito.puesto_id, bloquear=True)
        _exigir_borrador(_obtener(repo, puesto.periodo_id, bloquear=True))
        permitidos = {'categoria', 'campo', 'operador', 'valor', 'descripcion', 'justificacion', 'orden', 'activo'}
        if not cambios or set(cambios) - permitidos:
            raise ValidationError("Indique al menos un campo editable del requisito.")
        categoria = _categoria(cambios.get('categoria', requisito.categoria))
        justificacion = _texto(
            cambios.get('justificacion', requisito.justificacion), "La justificación", maximo=1000,
            obligatorio=categoria in (CategoriaRequisito.LEGAL, CategoriaRequisito.INSTITUCIONAL),
        )
        return repo.guardar_requisito(replace(
            requisito, categoria=categoria,
            campo=_texto(cambios.get('campo', requisito.campo), "El campo evaluado", maximo=80),
            operador=_texto(cambios.get('operador', requisito.operador), "El operador", maximo=40),
            valor=_texto(cambios.get('valor', requisito.valor), "El valor esperado", maximo=200, obligatorio=False),
            descripcion=_texto(cambios.get('descripcion', requisito.descripcion), "La descripción", maximo=300),
            justificacion=justificacion, orden=int(cambios.get('orden', requisito.orden) or 0),
            activo=bool(cambios.get('activo', requisito.activo)),
        ))


def eliminar_requisito(repo: RepoPeriodosCaptacion, *, requisito_id: str) -> None:
    with repo.transaccion():
        requisito = repo.obtener_requisito(requisito_id, bloquear=True)
        if requisito is None:
            raise NotFoundError("El requisito no existe.")
        puesto = _obtener_puesto(repo, requisito.puesto_id, bloquear=True)
        _exigir_borrador(_obtener(repo, puesto.periodo_id, bloquear=True))
        repo.eliminar_requisito(requisito.id)


def _categoria(valor) -> CategoriaRequisito:
    try:
        return valor if isinstance(valor, CategoriaRequisito) else CategoriaRequisito(str(valor))
    except ValueError as exc:
        raise ValidationError("La categoría del requisito no existe.", campo='categoria') from exc


# ------------------------------------------------------------------------------------------------ documentos
def crear_documento(
    repo: RepoPeriodosCaptacion, *, periodo_id: str, tipo: str, nombre: str, puesto_id: str | None = None,
    obligatorio: bool = False, etapa: str = EtapaDocumento.POSTULACION.value, formatos: str = 'PDF',
    tamano_max: int = 0, activo: bool = True, requiere_juridica: bool = False,
) -> DocumentoRequerido:
    with repo.transaccion():
        periodo = _obtener(repo, periodo_id, bloquear=True)
        _exigir_borrador(periodo)
        if puesto_id:
            puesto = _obtener_puesto(repo, puesto_id)
            if puesto.periodo_id != periodo.id:
                raise ValidationError("El cargo indicado no pertenece al período.", campo='puesto_id')
        return repo.crear_documento(DocumentoRequerido(
            id='', periodo_id=periodo.id, tipo=_texto(tipo, "El tipo de documento", maximo=60),
            nombre=_texto(nombre, "El nombre del documento", maximo=160), puesto_id=puesto_id,
            obligatorio=obligatorio, etapa=_etapa(etapa),
            formatos=_texto(formatos, "Los formatos", maximo=120, obligatorio=False),
            tamano_max=int(tamano_max or 0), activo=activo, requiere_juridica=bool(requiere_juridica),
        ))


def editar_documento(repo: RepoPeriodosCaptacion, *, documento_id: str, cambios: dict) -> DocumentoRequerido:
    with repo.transaccion():
        documento = repo.obtener_documento(documento_id, bloquear=True)
        if documento is None:
            raise NotFoundError("El documento requerido no existe.")
        _exigir_borrador(_obtener(repo, documento.periodo_id, bloquear=True))
        permitidos = {
            'tipo', 'nombre', 'puesto_id', 'obligatorio', 'etapa', 'formatos', 'tamano_max', 'activo',
            'requiere_juridica',
        }
        if not cambios or set(cambios) - permitidos:
            raise ValidationError("Indique al menos un campo editable del documento.")
        puesto_id = cambios.get('puesto_id', documento.puesto_id)
        if puesto_id:
            puesto = _obtener_puesto(repo, puesto_id)
            if puesto.periodo_id != documento.periodo_id:
                raise ValidationError("El cargo indicado no pertenece al período.", campo='puesto_id')
        return repo.guardar_documento(replace(
            documento, tipo=_texto(cambios.get('tipo', documento.tipo), "El tipo de documento", maximo=60),
            nombre=_texto(cambios.get('nombre', documento.nombre), "El nombre del documento", maximo=160),
            puesto_id=puesto_id, obligatorio=bool(cambios.get('obligatorio', documento.obligatorio)),
            etapa=_etapa(cambios.get('etapa', documento.etapa)),
            formatos=_texto(cambios.get('formatos', documento.formatos), "Los formatos", maximo=120, obligatorio=False),
            tamano_max=int(cambios.get('tamano_max', documento.tamano_max) or 0),
            activo=bool(cambios.get('activo', documento.activo)),
            requiere_juridica=bool(cambios.get('requiere_juridica', documento.requiere_juridica)),
        ))


def eliminar_documento(repo: RepoPeriodosCaptacion, *, documento_id: str) -> None:
    with repo.transaccion():
        documento = repo.obtener_documento(documento_id, bloquear=True)
        if documento is None:
            raise NotFoundError("El documento requerido no existe.")
        _exigir_borrador(_obtener(repo, documento.periodo_id, bloquear=True))
        repo.eliminar_documento(documento.id)


def _etapa(valor) -> EtapaDocumento:
    try:
        return valor if isinstance(valor, EtapaDocumento) else EtapaDocumento(str(valor))
    except ValueError as exc:
        raise ValidationError("La etapa del documento no existe.", campo='etapa') from exc


def cerrar_periodos_vencidos(repo: RepoPeriodosCaptacion, *, ahora: datetime) -> int:
    """Tarea periódica: cierra los períodos ABIERTOS cuya fecha de cierre ya pasó."""
    cerrados = 0
    for periodo in repo.listar_abiertos_vencidos(ahora):
        cerrar_periodo(repo, periodo_id=periodo.id, actor='', ahora=ahora)
        cerrados += 1
    return cerrados

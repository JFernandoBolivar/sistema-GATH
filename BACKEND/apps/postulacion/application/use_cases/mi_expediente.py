"""
Casos de uso del propio postulante sobre su expediente (D-4). Sin Django.

Zero-IDOR: el expediente y la cédula salen SIEMPRE de la sesión (token + credencial), nunca de la URL ni del cuerpo.
Ninguna de estas funciones recibe un id ajeno: solo el de la sesión, y además se comprueba que el expediente
pertenezca a esa cédula.
"""
from dataclasses import dataclass, field, replace
from datetime import date, datetime

from apps.postulacion.application.use_cases._comun import ahora_utc, obtener_expediente, texto_normalizado
from apps.postulacion.application.use_cases.transiciones import aplicar_transicion_expediente
from apps.postulacion.domain.entities.expediente import ExpedientePostulacion
from apps.postulacion.domain.entities.postulante import Postulante, TransicionRegistrada
from apps.postulacion.domain.errores import Ventana2Incompleta
from apps.postulacion.domain.ports.repos import CatalogosVentana2, DocumentosDelExpediente, RepoPostulacion
from apps.postulacion.domain.services.datos_ventana import (
    campos_obligatorios_faltantes,
    faltantes_bloques,
    validar_datos_ventana1,
)
from apps.postulacion.domain.services.datos_ventana2 import faltantes_ventana2
from apps.postulacion.domain.services.maquina_estados import Actor
from apps.postulacion.domain.value_objects.estados import EstadoExpediente
from core.domain.exceptions import ConflictError, NotFoundError, ValidationError
from core.domain.ports import LectorConfiguracion, Notificador
from core.domain.validacion_personas import validar_nombre, validar_telefono

E = EstadoExpediente

# Estados en que el postulante edita y qué ocurre al enviar (§4.2).
ESTADOS_EDITABLES = frozenset({E.EN_CAPTURA, E.EN_CORRECCION_DATOS, E.CONSOLIDANDO})
ENVIO_DESDE: dict[EstadoExpediente, EstadoExpediente] = {
    E.EN_CAPTURA: E.ENVIADO_CAPTACION,
    E.EN_CORRECCION_DATOS: E.ENVIADO_CAPTACION,
    E.CONSOLIDANDO: E.EN_REVISION_FINAL,
}


@dataclass(frozen=True)
class VistaMiExpediente:
    expediente: ExpedientePostulacion
    postulante: Postulante
    ultima_observacion: TransicionRegistrada | None
    campos_pendientes: list[str]
    faltantes_ventana2: list[dict] = field(default_factory=list)   # solo en la Ventana 2: `[{seccion, campo, mensaje}]`


def _propio(repo: RepoPostulacion, exp: ExpedientePostulacion, cedula: str) -> Postulante:
    postulante = repo.obtener_postulante(exp.postulante_id)
    if postulante is None or postulante.cedula != cedula:
        # No se distingue «no existe» de «es de otro»: nunca se confirma la existencia de un expediente ajeno.
        raise NotFoundError("El expediente de postulación no existe.")
    return postulante


def fecha_de(valor) -> date | None:
    try:
        return date.fromisoformat(valor) if valor else None
    except ValueError:
        return None


def faltantes_de(
    exp: ExpedientePostulacion, cedula: str, catalogos: CatalogosVentana2 | None, ahora: datetime,
    documentos: DocumentosDelExpediente | None = None,
) -> list[dict]:
    """
    Lo que impide enviar la Ventana 2: huecos del esquema, la foto, lo que no cuadra con los catálogos y (con `documentos`) los
    documentos de la Ventana 2 con campos obligatorios sin llenar o sin firmar (`seccion` = `documentos`).
    """
    faltan = faltantes_ventana2(exp.datos_ventana2, exp.tiene_foto)
    if catalogos is not None:
        errores = catalogos.errores(
            exp.datos_ventana2 or {}, cedula_titular=cedula, hoy=ahora.date(), completo=True,
            fecha_nacimiento_titular=fecha_de(exp.datos_ventana1.get('fecha_nacimiento')),
        )
        ya = {f['campo'] for f in faltan}
        faltan += [
            {'seccion': ruta.split('.')[0], 'campo': ruta, 'mensaje': mensaje}
            for ruta, mensaje in errores.items() if ruta not in ya
        ]
    if documentos is not None:
        faltan += documentos.faltantes(exp.id)
    return faltan


def consultar_mi_expediente(
    repo: RepoPostulacion, *, expediente_id: str, cedula: str, ahora: datetime | None = None,
    documentos: DocumentosDelExpediente | None = None,
) -> VistaMiExpediente:
    exp = obtener_expediente(repo, expediente_id)
    postulante = _propio(repo, exp, cedula)
    # La observación vigente es el motivo con que Captación devolvió el expediente al estado actual.
    ultima = next(
        (t for t in reversed(repo.listar_transiciones(exp.id))
         if t.estado_destino == exp.estado.value and t.actor_tipo != 'POSTULANTE' and t.motivo),
        None,
    )
    pendientes = campos_obligatorios_faltantes(exp.datos_ventana1) if exp.ventana == 1 else []
    faltan2: list[dict] = []
    if exp.ventana == 2:
        faltan2 = faltantes_ventana2(exp.datos_ventana2, exp.tiene_foto)
        if documentos is not None and exp.estado == E.CONSOLIDANDO:
            faltan2 += documentos.faltantes(exp.id)
        pendientes = [f['campo'] for f in faltan2]
    return VistaMiExpediente(exp, postulante, ultima, pendientes, faltan2)


def guardar_borrador(
    repo: RepoPostulacion, config: LectorConfiguracion, *, expediente_id: str, cedula: str, nombres: str,
    apellidos: str, correo: str | None = None, telefono_movil: str | None = None, datos_ventana1: dict | None = None,
    ahora: datetime | None = None,
) -> tuple[Postulante, ExpedientePostulacion]:
    """
    Guarda los datos básicos del postulante y, si se envían, REEMPLAZA `datos_ventana1` (omitido = sin cambios).
    `correo` y `telefono_movil` omitidos (None) conservan lo guardado: antes un borrador sin esos campos borraba
    el correo que Captación registró al dar de alta, y el postulante dejaba de recibir los avisos por correo.
    En EN_CAPTURA y CONSOLIDANDO pasa por la autotransición de la máquina (valida la ventana vigente; sin asiento
    de historial). EN_CORRECCION_DATOS no tiene autotransición en §4.2: allí se exige la ventana vigente aquí mismo.
    """
    ahora = ahora or ahora_utc()
    try:
        nombres = validar_nombre(texto_normalizado(nombres, "Los nombres", maximo=150), edicion=True, etiqueta="Los nombres")
        apellidos = validar_nombre(
            texto_normalizado(apellidos, "Los apellidos", maximo=150), edicion=True, etiqueta="Los apellidos",
        )
        telefono = (
            None if telefono_movil is None
            else validar_telefono(telefono_movil, tipo='movil', etiqueta="El teléfono") or ''
        )
    except ValueError as e:
        raise ValidationError(str(e)) from e
    correo = None if correo is None else texto_normalizado(correo, "El correo", maximo=254, obligatorio=False)
    datos = validar_datos_ventana1(datos_ventana1, ahora.date()) if datos_ventana1 is not None else None

    with repo.transaccion():
        exp = obtener_expediente(repo, expediente_id, bloquear=True)
        postulante = _propio(repo, exp, cedula)
        if exp.estado not in ESTADOS_EDITABLES:
            raise ConflictError(f"El expediente está en {exp.estado.value} y no admite cambios del postulante.")
        if datos is not None and exp.ventana != 1:
            raise ValidationError(
                "La Ventana 2 usa su propio formulario (ventana2/): aquí solo se actualizan los datos básicos.",
                campo='datos_ventana1',
            )
        if exp.estado == E.EN_CORRECCION_DATOS:
            if exp.ventana_vence_el is None or ahora > exp.ventana_vence_el:
                raise ConflictError("La ventana de acceso del postulante venció o no está vigente.")
        else:
            exp, _ = aplicar_transicion_expediente(
                repo, config, expediente_id=exp.id, destino=exp.estado, actor=Actor.postulante(cedula), ahora=ahora,
            )
        if datos is not None:
            # Compatibilidad: los expedientes anteriores guardaban el contacto de emergencia y la dirección en la
            # Ventana 1. La captura nueva vive en la Ventana 2; al reemplazar la V1 se conservan esos datos legados
            # para no perderlos en los expedientes que ya estaban en curso.
            for clave in ('contacto_emergencia', 'direccion_habitacion'):
                if clave not in datos:
                    legado = (exp.datos_ventana1 or {}).get(clave)
                    if legado:
                        datos = {**datos, clave: legado}
            exp = repo.guardar_expediente(replace(exp, datos_ventana1=datos))
        postulante = repo.guardar_postulante(replace(
            postulante, nombres=nombres, apellidos=apellidos,
            correo=postulante.correo if correo is None else correo,
            telefono_movil=postulante.telefono_movil if telefono is None else telefono,
        ))
    return postulante, exp


def enviar_expediente(
    repo: RepoPostulacion, config: LectorConfiguracion, *, expediente_id: str, cedula: str,
    ahora: datetime | None = None, notificador: Notificador | None = None, catalogos: CatalogosVentana2 | None = None,
    documentos: DocumentosDelExpediente | None = None,
) -> ExpedientePostulacion:
    """
    EN_CAPTURA|EN_CORRECCION_DATOS -> ENVIADO_CAPTACION o CONSOLIDANDO -> EN_REVISION_FINAL, con historial.

    Ventana 2: exige el formulario completo y la foto; si falta algo lanza `Ventana2Incompleta` (400
    `VENTANA2_INCOMPLETA` con la lista de faltantes). Al enviar la credencial queda suspendida y las sesiones se cierran (igual
    que la Ventana 1); se revoca definitivamente al contratar o al cerrarse el expediente.
    """
    ahora = ahora or ahora_utc()
    with repo.transaccion():
        exp = obtener_expediente(repo, expediente_id, bloquear=True)
        _propio(repo, exp, cedula)
        destino = ENVIO_DESDE.get(exp.estado)
        if destino is None:
            raise ConflictError(f"El expediente está en {exp.estado.value} y no puede enviarse.")
        if exp.ventana == 1:
            faltan = campos_obligatorios_faltantes(exp.datos_ventana1)
            if faltan:
                raise ValidationError(
                    f"Complete los datos obligatorios antes de enviar: {', '.join(faltan)}.", campo='datos_ventana1',
                )
            faltan_bloques = faltantes_bloques(exp.datos_ventana1, exp.bloques_ventana1)
            if faltan_bloques:
                raise ValidationError(
                    f"Complete los bloques obligatorios antes de enviar: {', '.join(faltan_bloques)}.",
                    campo='datos_ventana1',
                )
        if exp.ventana == 2:
            faltan = faltantes_de(exp, cedula, catalogos, ahora, documentos)
            if faltan:
                raise Ventana2Incompleta(faltan)
        guardado, _ = aplicar_transicion_expediente(
            repo, config, expediente_id=exp.id, destino=destino, actor=Actor.postulante(cedula),
            datos_extra={'origen': 'postulante'}, ahora=ahora, notificador=notificador,
        )
    return guardado

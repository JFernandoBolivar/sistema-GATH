# PLAN — Solicitudes de Actualización de Datos Personales + Centro de Notificaciones

> **Estado:** plan final pendiente de autorización de implementación. No se ha escrito código, migraciones ni commits.
> **Fecha:** 2026-10-27 · **Rama:** `feature/arquitectura-onion`
> **Arquitectura:** Onion + Feature-Based + Scream (skill `BACKEND/.claude/skills/arquitectura-onion-feature-scream`, reglas B1–B26, D-09 Repository obligatorio).

## Decisiones del usuario ya incorporadas

1. **Notificaciones:** centro de notificaciones completo (campana + tabla persistente leída/no leída) **más** correo SMTP en transiciones clave. Pieza transversal y reutilizable por otros módulos.
2. **Alcance:** todo el expediente (campos básicos, vivienda, salud, perfil físico, formación, contactos de emergencia, antecedentes) y familiares.
3. **Quitar familiar:** pasa por las 2 etapas; al aprobar se hace borrado real.
4. **Migración:** autorizada, aplicándola primero en una copia aislada.
5. **Rechazo en etapa 2:** vuelve a `HABILITADA` (el trabajador corrige y reintenta), no cierra el caso.
6. **Documentos de soporte:** no obligatorios en esta versión.
7. **Cancelación:** el trabajador puede cancelar una solicitud abierta.
8. **RRHH:** roles Analista y Administrador. El recepcionista no tiene acceso a la bandeja.

---

## 0. Diagnóstico del estado actual

| Hallazgo | Detalle | Impacto en el plan |
|---|---|---|
| Mi Expediente es solo lectura | `GET /api/v1/autogestion/mi-expediente/` usa solo `request.user.cedula_id` (Zero-IDOR). La única acción es "Solicitar Carnet" | Hay que añadir el flujo de solicitud |
| `mi-expediente-view.tsx` tiene 1309 líneas | El tope es 400 (B13). Contiene la sección de carnet, que toca el worker de CarnetDesigner | Solo se montan componentes externos ahí, con commits pequeños |
| No hay sistema de notificaciones | 0 resultados en todas las apps | Se construye `apps.notificaciones` |
| Celery no está en marcha | RabbitMQ está en `compose.yml`, pero no hay app de Celery ni ningún `@shared_task`. El correo de recuperar contraseña se envía en la misma petición | Correo enviado tras confirmar la transacción, sin tumbar la operación si falla (ver decisión 1) |
| Permiso `autogestion.actualizar_propio` sembrado y sin uso | "Actualizar datos personales propios", ya asignado al rol de autogestión | Se reutiliza para los endpoints del trabajador |
| Validaciones de negocio en serializers | `EmpleadoActualizarSerializer` (`personal/infrastructure/serializers`) y `RegistrarFamiliarInputSerializer` (`familiares/presentation/serializers`). Los casos de uso solo delegan al repo | El adaptador reutiliza serializers **y** casos de uso; no se duplica lógica |
| Eliminar un familiar lo borra de verdad | `obj.delete()` sobre la tabla legada `RAC_employeefamily` | Por eso las 2 etapas de aprobación |
| Regla B16 (import-linter) | Solo `infrastructure` puede cruzar entre módulos. Hoy hay 12 de 70 contratos rotos (p. ej. `obtener_mi_expediente` importa de personal y familiares) | Las apps nuevas nacen con sus contratos en verde |
| Precedente de tabla nueva | `apps.puntocuenta`: UUIDv7, `empleado_cedula` texto, ids enteros planos, sin FKs a tablas legadas | Mismo patrón |
| `UnitOfWork` declarado y sin implementar | `core/domain/ports.py` | Se implementa `UnitOfWorkDjango` en `core/infrastructure` |
| Registro de proveedores en core | `core/infrastructure/providers.py` (`registrar_resolutor_permisos` / `obtener_resolutor_permisos`) | Mismo patrón para el `Notificador` |
| `CuentaModel` | Clave entera, `USERNAME_FIELD = 'cedula'`. No hay forma de listar las cuentas que tienen un permiso | Nuevo método `cuentas_con_permiso(codigo)` |
| Diálogos de edición de personal | `modules/personal/ui/dialogs/*` llaman directamente a `actualizarEmpleadoAction` | Hay que poder inyectarles otra función de guardado (ver 5.3) |
| Componentes de familiares | `familiar-campos`, `familiar-perfil-salud`, `familiar-perfil-fisico`, `familiar-formacion-academica` | Se reutilizan tal cual |
| Frontend sin regla de lint entre módulos | Hoy ningún módulo importa de `modules/personal` | Ver decisión sobre reutilizar diálogos |

---

## 1. Arquitectura: dos apps nuevas unidas solo por `core`

```
core/domain/ports.py              + Notificador (puerto) · UnitOfWork (ya existe, sin implementar)
core/infrastructure/providers.py  + registrar_notificador() / obtener_notificador()
core/infrastructure/              + UnitOfWorkDjango (transaction.atomic)

apps/notificaciones/  ← transversal y reutilizable; no sabe que existen las solicitudes
apps/solicitudes/     ← depende solo del puerto Notificador de core, nunca de apps.notificaciones
```

- `apps.notificaciones` registra su implementación del notificador al arrancar (`AppConfig.ready()`).
- Cualquier módulo futuro (cargos, movimientos, carnet) podrá notificar igual, recibiendo el puerto por inyección y sin cruzar módulos (B16).
- Ambas apps llevan sus contratos de import-linter desde el primer commit.

**Por qué una app nueva `apps.solicitudes` y no extender autogestión:** tiene su propia tabla, su propio ciclo de estados y dos actores (trabajador y RRHH); la bandeja de RRHH no es autoservicio. Autogestión ya arrastra deuda B16 y contiene el censo, que otro worker está tocando.

**Por qué no meter las notificaciones en `core`:** `core` es el kernel y no debe tener tablas ni endpoints de negocio.

---

## 2. Centro de notificaciones

### 2.1 Entidad `Notificacion` (tabla `notificaciones_notificacion`)

| Campo | Tipo | Uso |
|---|---|---|
| `id` | UUIDv7 | |
| `destinatario_cuenta_id` | int, con índice | Una fila por destinatario, para que cada uno tenga su leída/no leída |
| `tipo` | texto, p. ej. `solicitudes.habilitada` | Código abierto `modulo.evento`. Cada módulo define los suyos; no hay un enum central |
| `titulo` | texto corto | Lo que se ve en la campana |
| `mensaje` | texto | Detalle |
| `entidad_tipo`, `entidad_id` | texto | Referencia genérica (p. ej. `solicitud_actualizacion` + UUID). Texto para admitir ids enteros o UUID |
| `url` | texto, opcional | Ruta del frontend a la que lleva el clic |
| `leida`, `fecha_lectura` | booleano, fecha | |
| `estado_correo` | `NO_APLICA` · `PENDIENTE` · `ENVIADO` · `FALLIDO` | Hace visibles los correos fallidos y permite reintentarlos después |
| `created_at` | fecha | |

- Índice compuesto: (`destinatario_cuenta_id`, `leida`, `created_at`).
- Sin FKs a tablas legadas.

### 2.2 Puerto `Notificador` (en `core.domain`)

```python
notificar(destino: DestinoNotificacion, tipo, titulo, mensaje,
          entidad_tipo=None, entidad_id=None, url=None, enviar_correo=False) -> None
# DestinoNotificacion = PorCedula(cedula) | PorPermiso(codigo)
```

- `PorPermiso("solicitudes.resolver")` crea una notificación por cada cuenta que tenga ese permiso.
- El puerto `ResolutorPermisos` de `core` gana `cuentas_con_permiso(codigo)`, implementado en `identidad` respetando rol y permisos individuales.

### 2.3 Endpoints (`/api/v1/notificaciones/`)

Requieren autenticación y siempre filtran por la cuenta de la sesión; no necesitan código de permiso.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `?solo_no_leidas=&page=` | Lista paginada |
| GET | `conteo-no-leidas/` | Número para el badge |
| POST | `<id>/leer/` | Marca una como leída |
| POST | `leer-todas/` | Marca todas como leídas |

- **Correo:** plantilla HTML institucional con el estilo de `recuperacion_email.py`. Se envía tras confirmar la transacción (`transaction.on_commit`). Si falla, `estado_correo = FALLIDO` y se registra en el log, sin deshacer la operación. Si el destinatario no tiene correo, solo recibe la campana.
- **Actualización en el navegador:** la campana consulta el conteo cada 60 s y al volver a la pestaña. Sin websockets (no hay infraestructura y sería especulativo).

---

## 3. Solicitudes: entidades definitivas

### 3.1 `SolicitudActualizacion` (tabla `solicitudes_solicitud_actualizacion`)

| Campo | Notas |
|---|---|
| `id` | UUIDv7 |
| `empleado_cedula` | Con índice |
| `tipo_entidad` | `EMPLEADO` · `FAMILIAR` |
| `accion` | `MODIFICAR` · `AGREGAR` · `ELIMINAR` |
| `objetivo` | Clave del catálogo (3.4): un campo (`nombres`) o una sección (`datos_vivienda`). Vacío en AGREGAR y ELIMINAR |
| `familiar_id` | Para MODIFICAR o ELIMINAR un familiar |
| `justificacion` | Obligatoria, no vacía |
| `valor_propuesto` | JSON; vacío hasta la etapa 2 |
| `valor_anterior` | JSON con la foto del dato al enviar el valor ("antes → después") |
| `estado` | Con índice |
| `ultimo_motivo_rechazo` | |
| `intentos_valor` | Cuenta los reenvíos tras un rechazo en la etapa 2 |
| `created_at`, `updated_at` | |

### 3.2 `HistorialSolicitud` (tabla `solicitudes_historial_solicitud`)

Como un rechazo en la etapa 2 devuelve la solicitud a `HABILITADA`, con un solo campo de motivo se perdería lo anterior. El historial guarda cada transición:

`solicitud_id` (FK a la tabla de solicitudes, también nueva) · `estado_desde` · `estado_hasta` · `actor_cuenta_id` · `comentario` (motivo o justificación) · foto de `valor_propuesto` · `fecha`.

Es la línea de tiempo que ven RRHH y el trabajador, y sustituye a los campos de fecha por etapa.

### 3.3 Máquina de estados

```
SOLICITADA ──RRHH aprueba──▶ HABILITADA ──trabajador envía valor──▶ PENDIENTE_VALIDACION ──RRHH aprueba──▶ APROBADA (se aplica)
    │                           ▲                                        │
    └─RRHH rechaza─▶ RECHAZADA  └──────── RRHH rechaza valor (motivo) ───┘

SOLICITADA | HABILITADA | PENDIENTE_VALIDACION ──trabajador cancela──▶ CANCELADA
```

- Estados finales: `RECHAZADA`, `APROBADA`, `CANCELADA`.
- La etapa 1 va **sin valor propuesto**; el valor llega en la etapa 2.
- Las transiciones son métodos de la entidad, que es inmutable (`frozen`).
- Si RRHH intenta resolver una solicitud que el trabajador acaba de cancelar, recibe un 409.

**Reglas de negocio** (todas con tests en memoria):

1. Solo se pueden pedir objetivos del catálogo (3.4).
2. No puede haber dos solicitudes abiertas sobre el mismo objetivo (misma cédula, tipo de entidad, acción, objetivo y familiar). Si ocurre: 409.
3. Anti-IDOR: la cédula sale siempre de la sesión; el familiar tiene que pertenecer al trabajador; la etapa 2 solo la hace el dueño mientras está `HABILITADA`.
4. Separación de funciones: un analista de RRHH no puede resolver una solicitud propia.
5. Rechazar (en cualquier etapa) exige motivo.
6. El valor se valida al enviarlo (RRHH solo ve valores válidos) y otra vez al aprobarlo (el expediente pudo cambiar, p. ej. ya hay otro heredero).
7. Si al aprobar el dato real ya no coincide con `valor_anterior` (alguien lo cambió por otra vía), la aprobación responde 409 y RRHH debe rechazar con motivo para que el trabajador reenvíe. Nunca se pisa un cambio sin que nadie lo vea.

**Transacción:** aplicar el cambio, cambiar el estado, escribir el historial y crear las notificaciones ocurre todo junto o nada (`UnitOfWorkDjango`). El correo sale solo después de confirmar.

### 3.4 Catálogo de lo que se puede pedir

**Empleado (MODIFICAR)**

| Objetivo | Tipo | Validación |
|---|---|---|
| `nombres`, `apellidos`, `fecha_nacimiento`, `sexo_id`, `estado_civil_id`, `nacionalidad_id`, `correo`, `telefono_movil`, `telefono_habitacion`, `carnet_patria` | campo individual | `EmpleadoActualizarSerializer` parcial, limitado a esa clave |
| `datos_vivienda` | sección (objeto) | Serializer de vivienda |
| `perfil_salud` | sección (objeto) | Serializer de perfil de salud |
| `perfil_fisico` | sección (objeto) | Serializer de perfil físico |
| `formacion_academica` | sección (lista) | Serializer de formación académica |
| `formacion_complementaria` | sección (lista) | Serializer de formación complementaria |
| `contacto_emergencia` | sección (lista) | Serializer de contactos de emergencia |
| `antecedentes` | sección (lista: antecedentes de servicio en la APN) | Serializer de antecedentes |

Quedan fuera: la cédula (no se puede modificar); contrato, asignaciones y encargadurías (datos laborales que gestiona RRHH); la foto (requiere subir archivo y en esta versión no hay adjuntos).

**Familiar**

| Acción | Objetivo | Valor en la etapa 2 |
|---|---|---|
| AGREGAR | — | Familiar completo (datos básicos y, opcionalmente, salud, perfil físico y formación) |
| ELIMINAR | — | Sin valor: solo confirmación. Al aprobar se borra de verdad |
| MODIFICAR | campo individual: `primer_nombre`, `segundo_nombre`, `primer_apellido`, `segundo_apellido`, `cedula_familiar`, `fecha_nacimiento`, `parentesco_id`, `sexo_id`, `heredero`, `mismo_ente`, `observaciones` | El campo |
| MODIFICAR | sección: `perfil_salud`, `perfil_fisico`, `formacion_academica` | La sección |

La validación del familiar reutiliza `RegistrarFamiliarInputSerializer` (cédula sintética de hijos menores de 9, cédulas no duplicadas, heredero único).

**Aplicación:** el adaptador `apps/solicitudes/infrastructure/adaptadores/expediente_orm.py` implementa el puerto `ExpedienteDestino` (leer valor actual, validar, aplicar) llamando a los casos de uso existentes `actualizar_empleado`, `registrar_familiar`, `actualizar_familiar` y `eliminar_familiar`.

**Puertos del módulo:** `RepoSolicitudes`, `ExpedienteDestino`, y los de `core` `Notificador` y `UnitOfWork`.

---

## 4. Endpoints definitivos (`/api/v1/solicitudes/`)

### 4.1 Trabajador

Permiso `autogestion.actualizar_propio` (ya existe). La cédula sale siempre de la sesión.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `catalogo/` | Lo que se puede pedir y los familiares del trabajador. El backend es la única fuente del catálogo |
| POST | `mis-solicitudes/` | Crea la solicitud (objetivo y justificación) |
| GET | `mis-solicitudes/?estado=` | Lista las propias |
| GET | `mis-solicitudes/<id>/` | Detalle con historial y valor actual |
| PUT | `mis-solicitudes/<id>/valor/` | Etapa 2: envía o reenvía el valor |
| POST | `mis-solicitudes/<id>/cancelar/` | Cancela |

### 4.2 RRHH

Permisos nuevos `solicitudes.ver` y `solicitudes.resolver`, para Analista y Administrador.

| Método | Ruta | Permiso | Qué hace |
|---|---|---|---|
| GET | `bandeja/?estado=&cedula=&tipo_entidad=&page=` | ver | Lista filtrable |
| GET | `bandeja/resumen/` | ver | Conteo por estado para las pestañas |
| GET | `bandeja/<id>/` | ver | Detalle con "antes → después" e historial |
| POST | `bandeja/<id>/resolver/` `{aprobar, motivo}` | resolver | La etapa se deduce del estado. Rechazar exige motivo |

### 4.3 Notificaciones disparadas

| Evento | Destinatario | Campana | Correo |
|---|---|---|---|
| Nueva solicitud | RRHH (por permiso) | ✅ | ❌ |
| Etapa 1 aprobada (habilitada) | Trabajador | ✅ | ✅ |
| Etapa 1 rechazada | Trabajador | ✅ | ✅ |
| Valor enviado o reenviado | RRHH | ✅ | ❌ |
| Valor rechazado (vuelve a habilitada) | Trabajador | ✅ | ✅ |
| Aprobada y aplicada | Trabajador | ✅ | ✅ |
| Cancelada por el trabajador | RRHH | ✅ | ❌ |

---

## 5. Frontend

### 5.1 `modules/notificaciones`

- Capas domain, application e infrastructure, con 4 server actions.
- Campana con badge en el encabezado de la app y en el de autogestión.
- Al pulsarla se abre un panel lateral con la lista paginada, "marcar todas como leídas" y clic para navegar a la `url`.
- Panel y no página porque `proxy.ts` limita a los usuarios de autogestión a `/autogestion*`; así funciona igual para todos sin tocar el proxy.

### 5.2 `modules/solicitudes`: parte del trabajador (en Mi Expediente)

- En `mi-expediente-view.tsx` solo se montan dos cosas: el botón "Solicitar actualización" y la pestaña "Mis solicitudes". Antes de tocar el archivo se revisa `git log --oneline -5` y se comitea enseguida.
- **Asistente para solicitar:**
  - Paso 1, qué cambiar: datos propios o un familiar; después el campo o la sección (o agregar o quitar un familiar).
  - Paso 2, justificación obligatoria.
- **Mis solicitudes:** tabla con badge de estado y aviso "Acción requerida" en las `HABILITADA`. El detalle muestra la línea de tiempo, el último motivo de rechazo y los botones "Actualizar valor" (si está habilitada) y "Cancelar" (si está abierta).

### 5.3 Etapa 2: un formulario por sección

Todos vienen precargados con el valor actual. Tras un rechazo, se precargan con lo último que propuso el trabajador y muestran el motivo.

| Objetivo | Formulario | Origen |
|---|---|---|
| Campos individuales del empleado (10) | `CampoUnicoForm`: un solo control según el tipo (texto, fecha, correo, teléfono o selector de catálogo) | **Nuevo** componente genérico con descriptores por campo |
| `datos_vivienda` | Diálogo de vivienda | `FormDwellingUpdateDialog` |
| `perfil_salud` | Diálogo de salud | `FormHealthProfileUpdateDialog` |
| `perfil_fisico` | Diálogo de perfil físico | `FormPhysicalProfileUpdateDialog` |
| `formacion_academica` | Lista editable de títulos | `FormAcademicTrainingUpdateDialog` |
| `formacion_complementaria` | Lista editable de cursos | `FormSupplementaryTrainingUpdateDialog` |
| `contacto_emergencia` | Lista editable de contactos | `FormEmergencyContactsUpdateDialog` |
| `antecedentes` | Lista editable de antecedentes | `FormBackgroundUpdateDialog` |
| Agregar familiar | Formulario completo de familiar | `familiar-form-dialog` y `familiar-campos` |
| Campo individual de un familiar | `CampoUnicoForm` con descriptores de familiar | Nuevo (mismo componente) |
| Salud, perfil físico o formación de un familiar | La sección correspondiente | `familiar-perfil-salud`, `familiar-perfil-fisico`, `familiar-formacion-academica` |
| Quitar familiar | Tarjeta con los datos del familiar y botón "Confirmar solicitud de eliminación" | Nuevo, pequeño |

**Reutilización de los diálogos de personal (recomendada):** añadir a cada diálogo un parámetro opcional `guardar(payload)`. Si no se pasa, sigue usando `actualizarEmpleadoAction` y el comportamiento actual no cambia. Desde solicitudes se pasa `enviarValorSolicitudAction` y el diálogo se limita a la sección de la solicitud. Son cambios de pocas líneas en 7 archivos de `modules/personal/ui/dialogs/`, más la comprobación de `familiar-form-dialog`.

Alternativas descartadas:
- Copiar los formularios a solicitudes: unas 2.800 líneas duplicadas.
- Mover los formularios a `shared/`: más limpio según la skill, pero mueve muchos archivos y aumenta el riesgo de choques con otros workers.

### 5.4 Bandeja de RRHH: `/personal/solicitudes`

- Entrada "Solicitudes" en la barra lateral de personal, con contador de pendientes, visible solo con `solicitudes.ver`.
- Pestañas: Por habilitar (`SOLICITADA`) · Por validar (`PENDIENTE_VALIDACION`) · Habilitadas · Cerradas.
- Tabla con filtros por cédula y tipo de entidad.
- **Panel de detalle:**
  - Datos del trabajador y justificación.
  - Comparador genérico "antes → después": resalta las claves cambiadas en objetos y las filas añadidas o quitadas en listas.
  - Línea de tiempo del historial.
  - Botones Aprobar y Rechazar (rechazar pide motivo). Solo aparecen con `solicitudes.resolver`.

---

## 6. Migraciones (autorizadas)

| Migración | SQL esperado |
|---|---|
| `notificaciones/0001` | 1 `CREATE TABLE` y sus índices |
| `solicitudes/0001` | 2 `CREATE TABLE` (la FK es solo entre estas dos tablas nuevas) y sus índices |
| `solicitudes/0002` | Migración de datos que ejecuta `seed_permisos` (idempotente) para crear `solicitudes.ver` y `solicitudes.resolver` y asignarlos a Analista y Administrador. Va en `solicitudes` para no chocar con la numeración de migraciones de `identidad` |

Ninguna toca tablas existentes ni legadas.

**Procedimiento:**
1. Revisar el SQL con `sqlmigrate`.
2. Revisar `showmigrations` para no arrastrar migraciones pendientes de otros workers.
3. Aplicar en una copia aislada (base temporal restaurada de la real) y verificar.
4. Aplicar en la real solo con `migrate notificaciones` y `migrate solicitudes`.
5. Para deshacer: `migrate <app> zero`, que solo borra las tablas nuevas.

---

## 7. Decisiones menores pendientes (con recomendación)

Si el usuario no indica otra cosa, se aplica la recomendación de cada una.

| # | Decisión | Recomendación | Motivo |
|---|---|---|---|
| 1 | Envío de correo sin Celery | **Envío síncrono tras confirmar la transacción**, sin tumbar la operación si el SMTP falla (`estado_correo = FALLIDO` y log) | Celery no está en marcha; montarlo (worker, app, configuración) es un proyecto aparte. Añade de 1 a 3 s de latencia SMTP a la acción. El puerto `Notificador` permite cambiar a Celery después sin tocar las solicitudes |
| 2 | Campos básicos uno por uno o como sección "Datos básicos" | **Uno por uno** | Es literal al requisito "habilitado para ese campo y solo ese". Como sección habría menos solicitudes, pero RRHH habilitaría más de lo pedido |
| 3 | Qué transiciones mandan correo | **La tabla de 4.3**: correo solo al trabajador (habilitada, rechazada, valor rechazado, aprobada); RRHH solo campana | Evita inundar de correo a todos los analistas por cada solicitud |
| 6 | Ubicación de `RegistrarFamiliarInputSerializer` | **Moverlo a `familiares/infrastructure/serializers`** y dejar el nombre antiguo funcionando (re-export desde `presentation`) | Así el adaptador de solicitudes no importa una capa de presentación ajena. Es un commit pequeño y compatible hacia atrás |

---

## 8. Riesgos

1. **Secciones en forma de lista:** hay que verificar sección por sección si el repo de personal **reemplaza** la lista completa o solo **añade/actualiza** entradas (`_replace_contacto_emergencia` reemplaza; `_upsert_academico` y otros parecen solo actualizar). Si solo actualiza, el trabajador no podría quitar un título o contacto vía solicitud sin un ajuste pequeño en el repo. Se avisará antes de tocarlo.
2. **Permisos en la sesión:** si se cargan al iniciar sesión, RRHH tendrá que cerrar sesión y volver a entrar tras el despliegue para ver la bandeja.
3. **Latencia SMTP** en las acciones de RRHH mientras no haya Celery (decisión 1).
4. **Choques con otros workers:** `mi-expediente-view.tsx` (sección carnet, worker de CarnetDesigner), `seed_permisos.py` y los diálogos de personal son compartidos. Commits pequeños y `git log --oneline -5` antes de tocarlos.
5. **Fan-out a RRHH:** cada notificación a RRHH crea una fila por cuenta con el permiso. Con pocos analistas no es problema; se revisaría si crecieran mucho.
6. **Datos desactualizados entre etapa 2 y aprobación:** mitigado con la regla 7 de 3.3 (409 si el dato cambió).
7. **Borrado real de familiares:** irreversible; mitigado con las 2 etapas de aprobación y el historial.
8. **Deuda de arquitectura existente:** 12 contratos de import-linter rotos. Esta funcionalidad no los arregla, pero tampoco añade nuevos.

---

## 9. Estimación

| Bloque | Piezas aprox. |
|---|---|
| Backend `core` (puerto `Notificador`, registro, `UnitOfWorkDjango`) e `identidad` (`cuentas_con_permiso`) | 5 |
| Backend notificaciones (dominio, aplicación, modelo y migración, repo, mapper, notificador, correo, 4 vistas, urls) | 16 |
| Backend solicitudes (máquina de estados, catálogo, 2 puertos propios, 9 casos de uso, 2 modelos, 2 migraciones, repo, mapper, adaptador por sección, 10 vistas, serializers, permisos, contratos) | 32 |
| Tests backend (casos de uso en memoria, máquina de estados, API, adaptador por sección contra BD) | 12 archivos |
| Frontend notificaciones (capas, campana, panel, montaje en 2 encabezados) | 8 |
| Frontend solicitudes (capas, asistente, lista, detalle, router de etapa 2, `CampoUnicoForm`, confirmación de eliminar) | 14 |
| Frontend: parámetro `guardar` en 7 diálogos de personal y 1 de familiares | 8 modificaciones |
| Frontend bandeja de RRHH (página, pestañas, tabla, detalle, comparador, diálogo de resolución, entrada en el menú) | 8 |
| Tests frontend (vitest y 3 E2E: modificar un campo, agregar un familiar, rechazo en etapa 2 y reintento) | 8 |
| **Total** | **≈ 110 piezas en 15 commits** |

### Orden de los 15 commits

Tests antes de cada commit. ★ = punto de reporte de avance.

| # | Commit |
|---|---|
| 1 | `core`: puerto `Notificador`, registro de proveedor y `UnitOfWorkDjango` |
| 2 | Dominio y aplicación de notificaciones, con tests en memoria |
| 3 | Infraestructura de notificaciones (migración probada en copia aislada), correo y `cuentas_con_permiso` |
| 4 | Endpoints de notificaciones y tests de API ★ |
| 5 | Dominio de solicitudes: máquina de estados y catálogo |
| 6 | Casos de uso de solicitudes con tests en memoria |
| 7 | Mover `RegistrarFamiliarInputSerializer` a infraestructura con re-export |
| 8 | Modelos, migraciones y repo de solicitudes |
| 9 | Adaptador de expediente por sección y tests contra la BD ★ |
| 10 | Endpoints de solicitudes, permisos (`seed_permisos` + migración de datos) y contratos de import-linter |
| 11 | Frontend: campana de notificaciones ★ |
| 12 | Frontend: capas del módulo de solicitudes y parámetro `guardar` en los diálogos |
| 13 | Frontend: Mi Expediente (solicitar, mis solicitudes, etapa 2) ★ |
| 14 | Frontend: bandeja de RRHH |
| 15 | Pruebas E2E y entrada en la bitácora ★ |

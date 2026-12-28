<p align="center">
  <img src="assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center">
  <img src="assets/logo-conatel.png" alt="Ministerio del Poder Popular para la Comunicación e Información — CONATEL" width="560">
</p>

# Manual de Usuario — GATH

**Sistema de Gestión Administrativa de Talento Humano**  
Comisión Nacional de Telecomunicaciones (CONATEL)

| Campo | Detalle |
|---|---|
| Versión del documento | 1.0 |
| Fecha de actualización | Diciembre de 2026 |
| Aplicación | GATH |
| Dirigido a | Personal administrativo, trabajadores activos, personal pasivo, postulantes y administradores del sistema |

---

## Contenido

1. [Presentación](#1-presentación)
2. [Autoría y titularidad](#2-autoría-y-titularidad)
3. [Cómo ingresar al sistema](#3-cómo-ingresar-al-sistema)
4. [Roles y perfiles de usuario](#4-roles-y-perfiles-de-usuario)
5. [Navegación general](#5-navegación-general)
6. [Guía por módulo](#6-guía-por-módulo)
   - [6.1 Administración del sistema](#61-administración-del-sistema)
   - [6.2 Gestión de Trabajadores (personal activo)](#62-gestión-de-trabajadores-personal-activo)
   - [6.3 Ingreso de personal](#63-ingreso-de-personal)
   - [6.4 Gestión de Personal Pasivo](#64-gestión-de-personal-pasivo)
   - [6.5 Carnetización](#65-carnetización)
   - [6.6 Autogestión](#66-autogestión)
   - [6.7 Reportes](#67-reportes)
7. [Portal del postulante](#7-portal-del-postulante)
8. [Verificación pública de documentos y carnets](#8-verificación-pública-de-documentos-y-carnets)
9. [Preguntas frecuentes y solución de problemas](#9-preguntas-frecuentes-y-solución-de-problemas)
10. [Buenas prácticas y seguridad](#10-buenas-prácticas-y-seguridad)
11. [Glosario](#11-glosario)

---

## 1. Presentación

**GATH** es el sistema institucional para gestionar la información del talento humano de CONATEL. Permite registrar y consultar trabajadores activos y pasivos, administrar cargos, movimientos y familiares, conducir el ingreso de personal, emitir carnets, recibir solicitudes de autogestión, gestionar la fe de vida de los pasivos y generar reportes.

Este manual explica el uso del sistema con un lenguaje sencillo. Cada módulo presenta primero **para qué sirve** y luego **cómo se usa paso a paso**. Las opciones visibles dependen de los permisos asignados a su usuario: si una opción no aparece en el menú, su rol no tiene autorización para usarla. Esto es normal y forma parte de la seguridad del sistema.

> **Importante:** el sistema registra las acciones relevantes en una bitácora de auditoría. Utilice su cuenta personal y no comparta su contraseña.

---

## 2. Autoría y titularidad

GATH fue concebido, diseñado y desarrollado de forma independiente con anterioridad a su incorporación a CONATEL. El sistema ya existía como desarrollo propio de sus autores y su implementación en la institución se realizó como apoyo a la gestión, con mejoras y adaptaciones posteriores para su puesta en operación.

La autoría intelectual y la titularidad del sistema corresponden a los ingenieros **José Bolívar (C.I. 30.799.436)**, **Danjovit Villalba (C.I. 30.540.704)** e **Hitler Machado (C.I. 30.540.767)**. El uso institucional y las mejoras realizadas en CONATEL no modifican esa autoría ni titularidad originaria.

---

## 3. Cómo ingresar al sistema

### 3.1 Ingreso para personal y administradores

1. Abra en su navegador la dirección institucional de GATH proporcionada por el área de tecnología.
2. En la pantalla de inicio de sesión escriba su **correo electrónico institucional** y su **contraseña**.
3. Puede pulsar el ícono del ojo para mostrar u ocultar la contraseña antes de enviarla.
4. Pulsa **Iniciar Sesión**.
5. En el primer ingreso, o cuando el administrador restablezca su acceso, el sistema solicitará **cambiar la contraseña**. Use una contraseña segura y personal.
6. Una vez dentro, verá el **Dashboard** con las tarjetas de los módulos a los que tiene acceso.

**Si olvidó su contraseña:**

1. En la pantalla de inicio de sesión pulse **¿Olvidaste tu contraseña?**.
2. Escriba su correo electrónico y solicite el enlace de recuperación.
3. Revise su correo institucional y abra el enlace recibido.
4. Defina una contraseña nueva y vuelva a iniciar sesión.

> Por seguridad, si la cuenta está bloqueada temporalmente por intentos fallidos, espere unos minutos o solicite al administrador del sistema que revise su caso. No comparta ni reenvíe los enlaces de recuperación.

### 3.2 Ingreso para postulantes

1. En la pantalla de inicio de sesión pulse **¿Eres postulante? Ingresa aquí**.
2. Escriba la cédula y la clave de acceso entregadas por Captación, o utilice el enlace de activación recibido por correo.
3. Si es su primer acceso, el sistema solicitará crear su contraseña.
4. Complete sus datos y revise el estado de su postulación en el portal.

### 3.3 Cierre de sesión y sesión segura

- Para salir, use el botón de **cerrar sesión** ubicado en el menú lateral o en la parte superior según el módulo.
- La sesión del personal tiene una duración máxima de **8 horas**. Si expira, el sistema lo enviará nuevamente al inicio de sesión.
- No deje la sesión abierta en equipos compartidos.

### 3.4 Instalación como aplicación (opcional)

El sistema puede instalarse como **aplicación web progresiva (PWA)** desde el navegador. Si aparece la opción **Instalar aplicación**, puede usarla para abrir GATH desde el escritorio o el teléfono. La apariencia y los datos son los mismos.

---

## 4. Roles y perfiles de usuario

Un **rol** agrupa permisos. Además del rol, un usuario puede tener permisos individuales concedidos o restringidos por el administrador. Los roles principales son:

| Rol | Para quién | Qué puede hacer principalmente |
|---|---|---|
| **Administrador** | Administración del sistema / Tecnología | Gestionar usuarios, roles, permisos, configuración, identidad visual, parámetros, correo de acceso y auditoría. En la práctica suele conservar amplios permisos del sistema |
| **Analista** | Personal de RRHH / Gestión de Trabajadores | Consultar y actualizar personal activo y pasivo, familiares, cargos, movimientos, reportes y procesos según los permisos asignados |
| **Bienestar Social** (incluye perfiles de Analista y Administradora de Bienestar) | Bienestar Social | Revisar solicitudes de actualización de datos, gestionar procesos de actualización, atender jubilaciones y revisar/aprobar fe de vida de pasivos |
| **Presupuesto** | Presupuesto | Consultar personal y cargos, gestionar solicitudes de personal del proceso de ingreso, reservar puestos, declarar disponibilidad presupuestaria y emitir Puntos de Cuenta |
| **Captación** | Equipo de captación / ingreso de personal | Gestionar períodos de captación, postulantes, expedientes, verificación documental, evaluación, apertura hacia Presupuesto y revisión final |
| **Dirección General** | Dirección General | Consultar ingresos pendientes, aprobar o rechazar la incorporación y autorizar excepciones documentales |
| **Autogestión** | Trabajadores activos y pasivos | Ver su propia ficha, su carnet, solicitar actualización de datos, censo de vivienda (activos) y fe de vida (pasivos) |
| **Recepcionista** | Recepción / consulta | Consultar información de trabajadores y familiares, y apoyar la gestión de carnets según permisos, sin editar expedientes |
| **Auditor** | Auditoría / supervisión | Consultar bitácora, incidentes de seguridad y, en modo lectura, usuarios, roles y permisos |
| **Jefe de RRHH** | Jefatura de RRHH | Consultar y supervisar procesos de personal, movimientos, reportes y cobertura según los permisos asignados |

> **Nota:** la lista exacta de permisos de cada rol está en la [Matriz de permisos](anexos/MATRIZ_PERMISOS.md). El menú de cada usuario se arma automáticamente con los permisos que tenga.

---

## 5. Navegación general

### 5.1 Dashboard

Al iniciar sesión verá el **Dashboard**, con tarjetas para los módulos habilitados:

- **Administración del sistema:** usuarios, roles, permisos y configuración.
- **Gestión de Trabajadores:** personal activo, cargos, movimientos, reportes e ingreso de personal.
- **Carnetización:** emisión, plantillas, solicitudes, eventos y credenciales.
- **Autogestión:** datos propios, solicitudes, carnet, constancias y fe de vida.

Haga clic en la tarjeta del módulo que desea utilizar. Puede volver al Dashboard desde la opción **Inicio** del menú.

### 5.2 Menú lateral y selector de módulo

Cada módulo tiene un menú lateral con secciones y submenús desplegables. En la parte superior del menú se muestra el logo institucional y, al final, su nombre, cédula y rol. En pantallas pequeñas puede cambiar entre módulos usando el selector de gestión disponible en el menú.

### 5.3 Notificaciones

El ícono de **Notificaciones** muestra un contador cuando hay avisos nuevos. Desde allí puede consultar:

- Solicitudes devueltas o aprobadas.
- Avisos de movimientos de personal.
- Recordatorios de fe de vida o de procesos de actualización.
- Mensajes del proceso de ingreso.

Puede marcar las notificaciones como leídas. Algunos avisos también se envían por correo electrónico institucional.

### 5.4 Controles frecuentes de los formularios

- Los campos obligatorios están marcados con **\***.
- Los mensajes en rojo indican datos faltantes o inválidos.
- En listados puede usar filtros, búsqueda por texto, limpiar filtros y paginar.
- En pantallas móviles los filtros suelen agruparse en un botón **Filtros**.
- Los botones **Guardar**, **Enviar**, **Confirmar** o **Aplicar** ejecutan la acción; espere el mensaje de confirmación antes de salir de la pantalla.

---

## 6. Guía por módulo

### 6.1 Administración del sistema

Este módulo está disponible para usuarios con permisos de administración. Reúne las herramientas de seguridad, configuración y auditoría.

#### 6.1.1 Usuarios

**Ruta:** Administración del sistema → Usuarios.

**Para consultar:** use la lista de usuarios, escriba la cédula o el nombre en el buscador y abra el usuario para ver su detalle.

**Para registrar un usuario:**

1. Pulse **Registrar usuario**.
2. Complete los datos de la cuenta: cédula del trabajador, rol, departamento y correo de acceso cuando corresponda.
3. Guarde. El sistema genera o restablece el acceso según la configuración.
4. Comuníquele al usuario su correo/clave inicial por un canal seguro; en el primer ingreso deberá cambiar la contraseña.

**Para editar un usuario:** abra el usuario y modifique los datos permitidos. Para **activar o desactivar** una cuenta use la acción de estado correspondiente. Para **restablecer el acceso**, use la acción de restablecimiento; esto repone la contraseña inicial y obliga al cambio.

**Permisos individuales:** desde el detalle del usuario puede conceder permisos adicionales o restringir permisos heredados del rol. Úselo solo cuando el rol no sea suficiente y deje registro del motivo.

#### 6.1.2 Roles y permisos

**Ruta:** Administración del sistema → Roles y permisos.

- **Listado de roles:** muestra los roles existentes y su descripción.
- **Crear rol:** registre un nombre y descripción claros; luego asigne permisos desde la matriz.
- **Matriz de permisos:** permite marcar o desmarcar permisos por rol, agrupados por módulo (identidad, personal, pasivos, carnetización, autogestión, fe de vida, reportes, configuración, etc.).
- **Eliminar rol:** solo es posible si no tiene usuarios asignados.
- Los cambios en la matriz pueden invalidar sesiones o exigir recarga para reflejar los nuevos permisos. Verifique siempre con una cuenta de prueba antes de aplicar cambios masivos.

**Recomendación:** aplique el principio de **mínimo privilegio**: asigne solo los permisos necesarios para la función del usuario.

#### 6.1.3 Configuración del sistema

**Ruta:** Administración del sistema → Configuración.

Desde la portada de configuración puede acceder a:

| Opción | Para qué sirve |
|---|---|
| **Parámetros del sistema** | Ajustar notificaciones por correo, plazos, contraseñas, autogestión y recordatorios de fe de vida |
| **Proceso de ingreso** | Definir qué etapas del ingreso se realizan en el sistema (Presupuesto, Dirección General), test psicofísico y vigencia de reservas |
| **Reglas de catálogos y motivos de movimiento** | Configurar parentescos permitidos, motivos por categoría, marcas de tipos de nómina, países y soportes documentales |
| **Identidad visual** | Cambiar textos, logos, fondos, imágenes de módulos y cintillos de documentos PDF |
| **Solicitudes de actualización** | Habilitar o deshabilitar la autogestión por condición (activos/pasivos) y configurar secciones y soportes |
| **Correo de acceso** | Definir la política de correos de acceso para activos y pasivos, ver vista previa y aplicar cambios |
| **Documentos / Plantillas** | Administrar plantillas de documentos digitales (Punto de Cuenta, constancias, planillas de ingreso) |
| **Punto de cuenta** | Configurar plantillas y procesos del Punto de Cuenta |
| **Retroalimentación** | Consultar y atender los reportes o sugerencias enviadas por los usuarios |

#### 6.1.4 Identidad visual del sistema

**Ruta:** Administración del sistema → Configuración → Identidad visual.

La pantalla tiene dos pestañas:

**A. Sistema (textos e imágenes visibles)**

1. **General:** nombre de la aplicación, nombre de la institución, título y subtítulo de cabecera, título del login, título de la pestaña del navegador y descripción para buscadores.
2. **Inicio:** título y subtítulo del Dashboard, título y texto de bienvenida.
3. **Módulos:** nombre, descripción y texto alternativo de las tarjetas de los módulos (Administración, Gestión de Trabajadores, Carnetización y Autogestión).
4. **Imágenes:** logo del sistema, logo o imagen del login, fondo del login, fondo del Dashboard, favicon e imágenes de las tarjetas de cada módulo.
5. Use **Vista previa** para revisar el resultado antes de guardar. Los textos no admiten etiquetas HTML y tienen longitudes máximas; las imágenes tienen formatos, tamaños y proporciones permitidas.
6. Pulse **Guardar** para aplicar los cambios. Los cambios se reflejan en el login, las cabeceras, el Dashboard y los documentos del sistema.

**B. Documentos PDF (cintillo institucional)**

1. Elija la modalidad del cintillo (**Genérico** o **Fijo**).
2. Configure el nombre de la empresa, color de fondo y las imágenes del encabezado/pie según la modalidad.
3. Suba una imagen nueva o seleccione una **versión anterior** para restaurar.
4. Puede **restablecer** una imagen al valor predeterminado si desea volver al diseño institucional base.

> Las imágenes se guardan en el almacenamiento seguro del sistema y quedan auditadas. Si una imagen no cumple las dimensiones o el formato, el sistema muestra el motivo del rechazo.

#### 6.1.5 Bitácora de auditoría

**Ruta:** Administración del sistema → Bitácora de auditoría.

Muestra los eventos relevantes del sistema: inicios de sesión, cambios de configuración, altas/bajas, movimientos, decisiones de ingreso, accesos a datos sensibles, descargas y acciones administrativas. Puede filtrar por fecha, usuario, módulo o acción y exportar el resultado cuando tenga permiso.

---

### 6.2 Gestión de Trabajadores (personal activo)

Este es el módulo principal de RRHH para el personal activo. Al entrar verá un menú lateral con las siguientes secciones.

#### 6.2.1 Personal Trabajador

- **Agregar Trabajador:** registre un trabajador nuevo completando identificación, datos personales, contacto, datos laborales y demás secciones requeridas. El formulario guarda borradores para no perder el avance; al finalizar, revise y confirme.
- **Consultar/Actualizar:** busque por cédula o nombre. Abra la ficha para consultar el expediente completo y actualizar las secciones autorizadas (datos personales, laborales, educación, vivienda, salud y otras).
- **Agregar Familiar / Consultar Familiar:** registre o consulte familiares y cargas del trabajador. Puede adjuntar documentos (partidas, constancias) y descargarlos según permiso.
- **Carga Masiva:** importe trabajadores desde una plantilla Excel. El sistema analiza el archivo, muestra la vista previa y permite aplicar, aprobar o revertir la carga según el flujo configurado. Revise siempre los errores por fila antes de aplicar.
- **Reporte de Error Laboral:** consulte y atienda los reportes enviados por trabajadores sobre datos laborales incorrectos.

#### 6.2.2 Ingreso de personal

Agrupa el proceso de captación y contratación:

- **Resumen de ingreso:** panel general del embudo de ingreso y accesos rápidos.
- **Períodos de captación:** cree, configure, abra, cierre y copie períodos; defina cargos convocados, plazas, requisitos, documentos y bloques de datos solicitados.
- **Postulantes:** bandeja de expedientes de postulación; cree postulantes, revise datos, registre el test psicofísico, verifique documentos, solicite excepciones documentales y dé seguimiento al expediente.
- **Solicitudes de Presupuesto:** bandeja para que Presupuesto reserve el puesto, declare disponibilidad presupuestaria, emita el Punto de Cuenta o devuelva la solicitud.
- **Aprobación de ingresos:** bandeja de Dirección General para aprobar o rechazar ingresos y autorizar excepciones documentales.

> El detalle del flujo y del portal del postulante está en la sección [7. Portal del postulante](#7-portal-del-postulante).

#### 6.2.3 Ubicaciones administrativas

Permite administrar la estructura organizativa:

- **Crear Ubicación Administrativa:** registre dependencias, direcciones generales, direcciones de línea y coordinaciones.
- **Crear Direcciones:** complete la jerarquía organizativa.
- **Consultar Ubicaciones Administrativas:** consulte y filtre la estructura vigente.
- **Actualizar Ubicaciones Administrativas:** modifique nombres o códigos según permiso.

#### 6.2.4 Gestión de Códigos (cargos)

- **Crear Nuevo Código:** registre una denominación de cargo, cargo específico y requisitos.
- **Consultar/Actualizar:** consulte el catálogo de cargos, ocupantes, vacantes y estado; actualice según permiso.

#### 6.2.5 Movimientos

- **Asignar Cargo / Asignar Cargo Especial:** asigne un código de cargo o cargo específico a un trabajador.
- **Asignar Encargaduría:** registre un préstamo o encargaduría de cargo con fechas y motivo; el sistema controla vencimientos.
- **Cambiar Cargo / Cambiar Estatus:** registre traslados, ascensos o cambios de estatus.
- **Egresar/Pasivo:** gestione el egreso del trabajador y su pase a la condición de pasivo cuando corresponda.
- **Consultar Movimientos:** historial de movimientos con filtros; exporte a PDF o Excel según permiso.
- **Puntos de Cuenta:** consulte los Puntos de Cuenta generados por cambios de dependencia o ingreso.

#### 6.2.6 Reportes

Consulte la sección [6.7 Reportes](#67-reportes).

#### 6.2.7 Documentos

**Ruta:** Gestión de Trabajadores → Documentos → Plantillas.

Administre las plantillas documentales del sistema (constancias, Punto de Cuenta, planillas de ingreso, etc.): consulte versiones, publique o desactive plantillas y edite su definición cuando tenga permiso.

#### 6.2.8 Actualización de Datos (Bienestar Social)

- **Solicitudes de actualización:** revise las solicitudes enviadas por los trabajadores, compare el valor actual con el propuesto, apruebe, rechace o devuelva con observaciones.
- **Procesos de actualización:** cree procesos masivos o por alcance, abra/cierre ventanas, conceda prórrogas y consulte cobertura.
- **Reporte de Error Laboral:** bandeja de reportes de datos laborales para revisar y atender.

#### 6.2.9 Jubilaciones

**Ruta:** Gestión de Trabajadores → Jubilaciones.

Muestra los trabajadores activos próximos a jubilarse o con datos incompletos para evaluar, según los parámetros configurados (edad, años de servicio, ventanas de aviso y cotizaciones). Permite **atender**, **descartar** o **reabrir** alertas con motivo y registrar la gestión.

#### 6.2.10 Censo de Vivienda

- **Respuestas de encuesta:** consulte las respuestas del censo de vivienda de los trabajadores.
- **Métricas:** visualice indicadores agregados y exporte el consolidado si tiene permiso.

---

### 6.3 Ingreso de personal

El proceso de ingreso conecta Captación, Presupuesto, Dirección General y la contratación del nuevo trabajador.

#### 6.3.1 Flujo general

1. **Configuración:** Administración define en **Proceso de ingreso** qué etapas se realizan dentro del sistema y los parámetros de vigencia.
2. **Captación crea el período:** define fechas, cargos convocados, plazas, requisitos, documentos y bloques de datos.
3. **Captación registra al postulante:** genera su credencial o enlace de activación y lo asocia al período.
4. **Postulante completa sus datos** en el portal (datos iniciales, cargo principal y alternativas, documentos).
5. **Captación verifica:** revisa datos y documentos, registra el resultado del test psicofísico, puede devolver con observaciones o rechazar con motivo.
6. **Captación abre hacia Presupuesto:** define cargo y oficina propuestos y reserva el puesto cuando corresponde.
7. **Presupuesto gestiona:** reserva o cambia la plaza, declara la disponibilidad presupuestaria, adjunta la constancia y emite el Punto de Cuenta; puede devolver o diferir la solicitud con motivo.
8. **Dirección General aprueba o rechaza:** revisa el Punto de Cuenta y registra la decisión con motivo cuando rechaza.
9. **Datos complementarios:** aprobada la incorporación, Captación habilita la carga de datos complementarios (familiares, vivienda, salud, tallas, foto y documentos según configuración).
10. **Revisión final y contratación:** Captación revisa, corrige observaciones y contrata; el sistema promueve al postulante a trabajador activo y asigna el cargo de forma atómica.
11. **Incorporación:** se generan las tareas de onboarding y la ficha del nuevo trabajador.

#### 6.3.2 Estados frecuentes del expediente

| Estado | Significado para el usuario |
|---|---|
| **Pre-registrado / En captura** | El postulante fue creado y está completando sus datos |
| **Enviado a Captación** | El postulante ya envió su postulación para revisión |
| **En corrección de datos** | Captación devolvió observaciones para que el postulante corrija |
| **Rechazado en Captación** | El expediente fue rechazado en la etapa de Captación |
| **En Presupuesto** | El expediente pasó a revisión presupuestaria |
| **En corrección de cargo** | Presupuesto devolvió para ajustar cargo u oficina |
| **Diferido en Presupuesto** | La solicitud queda en espera de disponibilidad presupuestaria |
| **En Dirección General** | Pendiente de decisión de Dirección General |
| **Rechazado en Dirección General** | Decisión negativa de Dirección General |
| **Aprobado** | Ingreso aprobado; pasará a carga de datos complementarios |
| **Consolidando / En revisión final** | El postulante completa datos y Captación revisa |
| **Listo para asignar** | Solo falta la contratación/asignación final |
| **Contratado** | Proceso finalizado; se creó el trabajador y su cargo |
| **Expirado / Desistido** | El plazo venció o el postulante desistió |

#### 6.3.3 Bandeja de postulantes (Captación)

- Use los filtros por estado, período, búsqueda y fechas.
- Desde el detalle del expediente puede consultar secciones de datos, documentos, historial, observaciones y acciones disponibles.
- Las acciones cambian según el estado y su permiso; el sistema muestra solo las válidas.
- Al devolver o rechazar, el **motivo es obligatorio** y queda en el historial y en las notificaciones del postulante.

#### 6.3.4 Solicitudes de Presupuesto y Dirección General

- **Presupuesto:** abra la solicitud, consulte el cargo y la oficina propuestos, verifique vacantes, reserve el puesto, registre la constancia y emita el Punto de Cuenta. Si no puede continuar, devuelva o difiera con motivo.
- **Dirección General:** abra el ingreso pendiente, revise el Punto de Cuenta y los soportes, y apruebe o rechace. Puede consultar el histórico de decisiones.
- **Excepciones documentales:** si falta documentación obligatoria, Captación puede solicitarla; Dirección General o Administrador la autoriza o revoca. La excepción queda visible en el expediente.

---

### 6.4 Gestión de Personal Pasivo

Módulo para jubilados, pensionados y demás personal pasivo. El menú lateral incluye:

#### 6.4.1 Personal Pasivo

- **Agregar Pasivo:** registre un pasivo directamente completando sus datos y datos laborales de egreso.
- **Consultar/Actualizar:** busque por cédula o nombre, consulte el expediente y actualice datos según permiso.
- **Agregar Familiar / Consultar Familiar:** igual que en personal activo, asociados al pasivo.
- **Carga Masiva:** importe pasivos desde Excel con análisis previo y trazabilidad.

#### 6.4.2 Egreso de pasivo

Permite registrar el egreso o cambio de condición de un pasivo (por ejemplo, sobreviviente) según los permisos y reglas institucionales.

#### 6.4.3 Fe de vida

**Procesos y prórrogas:** cree procesos de fe de vida (nombre, fechas de apertura y cierre, tipos de nómina incluidos y días de recordatorio), ábralos, ciérrelos y conceda prórrogas generales o individuales. Una prórroga extiende el plazo sin cambiar el alcance del proceso.

**Registro presencial:** para pasivos que acuden físicamente. Busque por cédula o nombre, cree o retome la solicitud, revise/actualice los cambios del acta, capture o adjunte la evidencia y envíe marcando la declaración de comparecencia.

**Bandeja de revisión:** revise las solicitudes enviadas por los pasivos:

- Consulte la ficha, los cambios propuestos, la evidencia y el historial.
- Puede **dar su check**, **retirar su check** (con motivo), **devolver** para corrección (con motivo y opción de pedir nueva foto), **rechazar** definitivamente o, si es Administradora, **aprobar directamente** con justificación.
- La validación normal requiere revisión de Analista y Administradora (personas y roles distintos). Si un revisor ya dio su check, no puede volver a aprobar la misma solicitud.

**Cobertura de pasivos:** consulte quiénes han cumplido y quiénes no, con filtros por nómina, sin correo o sin cuenta; exporte el listado.

**Estadísticas:** visualice indicadores del proceso y exporte resultados.

#### 6.4.4 Reportes de pasivos

Incluye panel gráfico de pasivos, reportes de pasivos y reportes de familiares de pasivos, con filtros y exportación a PDF/Excel.

---

### 6.5 Carnetización

#### 6.5.1 Carnets

- **Consola de Emisión:** busque un trabajador o credencial, verifique datos y foto, seleccione motivo de emisión y genere el carnet en PDF con su código QR. Puede actualizar la vista previa, subir foto si falta y gestionar el ciclo físico (impreso/entregado).
- **Solicitudes:** revise las solicitudes de carnet realizadas desde Autogestión ("Mi carnet"); apruébelas o rechácelas y gestione la emisión.

#### 6.5.2 Visitantes y credencial temporal

- **Visitantes:** registre credenciales para visitantes y contratistas con vigencia y motivo; genere PDF, envíe por correo, marque devolución o anule.
- **Credencial temporal:** emita credenciales temporales por olvido o extravío; controle su devolución y anulación.

#### 6.5.3 Impresión por lote

Seleccione los carnets pendientes o un conjunto de trabajadores, elija el modo de impresión (incluido dúplex si aplica) y genere el PDF por lote. El sistema actualiza el estado de impresión de cada carnet.

#### 6.5.4 Eventos y Control de Entrada QR

- **Eventos:** cree eventos, categorías, zonas e invitados. Puede importar invitados desde Excel, emitir credenciales por lote, enviar por correo, consultar el panel del evento y generar PDFs.
- **Control de Entrada QR:** escanee o ingrese el código QR del carnet/invitación para registrar el acceso. El sistema valida la credencial, registra la bitácora y muestra si el acceso es permitido, ya ingresó o está revocado.

#### 6.5.5 Estadísticas

Consulta indicadores de emisión, estados, motivos y tendencias de carnetización.

#### 6.5.6 Plantillas (diseñador de carnets)

**Ruta:** Carnetización → Plantillas.

- Cree o edite plantillas por tipo de credencial (trabajador, visitante, temporal, evento, etc.).
- Defina dimensiones, orientación, caras, fondos, elementos, texto, QR, imágenes y reglas de uso (por ejemplo, tipo de nómina o condición).
- Use la **Biblioteca de Medios** para reutilizar logos, fondos e imágenes; puede subir archivos o rasterizar fondos PDF.
- Guarde versiones, publique, active o desactive plantillas. Las plantillas publicadas y activas son las que usan la emisión y la impresión.

---

### 6.6 Autogestión

Módulo para que cada trabajador consulte y gestione su propia información. Las opciones visibles dependen de su condición (activo o pasivo) y de la configuración institucional.

#### 6.6.1 Mi ficha

Consulte sus datos personales, laborales, contacto, vivienda, formación, familiares y demás información de su expediente. La ficha es de solo lectura; para corregir datos debe usar una solicitud de actualización cuando esté habilitada.

#### 6.6.2 Mi carnet

Si la institución habilitó esta función, consulte la vista previa de su carnet, solicite la emisión o reposición cuando corresponda y descargue el PDF de su carnet vigente. También puede consultar/actualizar sus preferencias de privacidad del QR (qué datos desea mostrar en la ficha pública).

#### 6.6.3 Solicitar actualización de datos

1. Abra **Solicitar actualización**.
2. Revise las secciones disponibles y los soportes requeridos.
3. Complete los cambios propuestos. Puede guardar el borrador y continuar después mientras la ventana esté vigente.
4. Suba los soportes documentales solicitados (títulos, constancias, actas, etc.).
5. Envíe la solicitud. Pasará a revisión de Bienestar Social.
6. Si la devuelven con observaciones, corrija y reenvíe desde **Mis solicitudes**.
7. Cuando sea aprobada total o parcialmente, los cambios se aplicarán a su expediente y recibirá una notificación.

#### 6.6.4 Mis solicitudes

Consulte el historial de sus solicitudes, su estado, las observaciones recibidas y las fechas de decisión. Puede abrir el detalle para revisar el comparativo entre el valor actual y el propuesto.

#### 6.6.5 Fe de vida (personal pasivo)

1. Abra **Fe de vida**.
2. Si hay un proceso vigente para su tipo de nómina, verá el proceso y su solicitud.
3. Cree o abra su solicitud, revise el acta con sus datos y proponga cambios si es necesario.
4. Capture una fotografía desde la cámara o adjunte una imagen como evidencia. La foto debe cumplir los requisitos de calidad.
5. Envíe la solicitud. Quedará pendiente de revisión de Bienestar Social.
6. Si la devuelven, corrija lo indicado y reenvíe (puede exigir nueva foto).
7. Cuando sea validada, podrá **descargar su constancia en PDF** con código QR de verificación.

#### 6.6.6 Censo de vivienda (personal activo)

Complete el formulario de censo socioeconómico y de vivienda con sus datos. Puede guardar y actualizar sus respuestas según lo permita el proceso. El personal de Bienestar/ RRHH consulta las respuestas y métricas consolidadas.

#### 6.6.7 Notificaciones y accesibilidad

Consulte sus avisos en **Notificaciones**. Desde el pie del menú puede ajustar el **tamaño del texto** con los controles A+ / A− para mejorar la lectura.

---

### 6.7 Reportes

**Ruta:** Gestión de Trabajadores → Reportes (y Reportes de pasivos en el módulo de Pasivos).

#### 6.7.1 Panel gráfico

Muestra gráficos dinámicos de la información de personal (activos o pasivos) con filtros interactivos. Puede cambiar dimensiones, agrupaciones y exportar los datos o el gráfico según los permisos disponibles.

#### 6.7.2 Reportes tabulares

- **Consultar Trabajador:** reporte de personal activo.
- **Consultar Familiares:** reporte de familiares de trabajadores activos.
- **Consultar Egresados:** reporte de personal pasivo/egresado.
- **Consultar Cargos:** reporte de códigos, ocupantes y vacantes.
- En pasivos encontrará sus variantes correspondientes.

**Cómo generar un reporte:**

1. Abra el reporte deseado.
2. Complete los filtros disponibles (dependencia, dirección, nómina, estatus, sexo, rangos de edad, fechas, entre búsqueda, etc.).
3. Si desea personalizar el PDF, abra el **selector de columnas**: marque hasta **11 columnas**, ordénelas y use **Restablecer** si desea volver a las columnas por defecto. Nombre y cédula son obligatorios en todos los PDF.
4. Pulse **Generar PDF** o **Exportar Excel** según corresponda.
5. Si el reporte es grande, el sistema puede procesarlo en segundo plano y avisarle cuando esté listo para descargar. El resultado puede indicar si se alcanzó el tope de filas.

> Los reportes descargados contienen datos personales. Almacénelos en las carpetas institucionales autorizadas y elimine copias temporales.

---

## 7. Portal del postulante

El portal del postulante es independiente del acceso del personal y se usa con una credencial temporal o enlace de activación entregado por Captación.

### 7.1 Primer acceso

1. Abra **¿Eres postulante? Ingresa aquí**.
2. Ingrese con la cédula y clave recibidas o abra el enlace de activación enviado a su correo.
3. Cree su contraseña personal.
4. Lea el estado de su postulación y las indicaciones de Captación.

### 7.2 Datos iniciales y cargo

- Complete los bloques de datos solicitados (datos personales, contacto, formación, etc.). Puede guardar borradores mientras la ventana esté vigente.
- Si el período permite elegir cargo, seleccione **cargo principal** y, si está habilitado, cargos alternativos. Guarde la selección.
- Revise la información y envíe su postulación. Una vez enviada, no podrá editarla hasta que Captación la revise o la devuelva.

### 7.3 Revisión y correcciones

- Si Captación devuelve su expediente con observaciones, verá la nota y podrá corregir los datos y reenviar dentro del plazo.
- Si su expediente avanza, verá el estado actualizado (Presupuesto, Dirección General, aprobado, etc.).
- Revise periódicamente su correo y las notificaciones del portal.

### 7.4 Datos complementarios y documentos

Cuando su ingreso sea aprobado y Captación habilite la etapa complementaria:

1. Complete la información de familiares, vivienda, salud, tallas y contacto de emergencia según lo solicitado.
2. Suba su fotografía cuando corresponda; debe cumplir los requisitos de calidad y no contener metadatos.
3. Revise los documentos disponibles: puede completar campos propios, ver la vista previa del documento prellenado y firmar digitalmente con su aceptación cuando el documento lo requiera.
4. Revise el resumen de faltantes y envíe cuando no queden pendientes obligatorios.

### 7.5 Resultado

Si es contratado, recibirá la confirmación y su expediente pasará a formar parte de la ficha del trabajador activo. Si su expediente es rechazado o vence el plazo, el portal mostrará el estado y el motivo correspondiente.

---

## 8. Verificación pública de documentos y carnets

- **Carnet con QR:** al escanear el QR del carnet se abre la vista pública de verificación. Muestra solo la información autorizada según las preferencias de privacidad del titular.
- **Constancia de fe de vida:** el QR de la constancia abre la verificación pública, que confirma si la constancia es válida, el proceso, el nombre y la cédula enmascarada. No muestra datos sensibles ni la fotografía.
- **Control de eventos:** el personal autorizado escanea el QR desde la pantalla de Control de Entrada para registrar el acceso.

Si un QR no abre o indica inválido, verifique que esté limpio y sea el documento vigente; si persiste, consulte con el área emisora.

---

## 9. Preguntas frecuentes y solución de problemas

| Situación | Qué hacer |
|---|---|
| **No veo una opción del menú** | Su rol no tiene el permiso correspondiente. Solicite al administrador la revisión de permisos; no comparta cuentas |
| **Olvidé mi contraseña** | Use "¿Olvidaste tu contraseña?" en el login o solicite al administrador el restablecimiento de acceso |
| **Mi cuenta está bloqueada** | Espere el tiempo de bloqueo o solicite al administrador que revise la cuenta en Administración → Usuarios |
| **La sesión se cerró sola** | Pasó el tiempo máximo de sesión (8 horas) o expiró la sesión del postulante. Vuelva a iniciar sesión |
| **No puedo guardar un formulario** | Revise los campos obligatorios y los mensajes en rojo. Si el problema persiste, copie el mensaje de error y repórtelo |
| **Una imagen o archivo es rechazado** | Verifique formato, tamaño máximo y dimensiones mínimas indicadas por el mensaje. Para fotos de carnet/fe de vida use una imagen nítida y reciente |
| **Un reporte tarda o no descarga** | Los reportes grandes se procesan en segundo plano. Espere la notificación; si falla, revise los filtros o reduzca el rango |
| **No recibo correos de notificación** | Revise spam/correo institucional y confirme su correo con el administrador. Algunos avisos solo llegan como notificación en el sistema |
| **El postulante no puede ingresar** | Verifique que la credencial esté vigente; Captación puede reponer la credencial o enviar nuevamente el enlace de activación |
| **El carnet no imprime o sale cortado** | Revise la plantilla activa, el tamaño de página y la configuración de impresión; para dudas consulte a Carnetización |
| **Necesito recuperar una versión anterior de un logo** | En Identidad visual → Documentos PDF use "Versiones anteriores" o "Restablecer" |

---

## 10. Buenas prácticas y seguridad

- Use contraseñas robustas y no las comparta. Cierre sesión al terminar en equipos compartidos.
- Verifique la cédula y el nombre antes de confirmar altas, movimientos, egresos, aprobaciones o contrataciones.
- Escriba motivos claros y completos al devolver, rechazar, diferir o anular; quedan en la auditoría y notificación.
- No descargue ni comparta datos personales fuera de los canales institucionales autorizados.
- Revise dos veces los archivos de carga masiva antes de aplicar o aprobar.
- Antes de modificar la matriz de permisos o la configuración visual, coordine con el responsable del sistema y pruebe con una cuenta de prueba.
- Si detecta un error o comportamiento extraño, repórtelo con el mensaje exacto, la pantalla y la hora aproximada.

---

## 11. Glosario

| Término | Significado |
|---|---|
| **Activo** | Trabajador en servicio activo |
| **Pasivo** | Jubilado, pensionado o personal retirado |
| **Expediente** | Conjunto de datos, documentos e historial de una persona |
| **Fe de vida** | Proceso periódico de verificación de existencia y datos del personal pasivo |
| **Autogestión** | Módulo donde el trabajador consulta y actualiza su propia información |
| **Período de captación** | Convocatoria con fechas, cargos y requisitos para postular |
| **Punto de Cuenta** | Documento formal para la aprobación de un ingreso por Dirección General |
| **Reserva de puesto** | Apartado temporal de una plaza vacante para un expediente |
| **Carnet / Credencial** | Documento de identificación institucional con QR de verificación |
| **Cintillo** | Banda o encabezado gráfico institucional usado en documentos y PDF |
| **Permiso** | Autorización granular con formato `módulo.acción` |
| **Auditoría** | Registro de quién hizo qué, cuándo y sobre qué recurso |

---

<p align="center">
  <img src="assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center"><sub>GATH — Manual de Usuario · CONATEL · Diciembre de 2026</sub></p>

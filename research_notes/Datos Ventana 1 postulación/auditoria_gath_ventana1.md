# Auditoría del flujo de postulación GATH — Ventana 1, Captación, Ventana 2 y promoción a `Employee`

Auditoría de solo lectura sobre `BACKEND/` (Django + arquitectura onion) y `NextJS/` (App Router), más consultas agregadas a PostgreSQL. No se modificó ningún archivo ni dato.

## Mapa de fuentes y método

### Takeaway
La Ventana 1 es un formulario mínimo de identidad y contacto; la Ventana 2 (que se abre **después** de la aprobación de Dirección General) concentra familia, vivienda, salud, tallas, estudios, cursos, experiencia en la Administración Pública, idiomas y RIF. Captación revisa datos y registra un resultado psicofísico (APTO/NO_APTO) en la primera compuerta, pero **no existe un módulo de evaluación, puntaje ni baremo**; el nivel académico y la experiencia laboral llegan recién en la Ventana 2, cuando el ingreso ya fue aprobado.

### Cited Findings
- Repos auditados: `BACKEND/` y `NextJS/` en `/home/jbolivar@conatel.gob.ve/Documentos/sistemas/gath-nueva-arquitectura/` — [BACKEND/apps/postulacion](BACKEND/apps/postulacion), [NextJS/src/modules/postulacion](NextJS/src/modules/postulacion), [NextJS/src/modules/captacion](NextJS/src/modules/captacion).
- El esquema de la Ventana 1 está en [BACKEND/apps/postulacion/domain/services/datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) (docstring, líneas 1-20; claves, líneas 24-29).
- El esquema de la Ventana 2 está en [BACKEND/apps/postulacion/domain/services/datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) (docstring con el contrato completo, líneas 1-66; `SECCIONES`, línea 69).
- La promoción a `Employee` está en [BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py).
- La máquina de estados y sus guardas están en [BACKEND/apps/postulacion/domain/services/maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py); las acciones visibles por bandeja, en [BACKEND/apps/postulacion/domain/services/acciones.py](BACKEND/apps/postulacion/domain/services/acciones.py).
- Base de datos: PostgreSQL `GATH` en `127.0.0.1:5432` (credenciales leídas de `docker inspect django-App`, usuario `postgres`). Solo se ejecutaron `SELECT`/`\d`; ninguna escritura. Conteos en la sección «Conteos actuales de la base».

### Inferences
- El diseño separa deliberadamente «datos básicos + test» (V1) de «carga familiar, documentos y foto» (V2), tal como lo describe [FASE2_PROPUESTA_TECNICA.md](FASE2_PROPUESTA_TECNICA.md) líneas 246-247.
- La base viva es de QA/carga sintética (131 de 132 expedientes aperturados en noviembre de 2026; los 8 `CONTRATADO` no existen en `Employee`), así que sirve para medir uso de campos, no para inferir reglas de negocio ni calidad de datos de producción.

### Gaps
- No se auditó el módulo `apps/documentos` en profundidad (solo su integración con la postulación y las plantillas del ingreso), ni los flujos de Presupuesto/Dirección General más allá de lo necesario para ubicar las compuertas de Captación.
- No hay datos de producción: los conteos no permiten concluir qué porcentaje real de postulantes completa cada campo.

## Campos exactos de la Ventana 1 (`datos_ventana1`)

### Takeaway
La V1 acepta 7 claves en `datos_ventana1` (fecha de nacimiento, sexo, nacionalidad, estado civil, dirección de habitación, teléfono alterno y contacto de emergencia), pero el formulario del postulante **solo muestra 6**: `direccion_habitacion` existe en el backend y se muestra en Captación, pero ningún control del frontend la envía. Los datos de identidad y contacto móvil/correo viven fuera de `datos_ventana1`, en el registro `Postulante`.

### Cited Findings
- Claves admitidas (`_CLAVES`): `fecha_nacimiento`, `sexo`, `nacionalidad`, `estado_civil`, `direccion_habitacion`, `telefono_alterno`, `contacto_emergencia` — [datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) líneas 24-29.
- Tipos y límites: `fecha_nacimiento` ISO `AAAA-MM-DD` no futura; `sexo` `M|F`; `nacionalidad` `V|E`; `estado_civil` texto ≤ 30; `direccion_habitacion` texto ≤ 300; `telefono_alterno` teléfono normalizado a E.164; `contacto_emergencia` = `{nombre ≤150, telefono, parentesco ≤40}` — [datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) líneas 72-108.
- El formulario V1 tiene tres secciones: «Tus datos» (nombres, apellidos, fecha de nacimiento, sexo, nacionalidad, estado civil), «Cómo contactarte» (teléfono celular, otro teléfono, correo) y «En caso de emergencia» (nombre completo, parentesco, teléfono) — [formulario-ventana1.tsx](NextJS/src/modules/postulacion/ui/formulario-ventana1.tsx) líneas 176-380.
- **No hay campo de dirección en el formulario**: el esquema Zod de la V1 no incluye `direccion_habitacion` ni ninguna variante — [schema-ventana1.ts](NextJS/src/modules/postulacion/ui/schema/schema-ventana1.ts) líneas 29-57.
- El armado del cuerpo del `PUT borrador/` solo incluye `fecha_nacimiento`, `sexo`, `nacionalidad`, `estado_civil`, `telefono_alterno` y `contacto_emergencia`; nunca `direccion_habitacion` — [ventana1.ts](NextJS/src/modules/postulacion/domain/ventana1.ts) líneas 99-127.
- Captación **sí** muestra «Dirección de habitación» leyendo `datos.direccion_habitacion`, por lo que en la práctica aparece siempre como «No informado» — [datos-ventana1.ts](NextJS/src/modules/captacion/domain/datos-ventana1.ts) línea 30.
- `nombres`, `apellidos`, `correo` y `telefono_movil` no están en `datos_ventana1`: son columnas de `PostulanteModel` — [expediente_models.py](BACKEND/apps/postulacion/infrastructure/models/expediente_models.py) líneas 9-16; el serializer del borrador los recibe aparte — [postulacion_serializers.py](BACKEND/apps/postulacion/presentation/serializers/postulacion_serializers.py) líneas 36-50.
- El alta de Captación (`POST postulantes/`) captura cédula, nombres, apellidos, nacionalidad, correo y teléfono móvil, y **siembra** `datos_ventana1 = {'nacionalidad': ...}` — [postulantes.py](BACKEND/apps/postulacion/application/use_cases/postulantes.py) línea 80; formulario en [dialogo-nuevo-postulante.tsx](NextJS/src/modules/captacion/ui/components/dialogo-nuevo-postulante.tsx) líneas 153-247.
- El borrador **reemplaza** el diccionario completo (`datos_ventana1=datos`) — [mi_expediente.py](BACKEND/apps/postulacion/application/use_cases/mi_expediente.py) líneas 150-152. Como el frontend omite claves vacías ([ventana1.ts](NextJS/src/modules/postulacion/domain/ventana1.ts) líneas 103-113), un campo que el postulante deje vacío se borra del expediente.

### Inferences
- Un dato de dirección escrito por un cliente externo en `direccion_habitacion` se guardaría y se mostraría en Captación, pero **no se copia a `Employee`** al contratar (ver sección de promoción): la dirección útil es la de la V2.
- La diferencia entre 117 expedientes con V1 y 99 con `nacionalidad` es consistente con el reemplazo total del diccionario: quien dejó la nacionalidad vacía borró el valor sembrado por el alta.
- `estado_civil` se guarda como texto libre aunque el formulario ofrece 5 opciones fijas; no hay validación contra catálogo al guardar.

### Gaps
- No se pudo determinar si `direccion_habitacion` se pensó para un formulario anterior o para un cliente/importación; el docstring dice que los formularios completos de vivienda «vienen en tareas posteriores», lo que sugiere que quedó como remanente ([datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) líneas 1-5).

## Campos exactos de la Ventana 2 (`datos_ventana2`)

### Takeaway
La V2 es un formulario por secciones con 14 claves de primer nivel: familiares (o declaración de no tener), vivienda estructurada, salud, tallas, estudios, cursos, experiencia en la Administración Pública, idiomas y RIF, más la foto de carnet (fuera de `datos_ventana2`). Todos los datos de catálogo viajan por id, con los mismos nombres que usa `personal`/`familiares` para que la promoción copie sin traducir.

### Cited Findings
- Secciones admitidas: `familiares`, `sin_familiares`, `vivienda`, `salud`, `tallas`, `estudios`, `cursos`, `sin_cursos`, `trabajo_antes_en_conatel`, `antecedentes`, `sin_antecedentes`, `idiomas`, `sin_idiomas`, `rif` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 69-73.
- Límites: 20 familiares, 10 estudios, 30 cursos, 15 antecedentes, 15 idiomas; idioma `BIEN|REGULAR|POCO`; RIF `L-NNNNNNNN-D` con letra `V/E/J/P/G` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 74-81 y 275-294.
- Familiar: `primer_nombre`, `segundo_nombre`, `primer_apellido`, `segundo_apellido`, `cedula` (≤10, opcional solo para hijo/menor con `orden_hijo`), `orden_hijo` 1-99, `parentesco_id`, `sexo_id`, `fecha_nacimiento`, `depende_economicamente` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 21-30.
- Vivienda: `condicion_vivienda_id` (tipo y tenencia), `estado_id`, `municipio_id`, `parroquia_id`, `codigo_postal_id`, `direccion_exacta` (≤300), `ciudad_region` (≤120) — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 38-44.
- Salud: `grupo_sanguineo_id`, `alergias[]`, `patologias_cronicas[]`, `discapacidades[]` (lista vacía = ninguna) — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 45-48.
- Tallas: `talla_camisa_id`, `talla_pantalon_id`, `talla_zapatos_id`, `talla_chaqueta_id` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 49-52.
- Estudios: `nivel_academico_id` (obligatorio) + `carrera_id`, `mencion_id`, `institucion_id`; carrera y mención deben encajar con el nivel/carrera — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 53-57 y [catalogos_ventana2_orm.py](BACKEND/apps/postulacion/infrastructure/catalogos_ventana2_orm.py) líneas 152-176.
- Cursos: `capacitacion_id`, `institucion_id`, `fecha_inicio`, `fecha_fin`, `horas` 1-9999 — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 58-64.
- Antecedentes (experiencia en la Administración Pública): `organismo_id`, `fecha_ingreso`, `fecha_egreso`, egreso ≥ ingreso — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 66-70.
- Idiomas: `idioma_id` **o** `otro_idioma` (texto ≤60, mutuamente excluyentes) + `nivel` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 71-75.
- El orden real del formulario en pantalla es: Familiares → Vivienda → Salud → Tallas → Estudios → Cursos → Experiencia pública → Idiomas y RIF → Foto → Documentos → Revisar — [ventana2.ts](NextJS/src/modules/postulacion/domain/ventana2.ts) líneas 59-71.
- La foto es un campo aparte del expediente (`foto_clave`, `foto_sha256`, `foto_tamano`, `foto_subida_el`) — [expediente_models.py](BACKEND/apps/postulacion/infrastructure/models/expediente_models.py) líneas 42-47.
- Además de `datos_ventana2`, la V2 incluye **documentos con campos propios** que no están en el JSON: la «Oferta de Servicios» (datos personales, académicos y laborales ampliados) y la «Planilla HCM Seguros Miranda», que pide estatura (cm), peso (kg), lateralidad, deporte y declaraciones de salud propias y familiares — [plantillas_ingreso.py](BACKEND/apps/documentos/infrastructure/plantillas_ingreso.py) líneas 57-91 y 328-342.
- Esos campos propios se guardan por expediente y plantilla en `documentos.ValoresDocumentoModel`, no en `datos_ventana2`, y la promoción no los copia — [documentos_expediente_orm.py](BACKEND/apps/postulacion/infrastructure/documentos_expediente_orm.py) líneas 1-13.

### Inferences
- La V2 no captura dirección en texto libre «suelta»: exige jerarquía geográfica completa + `direccion_exacta`, lo que evita el problema de direcciones incompletas de la V1.
- `trabajo_antes_en_conatel` es un booleano informativo: no se copia a `Employee` ni se usa en ninguna guarda (verificado por búsqueda global; solo aparece en el esquema, el legible y las pruebas).

### Gaps
- No hay validación de que `fecha_grado`/año de graduación exista: los estudios solo guardan nivel/carrera/mención/institución, sin fechas ni si está culminado.
- No hay campos de experiencia laboral privada en `datos_ventana2`; solo Administración Pública (ver última sección).

## Campos obligatorios para enviar Ventana 1 vs Ventana 2

### Takeaway
Para **enviar** la V1 el backend solo exige `fecha_nacimiento` y `sexo` (los nombres/apellidos ya son obligatorios al guardar el borrador y en el formulario). Para **enviar** la V2 se exige el formulario completo: familia o declaración, vivienda con jerarquía y dirección, grupo sanguíneo, tres tallas, al menos un estudio, foto, y los documentos del ingreso con sus campos obligatorios y firma por clic.

### Cited Findings
- V1: `CAMPOS_OBLIGATORIOS_ENVIO = ('fecha_nacimiento', 'sexo')` — [datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) línea 24; el envío lo comprueba con `campos_obligatorios_faltantes` — [mi_expediente.py](BACKEND/apps/postulacion/application/use_cases/mi_expediente.py) líneas 179-184.
- V1: el borrador exige nombres y apellidos (validación de `Postulante`), y el formulario bloquea el envío si faltan nombres, apellidos, fecha de nacimiento o sexo — [ventana1.ts](NextJS/src/modules/postulacion/domain/ventana1.ts) líneas 74-80; [formulario-ventana1.tsx](NextJS/src/modules/postulacion/ui/formulario-ventana1.tsx) líneas 120-145.
- V2: obligatorios por sección — familiar (`primer_nombre`, `primer_apellido`, `parentesco_id`, `sexo_id`, `fecha_nacimiento` + `depende_economicamente`), vivienda (6 campos), salud (`grupo_sanguineo_id`), tallas (camisa, pantalón, zapatos), estudio (`nivel_academico_id`), curso (`capacitacion_id`, `institucion_id`), antecedente (3 campos) — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 98-104.
- V2: se exige al menos un familiar **o** `sin_familiares`, al menos un estudio, y no se puede declarar «sin familiares/cursos/antecedentes/idiomas» y a la vez registrarlos — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 401-470.
- V2: la foto es obligatoria (`falta('foto', ...)`) — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 468-470.
- V2: además de los faltantes del esquema, se valida que los ids existan, la coherencia geográfica, de tallas, de formación y de familiares — [mi_expediente.py](BACKEND/apps/postulacion/application/use_cases/mi_expediente.py) líneas 60-81; [catalogos_ventana2_orm.py](BACKEND/apps/postulacion/infrastructure/catalogos_ventana2_orm.py) líneas 106-117.
- V2: también se exige que los documentos de `ingreso_ventana2` tengan sus campos obligatorios y estén firmados; si no, no se puede enviar — [mi_expediente.py](BACKEND/apps/postulacion/application/use_cases/mi_expediente.py) líneas 79-80; [documentos_sujeto.py](BACKEND/apps/documentos/application/use_cases/documentos_sujeto.py) líneas 272-286.
- Guardar la V2 es distinto de enviarla: cada sección guardada reemplaza la anterior y todo es opcional hasta el envío — [ventana2.py](BACKEND/apps/postulacion/application/use_cases/ventana2.py) líneas 78-112; [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 370-372.

### Inferences
- La V1 puede enviarse con muy poca información (fecha de nacimiento + sexo): no exige cédula (la puso Captación), dirección, correo ni contacto de emergencia. Eso explica que la compuerta de Captación dependa sobre todo de la verificación manual.
- La V2 sí es un formulario «duro»: sin foto, estudios, vivienda y documentos firmados no avanza a revisión final.

### Gaps
- No hay validación de mayoría de edad ni de edad mínima/máxima del postulante en la V1 (solo «no futura» y año ≥ 1900 en el frontend: [schema-ventana1.ts](NextJS/src/modules/postulacion/ui/schema/schema-ventana1.ts) líneas 18-28).

## Qué ve Captación: bandeja, detalle y pestañas

### Takeaway
La bandeja muestra número de expediente, nombre, cédula, estado, marca de reingreso, estado del contacto y fecha del último cambio; no muestra nivel académico, experiencia, cargo propuesto ni teléfono. El detalle abre pestañas: Datos, Datos complementarios, Foto, Documentos, Puesto/Punto de Cuenta (si aplica), Psicofísico e Historial.

### Cited Findings
- Pestañas de la bandeja: «Por revisar» (`ENVIADO_CAPTACION`, `EN_REVISION_FINAL`), «Por contactar», «En corrección», «En presupuesto», «Todos» — [expediente.ts](NextJS/src/modules/captacion/domain/expediente.ts) líneas 54-60.
- Columnas de la bandeja: número, postulante (nombre + cédula), estado + reingreso + insignia de contacto, último cambio, y acción «Abrir expediente» — [bandeja-expedientes-view.tsx](NextJS/src/modules/captacion/ui/views/bandeja-expedientes-view.tsx) líneas 84-111.
- El backend de bandeja filtra por cédula/nombre/número y estado/fechas, y prioriza los estados que esperan a Captación — [bandeja.py](BACKEND/apps/postulacion/domain/entities/bandeja.py) líneas 10-14 y 41-55; [repo_postulacion_orm.py](BACKEND/apps/postulacion/infrastructure/repositories/repo_postulacion_orm.py) líneas 180-229.
- Pestaña «Datos»: cédula, nombres y apellidos, correo, teléfono móvil, luego las filas de V1 (fecha de nacimiento, sexo, nacionalidad, estado civil, dirección de habitación, teléfono alterno, contacto de emergencia), datos del expediente (apertura, vencimiento, cierre, observaciones) y propuesta de cargo/oficina — [seccion-datos.tsx](NextJS/src/modules/captacion/ui/components/seccion-datos.tsx) líneas 30-45.
- Pestaña «Datos complementarios»: faltantes, familiares, vivienda, salud, tallas, estudios, cursos, experiencia en la Administración Pública + «¿Trabajó antes en CONATEL?», idiomas y RIF — [seccion-ventana2.tsx](NextJS/src/modules/captacion/ui/components/seccion-ventana2.tsx) líneas 45-124.
- Pestaña «Documentos»: estado de cada plantilla, campos propios llenados con su valor, evidencia de firma (fecha/hora) y PDF — [seccion-documentos.tsx](NextJS/src/modules/captacion/ui/components/seccion-documentos.tsx) líneas 34-140.
- Pestaña «Psicofísico»: resultado APTO/NO_APTO, fecha de aplicación, observaciones, informe PDF descargable y aviso «se sugiere rechazar» cuando es NO_APTO — [seccion-psicofisico.tsx](NextJS/src/modules/captacion/ui/components/seccion-psicofisico.tsx) líneas 90-145.
- El indicador de etapas muestra 7 pasos: Datos iniciales, Revisión, Presupuesto, Dirección General, Datos complementarios, Revisión final, Contratación — [etapas-expediente.ts](NextJS/src/modules/captacion/domain/etapas-expediente.ts) líneas 30-38.
- La barra de acciones se construye solo desde `acciones[]` del backend, que sale de la máquina de estados + permisos + guardas — [acciones.py](BACKEND/apps/postulacion/domain/services/acciones.py) líneas 1-15 y 34-42; [barra-acciones.ts](NextJS/src/modules/captacion/domain/barra-acciones.ts) líneas 63-83.

### Inferences
- La bandeja está optimizada para el trabajo pendiente (contacto, corrección, presupuesto), no para comparar candidatos: no hay columnas ni filtros por formación, experiencia, edad o cargo.
- Como «Datos complementarios» solo aparece cuando hay V2/foto o `ventana === 2` ([detalle-expediente-view.tsx](NextJS/src/modules/captacion/ui/views/detalle-expediente-view.tsx) líneas 249-250), en la primera revisión Captación no ve nada académico ni laboral.

### Gaps
- No hay vista de «comparación» ni de «ranking» de postulantes.
- No se pudo verificar en vivo la bandeja (requiere sesión con permisos); el comportamiento se dedujo del código y de las pruebas de integración.

## Qué evalúa realmente el flujo (verificación, psicofísico, revisión final)

### Takeaway
No existe evaluación estructurada. La primera compuerta de Captación (`ENVIADO_CAPTACION → EN_PRESUPUESTO`) solo exige cargo+oficina y resultado psicofísico registrado; rechazar o devolver exige un motivo de texto libre. La «Revisión final» (`EN_REVISION_FINAL → LISTO_PARA_ASIGNAR`) no tiene ninguna guarda adicional: «Conforme» es un acto discrecional de Captación.

### Cited Findings
- Transición a Presupuesto: permisos `postulacion.abrir_expediente`, guardas `CARGO_Y_OFICINA` y `PSICOFISICO` — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) líneas 176-177.
- Devolver y rechazar exigen `MOTIVO_OBLIGATORIO` — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) líneas 172-175.
- `EN_REVISION_FINAL → LISTO_PARA_ASIGNAR` («Conforme») no declara guardas — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) línea 196.
- `EN_REVISION_FINAL → CONSOLIDANDO` («Observar faltantes») solo exige motivo — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) línea 195.
- El psicofísico se aplica **fuera del sistema** y solo se registra APTO/NO_APTO + fecha + observaciones + PDF opcional; no se guardan respuestas ni puntaje — [psicofisico.py](BACKEND/apps/postulacion/application/use_cases/psicofisico.py) líneas 1-5 y 27-29; [FASE2_PROPUESTA_TECNICA.md](FASE2_PROPUESTA_TECNICA.md) líneas 314-327 y 1139-1140.
- Un NO_APTO **no bloquea** nada: solo marca la acción de rechazo como «sugerida» — [acciones.py](BACKEND/apps/postulacion/domain/services/acciones.py) líneas 117-126.
- El registro del psicofísico solo se admite antes de abrir el expediente (`PRE_REGISTRADO`, `EN_CAPTURA`, `ENVIADO_CAPTACION`, `EN_CORRECCION_DATOS`); después no se puede modificar — [psicofisico.py](BACKEND/apps/postulacion/application/use_cases/psicofisico.py) líneas 25-26 y 58-62.
- Configuración vigente: `captacion.psicofisico_obligatorio = true`, `captacion.requiere_presupuesto = true`, `captacion.requiere_direccion_general = true` (tabla `configuracion_parametro_sistema`, consulta abajo). Por tanto, hoy no se puede abrir hacia Presupuesto sin psicofísico.
- La única «evaluación» cualitativa que queda registrada es texto: el motivo de la transición y `Expediente.observaciones` (que se escribe al abrir hacia Presupuesto) — [dialogo-propuesta.tsx](NextJS/src/modules/captacion/ui/components/dialogo-propuesta.tsx) líneas 243-244; [expediente_models.py](BACKEND/apps/postulacion/infrastructure/models/expediente_models.py) línea 36.
- La V2 se abre **después** de la aprobación de Dirección General: `APROBADO → CONSOLIDANDO` con permiso `postulacion.revision_final` — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) línea 191; y el texto de diseño lo confirma — [FASE2_PROPUESTA_TECNICA.md](FASE2_PROPUESTA_TECNICA.md) líneas 246-247.

### Inferences
- En la práctica, la decisión de «pasar a Presupuesto» se toma con identidad, contacto, fecha de nacimiento, sexo, nacionalidad, estado civil y un resultado psicofísico; no con formación ni experiencia, porque aún no se han capturado.
- La «Revisión final» sí permite ver estudios/experiencia, pero llega cuando Presupuesto y Dirección General ya aprobaron el ingreso; sirve para verificar consistencia documental, no para seleccionar.
- El sistema no puede responder «¿este candidato cumple el perfil?» porque no hay perfil del cargo ni criterios: el catálogo de cargos no tiene campos de requisitos/educación ([cargo_models.py](BACKEND/apps/cargos/infrastructure/models/cargo_models.py) líneas 7-136).

### Gaps
- No se encontró ningún modelo, tabla, endpoint o pantalla de puntaje, baremo, entrevista estructurada o matriz de evaluación. La búsqueda de `evaluaci`, `puntaje`, `aptitud` y `requisito` en `BACKEND/apps/postulacion` y los módulos de frontend de postulación/captación solo devuelve etiquetas de estado («En evaluación») y la evaluación de la contraseña, no lógica de selección.
- No se auditó si el área usa el PDF del psicofísico como único soporte de la decisión; el sistema no lo impone.

## Qué se copia al expediente del empleado en la promoción

### Takeaway
La promoción es atómica y copia: identidad y contacto del postulante/V1 a `Employee`; vivienda, salud y tallas de la V2 a `datos_vivienda`, `perfil_salud` y `perfil_fisico`; familiares a `RAC_employeefamily`; estudios, cursos, antecedentes e idiomas a las tablas de formación; RIF a `Employee.rif`; foto y `origen_expediente`. La dirección solo se copia desde la vivienda estructurada de la V2; `direccion_habitacion` de la V1 se ignora.

### Cited Findings
- Campos de `Employee`: `nombres`, `apellidos`, `sexo_id` (obligatorio si no hay empleado previo; si falta lanza `DATOS_INSUFICIENTES`), `fecha_nacimiento`, `nacionalidad_id`, `estado_civil_id`, `telefono_movil`, `telefono_habitacion`, `correo`/`correo_alternativo` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 177-214.
- Vivienda copiada: `condicion_vivienda_id`, `estado_id`, `municipio_id`, `parroquia_id`, `codigo_postal_id`, `direccion_exacta`, `ciudad_region` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 216-222. **No** se copia `direccion_habitacion` de la V1 (solo se usa como respaldo para generar documentos: [documentos_expediente_orm.py](BACKEND/apps/postulacion/infrastructure/documentos_expediente_orm.py) línea 107).
- Salud copiada: `grupo_sanguineo_id`, `alergias`, `patologias_cronicas`, `discapacidades` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 223-228; se guardan como M2M en `PerfilSaludModel` ([repo_personal_orm.py](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py) líneas 528-542).
- Tallas copiadas: camisa, pantalón, zapatos, chaqueta — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 229-234.
- Contacto de emergencia: se copia **solo si la V1 trae nombre y el empleado no tiene contactos previos**; parte el nombre por el último token (`nombres` = todo menos la última palabra, `apellidos` = última palabra), resuelve `parentesco` por descripción exacta (`iexact`) y guarda `telefono` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 235-247; modelo destino con `nombres`, `apellidos`, `telefono`, `relacion` — [expediente_models.py](BACKEND/apps/personal/infrastructure/models/expediente_models.py) líneas 314-325.
- Familiares: se copian a `EmployeefamilyModel` con nombres/apellidos, cédula resuelta por regla (hijo menor sin cédula → cédula sintética `CEDULA-N` + `orden_hijo`), `parentesco_id`, `sexo_id`, `fecha_nacimiento`; `depende_economicamente` **no tiene columna** y se guarda como texto en `observaciones` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 259-301 (observación en línea 293).
- Ficha adicional (F-8): `estudios` → `FormacionAcademicaModel` (nivel, carrera, mención, institución); `cursos` → `FormacionComplementariaModel` (capacitación, institución, fechas, horas, procedencia); `antecedentes` → `AntecedenteServicioModel` (organismo, ingreso, egreso); `idiomas` → `EmpleadoIdiomaModel`; `rif` → `Employee.rif` — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 306-322; [repo_personal_orm.py](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py) líneas 554-616.
- La copia es aditiva en reingreso: no duplica formación/antecedentes/idiomas iguales y no pisa el RIF existente — [repo_personal_orm.py](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py) líneas 554-565; prueba: [test_promocion_api.py](BACKEND/tests/integration/postulacion/test_promocion_api.py) líneas 267-286.
- Foto y origen: `Employee.foto_objeto`, `Employee.profile`, `Employee.foto_actualizada`, `Employee.origen_expediente` — [repo_personal_orm.py](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py) líneas 407-428.
- Correo: si es del dominio institucional se usa como `Employee.correo` (y se crea la cuenta); si es personal queda como `correo_alternativo` en datos complementarios — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 86-93 y 204-214.
- En reingreso no se sobrescriben nombres, apellidos ni sexo; sí se actualizan nacionalidad, estado civil, teléfonos, vivienda, salud y tallas — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 248-258; [repo_personal_orm.py](BACKEND/apps/personal/infrastructure/repositories/repo_personal_orm.py) líneas 454-465.
- Verificación contra la base de pruebas: el test feliz comprueba vivienda, salud, tallas, 2 familiares, foto y origen — [test_promocion_api.py](BACKEND/tests/integration/postulacion/test_promocion_api.py) líneas 96-147; el contacto de emergencia y `telefono_habitacion` — líneas 216-224; la formación/cursos/antecedentes/idiomas/RIF — líneas 227-243.

### Inferences
- La promoción **no copia** `trabajo_antes_en_conatel` ni los campos propios de la «Oferta de Servicios» (sueldo aspirado, licencia, estatura/peso, último empleo, referencias): quedan solo en el PDF/documento del expediente.
- El parteo del nombre del contacto por el último token es lossy para apellidos compuestos («María Luisa Pérez Gómez» → nombres «María Luisa Pérez», apellidos «Gómez»).
- Un parentesco escrito libre que no coincida exactamente con el catálogo (p. ej. «mamá») se guarda con `relacion_id = NULL`, sin avisar.

### Gaps
- No se pudo verificar la promoción contra datos reales: en la base viva hay 1024 `Employee`, **0** con `origen_expediente`, y los 8 expedientes `CONTRATADO` no tienen fila en `Employee` (ver conteos). La fidelidad de la copia se verificó por código y pruebas de integración, no por datos.
- No está claro si RRHH completa manualmente los datos que la promoción deja vacíos (p. ej. `pais` de vivienda) o si el flujo asume que la V2 siempre los trae.

## Duplicaciones e inconsistencias

### Takeaway
Hay tres duplicaciones reales: (1) dirección V1 texto libre vs V2 estructurada, con la V1 aceptada pero nunca promovida; (2) contacto de emergencia V1 (1 contacto, nombre libre) vs ficha de personal (hasta 5 contactos, nombres/apellidos/relación separados); (3) captura académica/laboral en V2 y otra vez en el alta manual de RRHH. Además hay una inconsistencia verificada de catálogo en el estado civil que provoca pérdida silenciosa del dato al contratar.

### Cited Findings
- **Dirección:** la V1 define `direccion_habitacion` (≤300) y la muestra en Captación, pero el formulario no la pide; la V2 pide `condicion_vivienda_id` + jerarquía estado/municipio/parroquia/código postal + `direccion_exacta`. La promoción solo copia la V2 — [datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) línea 14; [datos-ventana1.ts](NextJS/src/modules/captacion/domain/datos-ventana1.ts) línea 30; [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 38-44; [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 216-222.
- **Dirección (respaldo documental):** los documentos usan `vivienda.direccion_exacta` y, si no hay, `datos_ventana1.direccion_habitacion` — [documentos_expediente_orm.py](BACKEND/apps/postulacion/infrastructure/documentos_expediente_orm.py) línea 107. Es el único lugar donde la V1 sirve de algo.
- **Contacto de emergencia:** la V1 guarda un solo contacto con `nombre` completo y `parentesco` libre; el formulario de la ficha de personal permite hasta 5 con `nombres` y `apellidos` separados y `relacion_id` de catálogo — [datos_ventana.py](BACKEND/apps/postulacion/domain/services/datos_ventana.py) líneas 15-18; [schema-contacto-emergencia.ts](NextJS/src/modules/personal/ui/schema/schema-contacto-emergencia.ts) líneas 11-34.
- **Contacto (reingreso):** si el empleado ya tiene contactos, el de la V1 se descarta en silencio (`tiene_contactos`) — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 235-237.
- **Estado civil (bug verificado):** la opción del formulario es «Unión estable de hecho» ([ventana1.ts](NextJS/src/modules/postulacion/domain/ventana1.ts) líneas 3-9) y el catálogo tiene «Union Estable de Hecho» (`RAC_estado_civil`). La promoción busca con `estadoCivil__iexact` y, si no encuentra, **no asigna** el estado civil — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 195-198. Comprobado en PostgreSQL: `select 'Unión estable de hecho' ilike 'Union Estable de Hecho'` → `f` (colación `es_VE.UTF-8`).
- **Académico/experiencia duplicados:** la V2 captura estudios, cursos y antecedentes; el alta manual de RRHH vuelve a capturar «Nivel Académico/Carrera/Mención/Institución», formación complementaria y «Antecedentes en la Administración Pública» — [paso-academic.tsx](NextJS/src/modules/personal/ui/registrar/paso-academic.tsx) líneas 87-193; [paso-supplementary-training.tsx](NextJS/src/modules/personal/ui/registrar/paso-supplementary-training.tsx); [paso-background.tsx](NextJS/src/modules/personal/ui/registrar/paso-background.tsx) líneas 46-96.
- **Semántica de teléfonos:** la V1 pide «Otro teléfono» (cualquiera) y la promoción lo guarda como `Employee.telefono_habitacion` — [formulario-ventana1.tsx](NextJS/src/modules/postulacion/ui/formulario-ventana1.tsx) línea 293; [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) línea 202.
- **Resumen de contratación desactualizado:** el texto que confirma la contratación dice que se copiarán «familiares, vivienda, salud y tallas», omitiendo estudios, cursos, antecedentes, idiomas y RIF — [contratacion.ts](NextJS/src/modules/captacion/domain/contratacion.ts) líneas 88-95.
- **Nacionalidad duplicada:** se siembra desde el alta de Captación, se puede editar en la V1 y se vuelve a mapear a catálogo al promover; si el postulante la deja vacía, el `PUT` la borra — [postulantes.py](BACKEND/apps/postulacion/application/use_cases/postulantes.py) línea 80; [ventana1.ts](NextJS/src/modules/postulacion/domain/ventana1.ts) líneas 103-113.

### Inferences
- El estado civil es el hallazgo más accionable: cualquier postulante que elija «Unión estable de hecho» se contratará sin estado civil, sin error visible.
- La duplicación V2/RRHH no genera datos duplicados en la ficha promovida (la promoción es idempotente y aditiva), pero sí duplica esfuerzo y permite divergencias si RRHH corrige después.
- El campo `direccion_habitacion` es deuda técnica: mantenerlo en el esquema y en la vista de Captación sugiere una funcionalidad a medio migrar.

### Gaps
- No se verificó si el catálogo `RAC_estado_civil` se corrige o normaliza en algún proceso de migración/seed; la comparación se hizo contra el valor actual de la base.
- No se auditó la interfaz de alta de RRHH completa (solo los pasos académico/antecedentes/contacto).

## Nivel académico y experiencia: dónde se capturan y qué puede evaluar Captación antes de contratar

### Takeaway
El nivel académico y la experiencia se capturan **solo en la Ventana 2**, es decir, después de que Dirección General aprueba el ingreso. La experiencia estructurada es únicamente en la Administración Pública (organismo + fechas); la experiencia privada y las aspiraciones salariales quedan en la «Oferta de Servicios», un formulario con campos propios que Captación puede leer pero que no se copia a la ficha. Antes de la V2, Captación no tiene ningún dato académico ni laboral.

### Cited Findings
- `estudios` (nivel/carrera/mención/institución) y `antecedentes` (organismo/fechas) son secciones de `datos_ventana2` — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 53-70.
- La V2 solo se puede llenar en `CONSOLIDANDO` con ventana vigente — [ventana2.py](BACKEND/apps/postulacion/application/use_cases/ventana2.py) líneas 34-50.
- `CONSOLIDANDO` se alcanza desde `APROBADO` (permiso `postulacion.revision_final`) — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) línea 191.
- El alta de Captación no pide formación ni experiencia: solo cédula, nombres, apellidos, nacionalidad, correo y teléfono — [postulacion_serializers.py](BACKEND/apps/postulacion/presentation/serializers/postulacion_serializers.py) líneas 83-103.
- La «Oferta de Servicios» (documento de `ingreso_ventana2`) captura, además: cargo solicitado, disponibilidad, sueldo aspirado, N.º de hijos, cónyuge trabaja, naturalización, tipo de discapacidad, si conduce y grado de licencia, lateralidad, otras profesiones, estatura, peso, talla de chaqueta, si sigue estudios y cuáles/semestre/institución, fecha de ingreso a la Administración Pública, si trabajó en CONATEL y cuándo, familiar en organismo, y del último empleo: dirección, teléfono, jefe, sueldo inicial/final, funciones, referencias personales — [plantillas_ingreso.py](BACKEND/apps/documentos/infrastructure/plantillas_ingreso.py) líneas 57-91.
- Esa información se guarda en `documentos.ValoresDocumentoModel` por expediente y plantilla, **no** en `datos_ventana2` — [documentos_expediente_orm.py](BACKEND/apps/postulacion/infrastructure/documentos_expediente_orm.py) líneas 1-13.
- Captación puede ver los valores de esos formularios en la pestaña «Documentos» — [seccion-documentos.tsx](NextJS/src/modules/captacion/ui/components/seccion-documentos.tsx) líneas 64-96.
- Al promover, `estudios` se copia a `FormacionAcademicaModel` y `antecedentes` a `AntecedenteServicioModel`; los campos de la Oferta **no** se copian — [promotor_empleado_orm.py](BACKEND/apps/postulacion/infrastructure/promotor_empleado_orm.py) líneas 306-322.
- El modelo de cargo no tiene requisitos académicos ni perfil: solo denominación, código, dependencia, grado, nómina y estatus — [cargo_models.py](BACKEND/apps/cargos/infrastructure/models/cargo_models.py) líneas 7-136.

### Inferences
- La secuencia real impide usar formación/experiencia como filtro de selección: cuando llegan, el expediente ya pasó Presupuesto y Dirección General. Lo único que Captación puede evaluar antes es identidad/contacto + psicofísico.
- La experiencia privada existe, pero como texto dentro de un PDF, sin campos estructurados ni forma de filtrarla o compararla; además el modelo de ficha solo tiene `AntecedenteServicioModel` (organismos públicos).
- Sin perfil de cargo, aunque la V2 llegara antes, no habría contra qué comparar el nivel académico.

### Gaps
- No se encontró un campo de «años de experiencia» calculado ni de «nivel académico más alto» persistido en el expediente; se deduce de la lista de estudios (el primero se usa como «mayor» para documentos: [documentos_expediente_orm.py](BACKEND/apps/postulacion/infrastructure/documentos_expediente_orm.py) líneas 82-84, pero no se ordena explícitamente).
- No hay evidencia documental adjunta de títulos/notas: los documentos del expediente son formularios generados y firmados por clic, no cargas del postulante.

## Conteos actuales de la base (solo agregados)

### Takeaway
La base viva tiene 132 expedientes y 132 postulantes, casi todos creados en noviembre de 2026. 117 tienen V1 y solo 20 tienen V2; 18 tienen foto. El uso de campos de V1 es mínimo (0 contactos de emergencia, 0 direcciones, 1 estado civil) y la V2 está mayormente vacía en lo académico/laboral (9 con estudios, 0 con cursos, antecedentes o idiomas, 1 con RIF, 0 con familiares reales). Los 8 expedientes `CONTRATADO` no tienen `Employee`, y ningún `Employee` tiene `origen_expediente`: son datos de QA, no un histórico de promociones.

### Cited Findings
- Totales: 132 expedientes, 132 postulantes (`select count(*) from postulacion_expediente; select count(*) from postulacion_postulante;`).
- Por estado: `EN_PRESUPUESTO` 37, `EXPIRADO` 25, `APROBADO` 20, `EN_CORRECCION_DATOS` 17, `ENVIADO_CAPTACION` 11, `CONTRATADO` 8, `RECHAZADO_DIRECCION` 5, `EN_REVISION_FINAL` 5, `PRE_REGISTRADO` 2, `LISTO_PARA_ASIGNAR` 1, `EN_CAPTURA` 1. No hay `RECHAZADO_CAPTACION`, `DESISTIDO`, `EN_DIRECCION_GENERAL`, `EN_CORRECCION_CARGO` ni `DIFERIDO_PRESUPUESTO`.
- Ventana: V1 112, V2 20. Con `datos_ventana1` no vacío: 117; con `datos_ventana2` no vacío: 20; con foto: 18.
- Claves V1 presentes: `fecha_nacimiento` 117, `sexo` 112, `nacionalidad` 99, `estado_civil` 1, `telefono_alterno` 0, `contacto_emergencia` 0, `direccion_habitacion` 0.
- Claves V2 presentes: `familiares` 20 (pero 0 con lista no vacía), `sin_familiares` 20 (20 en `true`), `vivienda` 20, `salud` 20, `tallas` 20, `estudios` 9, `cursos` 1 (0 con lista no vacía), `antecedentes` 1 (0 con lista no vacía), `idiomas` 1 (0 con lista no vacía), `rif` 1, `trabajo_antes_en_conatel` 0.
- Por estado con V2 y estudios: `EN_REVISION_FINAL` 5/5 con estudios; `CONTRATADO` 2/8; `EXPIRADO` 2/6; `LISTO_PARA_ASIGNAR` 0/1.
- Psicofísico: 97 registros, **todos `APTO`**. Cobertura por estado: `EN_PRESUPUESTO` 37/37, `APROBADO` 20/20, `EN_CORRECCION_DATOS` 14/17, `CONTRATADO` 8/8, `EN_REVISION_FINAL` 5/5, `RECHAZADO_DIRECCION` 5/5, `EXPIRADO` 6/25, `ENVIADO_CAPTACION` **1/11**, `PRE_REGISTRADO` 0/2, `EN_CAPTURA` 0/1.
- Fichas de empleado: 1024 `Employee`, 0 con `origen_expediente`; 3 empleados distintos con `formacion_academica`; 2 con `antecedentes_servicio`; 2 filas en `perfil_salud`; 2 en `perfil_fisico`; 1 en `contacto_emergencia`; 306 filas en `datos_vivienda`, todas ligadas a un `Employee` y ninguna a un familiar. Como no hay promociones registradas, esas filas son de personal ya existente, no de este flujo.
- Los 8 `CONTRATADO` no tienen fila en `Employee` ni por cédula directa ni por comparación solo-dígitos.
- Aperturas por mes: 2026-11 = 131, 2026-12 = 1.

SQL utilizado (todas de solo lectura):

```sql
-- Totales
select count(*) from postulacion_expediente;
select count(*) from postulacion_postulante;

-- Distribución por estado y ventana
select estado, count(*) from postulacion_expediente group by 1 order by 2 desc;
select ventana, count(*) from postulacion_expediente group by 1 order by 1;

-- Cobertura y claves de V1
select count(*) filter (where datos_ventana1 <> '{}'::jsonb) as con_v1,
       count(*) filter (where datos_ventana2 <> '{}'::jsonb) as con_v2,
       count(*) filter (where foto_clave <> '') as con_foto
from postulacion_expediente;

select k as clave_v1, count(*) filter (where e.datos_ventana1 ? k) as expedientes
from postulacion_expediente e,
     unnest(array['fecha_nacimiento','sexo','nacionalidad','estado_civil',
                  'direccion_habitacion','telefono_alterno','contacto_emergencia']) k
where e.datos_ventana1 <> '{}'::jsonb
group by 1 order by 2 desc;

-- Claves y contenido de V2
select k as seccion_v2, count(*) filter (where e.datos_ventana2 ? k) as expedientes
from postulacion_expediente e,
     unnest(array['familiares','sin_familiares','vivienda','salud','tallas','estudios','cursos',
                  'sin_cursos','trabajo_antes_en_conatel','antecedentes','sin_antecedentes',
                  'idiomas','sin_idiomas','rif']) k
where e.datos_ventana2 <> '{}'::jsonb
group by 1 order by 2 desc;

select
 count(*) filter (where datos_ventana2 ? 'familiares'
                    and jsonb_array_length(datos_ventana2->'familiares') > 0) as con_familiares,
 count(*) filter (where datos_ventana2->>'sin_familiares' = 'true') as declara_sin_familiares,
 count(*) filter (where jsonb_array_length(coalesce(datos_ventana2->'cursos','[]'::jsonb)) > 0) as con_cursos,
 count(*) filter (where jsonb_array_length(coalesce(datos_ventana2->'antecedentes','[]'::jsonb)) > 0) as con_antecedentes,
 count(*) filter (where jsonb_array_length(coalesce(datos_ventana2->'idiomas','[]'::jsonb)) > 0) as con_idiomas,
 count(*) filter (where datos_ventana2 ? 'rif') as con_rif
from postulacion_expediente where datos_ventana2 <> '{}'::jsonb;

-- Psicofísico por estado
select e.estado, count(*) as total, count(r.id) as con_psicofisico
from postulacion_expediente e
left join postulacion_resultado_psicofisico r on r.expediente_id = e.id
group by 1 order by 2 desc;

select resultado, count(*) from postulacion_resultado_psicofisico group by 1;

-- Fichas de empleado
select count(*) as empleados, count(*) filter (where origen_expediente is not null) as con_origen
from "Employee";
select count(distinct fa."empleadoId") from formacion_academica fa;
select count(distinct a."empleadoId") from antecedentes_servicio a;
select count(*) from datos_vivienda;
select count(*) from perfil_salud;
select count(*) from perfil_fisico;
select count(*) from contacto_emergencia;

-- Configuración vigente
select clave, valor from configuracion_parametro_sistema where clave like 'captacion%' order by 1;

-- Comprobación de la inconsistencia de estado civil
select 'Unión estable de hecho' ilike 'Union Estable de Hecho' as coincide;
select datcollate from pg_database where datname = 'GATH';
```

### Inferences
- La V2 aparece solo en 20 expedientes porque se abre después de Dirección General; 20 `APROBADO` + 5 `EN_REVISION_FINAL` + algunos `CONTRATADO`/`EXPIRADO` explican el orden de magnitud.
- 10 de 11 expedientes en `ENVIADO_CAPTACION` no tienen psicofísico: con la configuración actual (`psicofisico_obligatorio = true`) están bloqueados para «Abrir hacia Presupuesto» hasta que Captación registre el resultado.
- El dato de `estado_civil` (1 de 117) y la ausencia total de contacto/dirección en V1 son más consistentes con una carga masiva de prueba que con el uso real del formulario; no deben leerse como «los postulantes no usan esos campos».

### Gaps
- No hay expedientes en `EN_DIRECCION_GENERAL` ni `RECHAZADO_CAPTACION`, por lo que la base no permite observar esos pasos.
- No se puede validar la calidad de la copia a `Employee` con datos vivos: no hay ninguna promoción real registrada (`origen_expediente` vacío en los 1024 empleados).

## Brechas entre lo que Captación debería evaluar y lo que los formularios recogen

### Takeaway
Las brechas principales son de **momento** y de **estructura**: la formación y la experiencia se capturan después de la aprobación del ingreso; la experiencia privada y las aspiraciones salariales solo existen como texto en la Oferta de Servicios; no hay requisitos de cargo, puntaje, baremo, entrevista ni evidencias documentales. Captación decide la primera compuerta con identidad, contacto y psicofísico, y la revisión final con datos que ya no cambian la decisión de fondo.

### Cited Findings
- El expediente no tiene ningún campo de evaluación/puntaje: sus campos son número, estado, propuesta de cargo/oficina, ventanas, observaciones, `datos_ventana1`, `datos_ventana2`, foto y flags de configuración — [expediente_models.py](BACKEND/apps/postulacion/infrastructure/models/expediente_models.py) líneas 21-62.
- Los documentos del ingreso son formularios propios/terceros (Oferta, HCM, Caja de Ahorro, Declaración Jurada, Autorización de datos) firmados por clic; no incluyen carga de títulos ni notas — [sembrar_plantillas_documentos.py](BACKEND/apps/documentos/management/commands/sembrar_plantillas_documentos.py) líneas 34-47.
- La decisión de rechazo es discrecional y con motivo obligatorio; el NO_APTO solo «sugiere» rechazo — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) líneas 173-174; [acciones.py](BACKEND/apps/postulacion/domain/services/acciones.py) líneas 117-126.
- La revisión final no exige documentos completos ni coherencia entre V2 y PDF: `EN_REVISION_FINAL → LISTO_PARA_ASIGNAR` no tiene guardas — [maquina_estados.py](BACKEND/apps/postulacion/domain/services/maquina_estados.py) línea 196.
- La V2 exige estudios al enviar, pero no exige que el estudio sea el «mayor» ni que tenga fechas/título — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 98-102 y 414-420.
- El catálogo de cargos no tiene requisitos, competencias ni nivel académico requerido — [cargo_models.py](BACKEND/apps/cargos/infrastructure/models/cargo_models.py) líneas 7-136.
- La experiencia estructurada es solo de Administración Pública (organismo del catálogo de organización) — [datos_ventana2.py](BACKEND/apps/postulacion/domain/services/datos_ventana2.py) líneas 66-70.
- La oferta de servicios sí recoge experiencia privada, sueldo aspirado, licencia, referencias, etc., pero como campos propios del documento — [plantillas_ingreso.py](BACKEND/apps/documentos/infrastructure/plantillas_ingreso.py) líneas 57-91.

### Inferences
- Si el objetivo es que Captación «evalúe» antes de enviar a Presupuesto, el flujo actual no lo permite: habría que mover total o parcialmente la captura académica/laboral a la V1 (o abrir una etapa de evaluación antes de Presupuesto) y definir criterios.
- Si el objetivo es que la revisión final sea una verificación real, faltan guardas y una lista de comprobación (documentos firmados, coherencia V2 vs Oferta, evidencias de título/experiencia).
- La duplicación V2/RRHH sugiere que el modelo de datos de la ficha es el destino correcto, pero la captura debería ocurrir una sola vez y en el momento que el negocio decida.

### Recomendaciones (no implementadas; no verificadas en código)
1. **Corregir el estado civil** para que «Unión estable de hecho» coincida con el catálogo (normalizar el catálogo o mapear la opción en el frontend/backend) y hacer que la promoción falle con un error visible si un valor de V1 no se puede mapear, en lugar de descartarlo.
2. **Definir el momento de la evaluación.** Si Captación debe filtrar por formación/experiencia, capturarlas en la V1 (o en una etapa previa a Presupuesto) o permitir que Captación las solicite antes de abrir el expediente.
3. **Estructurar la experiencia privada** (empresa, cargo, funciones, fechas) y las aspiraciones salariales como campos, no solo como texto de la Oferta; decidir si se copian a la ficha.
4. **Añadir criterios objetivos**: requisitos por cargo (nivel académico, años de experiencia, competencias), puntaje/baremo del psicofísico o de la entrevista, y una lista de verificación de la revisión final con guardas.
5. **Unificar el contacto de emergencia**: permitir N contactos en la V1 con nombres/apellidos separados, o eliminar el contacto de la V1 y capturarlo solo en la ficha; definir qué pasa en reingreso.
6. **Eliminar o cablear `direccion_habitacion`**: o se pide en la V1 y se copia, o se quita del esquema y de la vista de Captación para no mostrar un campo siempre vacío.
7. **Adjuntar evidencias** (título, notas, constancias laborales) si la evaluación debe apoyarse en documentos, y vincularlas al expediente.
8. **Actualizar el resumen de contratación** para que mencione también estudios, cursos, antecedentes, idiomas y RIF.

### Gaps
- No se definió con el área usuaria qué criterios concretos debe evaluar Captación (perfil, puntajes, ponderaciones); sin eso, las recomendaciones 2-4 son de diseño, no de implementación.
- No se auditó el proceso de negocio fuera del sistema (entrevista, verificación de referencias, aplicación del test), por lo que no se sabe qué parte de la evaluación ocurre en papel y debería reflejarse en GATH.

# Reconstruir el catálogo de tallas sin borrar historia

El catálogo de tallas de GATH **no es apto para producción tal como está**. De sus 115 filas y nueve combinaciones región-prenda, solo las camisas/chaquetas LATAM y EUR y el pantalón EUR resisten una lectura estándar; el zapato LATAM 16–46 y el zapato US 5–13.5 están defectuosos, y el resto queda incompleto. La etiqueta «LATAM» no representa un sistema latinoamericano: los números 16–46 son **puntos París europeos** y 16–30 son tallas infantiles/juveniles, no adultas. La auditoría de la base conectada encontró solo **2 perfiles físicos y 8 filas referenciadas**, pero ese dato no autoriza a tratar la producción como vacía: el catálogo se reconstruyó fuera del repositorio y la tabla pudo vaciarse antes; el plan debe empezar por un **inventario read-only en producción**. La corrección segura es congelar ediciones, preservar los IDs referenciados, declarar **un solo sistema por registro** con LATAM como opción por defecto, y abrir la ventana de actualización **solo después** de corregir catálogo y validaciones.

*Convención del informe: los hechos verificados se citan con la consulta, el archivo o la URL; las inferencias se identifican como tales; los vacíos se declaran al final de cada sección. Las cifras de la base local provienen de la auditoría SQL del 2026-12-09 y no exponen nombres ni cédulas.*

## Dos listas resisten y dos están rotas: veredicto prenda por prenda

| Región | Prenda | Valores actuales | Veredicto | Qué falla |
|---|---|---|---|---|
| LATAM | Camisa / Chaqueta | XS, S, M, L, XL, XXL, 3XL | **Aceptable como etiqueta, insuficiente como dato** | Sin tabla de pecho en cm ni género; no coincide con la única norma venezolana (cuello en pulgadas) |
| LATAM | Pantalón | 28, 30, 32, 34, 36, 38, 40 | **Aceptable solo como cintura US en pulgadas** | Sin largo (inseam); techo 40 in deja fuera 42–44 |
| LATAM | Zapato | 16–46 (31 valores) | **No apto** | Es numeración EUR/París; 16–30 son infantiles/juveniles |
| US | Camisa / Chaqueta | XXS, XS, S, M, L, XL, XXL | **Aceptable con reservas** | XXS es raro en hombre; sin cm; no cubre 3XL–5XL |
| US | Pantalón | 28, 30, 32, 34, 36, 38, 40 | **Aceptable como cintura, incompleto** | Sin inseam; faltan 42 y 44 |
| US | Zapato | 5, 6, 7, 8, 8.5, 9.5, 10, 10.5, 11, 12, 12.5, 13.5 | **No apto** | Secuencia irregular: faltan 5.5, 6.5, 7.5, 9, 11.5 y 13 |
| EUR | Camisa / Chaqueta | 44, 46, 48, 50, 52, 54, 56 | **Coherente** | Es pecho/2 (88–112 cm) = S–XL de hombre; no cubre mujer 36–42 ni pecho >112 |
| EUR | Pantalón | 36, 38, 40.5, 42, 44, 46, 48 | **Parcialmente coherente** | Solo como cintura/2 (72–96 cm); **40.5 es inválido** y falta 40 |
| EUR | Zapato | 35.5, 38.5, 40, 41, 42, 43, 44, 45, 46 | **Parcial** | 40–46 es una rejilla masculina perfecta; 35.5/38.5 están fuera de patrón y falta 36–39 |

La lectura decisiva es que **la «región» del catálogo no describe un país ni una norma, sino una convención de numeración** —y no está declarada en ninguna parte—. Camisa y chaqueta comparten exactamente la misma matriz, de modo que cualquier corrección debe aplicarse a ambas. El pantalón LATAM y el US son idénticos (28–40), lo que confirma que el sufijo regional no aporta información: el mismo número puede ser cintura en pulgadas, talla retail europea o media cintura en centímetros. En zapato la incoherencia es mayor: LATAM llega a 46, US llega a un equivalente EUR ≈48 (13.5) y EUR termina en 46, así que **ninguna de las tres listas cubre el mismo universo de pies**.

**LATAM.** XS–3XL es la convención comercial internacional más plausible para dotación venezolana, pero una letra sin medida no es verificable por el trabajador ni por el proveedor. La única norma venezolana de talla de prendas superiores usa cuello en pulgadas, no letras. El pantalón 28–40 solo tiene sentido como cintura en pulgadas; su techo es bajo para una plantilla que ofrece 3XL, y no existe el largo, que en la convención estadounidense es parte obligatoria de la talla.

**US.** Las letras XXS–XXL son una progresión válida, pero el XXS estadounidense de referencia (pecho ~86–89 cm) equivale al XS europeo y su disponibilidad en uniformes masculinos es limitada; el hueco real está arriba, en 3XL–5XL. El pantalón 28–40 cubre cinturas de ~71–102 cm, pero la escala comercial publicada llega a 44 y el largo se numera aparte (25/26 a 36 in). El zapato es el punto más débil: la serie salta medias tallas de venta masiva —sobre todo la 9, una de las más vendidas— e incluye 13.5, que la mayoría de las marcas no surte. Además, 5 y 6 se solapan con juventud (5Y/6Y) y mujer (6–6.5), y el catálogo no lo declara ([Clothing sizes](https://en.wikipedia.org/wiki/Clothing_sizes); [Shoe size](https://en.wikipedia.org/wiki/Shoe_size); [Brannock Device](https://en.wikipedia.org/wiki/Brannock_Device)).

**EUR.** 44–56 cae exactamente sobre siete escalones de 4 cm de la rejilla de pecho de EN 13402-3: 44 = 88 cm, 48 = 96, 52 = 104, 56 = 112. Es una serie de hombre adulto, no infantil ni femenina; su objeción es que omite la medida en cm y el género, y que no cubre mujeres pequeñas ni pechos mayores de 112 cm. El pantalón 36–48 solo es coherente si el número es **cintura/2**: 36 = 72 cm … 48 = 96 cm, siete escalones consecutivos de la rejilla de cintura. Bajo la convención retail europea, 36 y 38 (W26/W28) quedan fuera del rango adulto masculino. **40.5 no existe como talla de pantalón en ningún sistema europeo**: rompe la progresión entera, cae en 81 cm —entre los escalones 80 y 84— y es casi con certeza un error de captura de «40». El zapato 40–46 es una rejilla masculina perfecta de siete tallas enteras; 35.5 (pie 223 mm) y 38.5 (243 mm) son tallas válidas pero anómalas: son las dos únicas medias de la lista y dejan un hueco de tres tallas (36–38) precisamente donde se concentra el calzado de mujer adulta ([EN 13402](https://en.wikipedia.org/wiki/Joint_European_standard_for_size_labelling_of_clothes); [ISO/TS 19407](https://en.wikipedia.org/wiki/Shoe_size); [H&M men](https://id.hm.com/en/pages/size-guide-men)).

## La «LATAM» de 16 a 46 es una serie europea con tallas de niño

Venezuela **no tiene una norma obligatoria de numeración de calzado adulto ni de talla de pantalón**. El catálogo oficial del Centro de Documentación de SENCAMER contiene un solo registro que responde a «tallas»: la **Norma Venezolana COVENIN 1214:1977, «Tallas para camisas de hombres»**, de 11 páginas, elaborada por el Subcomité SC3 de Etiquetado del CT1 Textil ([registro OPAC 3883](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=3883)). Su texto clasifica por tipo de cuerpo («esbelto, normal, corpulento, gordo») y por uso, y talla por **contorno de cuello en pulgadas**: 13¾, 14, 15¾, 16, 17¾, 18, con la aclaración de que las medidas «no son medidas corrientes» y que en la práctica se engloban en 14, 16 y 18 ([texto COVENIN 1214-77](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-retrieve-file.pl?id=be1e59c0cb4202b7c8e5edb3f8963870)). Es una norma de 1977, estructuralmente incompatible con un desplegable XS–3XL y sin evidencia de uso en compras actuales.

La búsqueda de «calzado» en el mismo catálogo devuelve 17 registros de seguridad industrial, terminología del cuero, botas de PVC y etiquetado, **ninguno de designación de talla** ([búsqueda SENCAMER](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-search.pl?q=calzado)). «Prendas de vestir» devuelve 25 registros de etiquetado —contenido de fibras, símbolos de cuidado— y no de numeración ([búsqueda SENCAMER](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-search.pl?q=prendas+de+vestir)). Lo que sí es obligatorio es **etiquetar**: el Reglamento Técnico de Etiquetado de Calzado (Gaceta Oficial 6.695 del 22/04/2022) y el de prendas de vestir (Gaceta Oficial 42.419 del 15/07/2022) exigen información mínima en la etiqueta, no un sistema numérico de tallas ([registro 2479](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=2479); [registro 84](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=84)). En el plano internacional, ISO 8559-1:2017 define cómo medir el cuerpo y ISO/TS 19407 convierte sistemas de calzado; ambas son voluntarias y definitorias, no imponen un catálogo ([ISO 8559-1](https://www.iso.org/standard/61686.html); [ISO/TS 19407](https://www.iso.org/standard/83106.html)).

Sobre el calzado, la aritmética es concluyente. El sistema continental usa el **punto París de 2/3 cm**; la talla es la longitud de la horma y la serie es continua entre niños y adultos. En la tabla ISO/TS 19407, **16 corresponde a un pie de 95 mm** —un niño pequeño—, 23 a 145 mm (preescolar) y el calzado adulto arranca en 210 mm (EUR 33.5). El tramo adulto de mujer va de 210 a 285 mm (EUR ~33–44) y el de hombre de 245 a 310 mm (EUR ~38–48) ([Shoe size, tablas ISO](https://en.wikipedia.org/wiki/Shoe_size)). Por tanto, en la lista «LATAM»:

- **16–30 son infantiles/juveniles** (pie ≈95–190 mm; 28–30 ronda los 8–10 años).
- **31–35 son transicionales**: juvenil grande o adulto muy pequeño; 34/35 sirven a mujeres de pie pequeño.
- **36–46 es el núcleo adulto real**; 36–42 cubre mujer y hombre de pie pequeño, y 39–46 es el núcleo masculino.
- Un rango adulto unisex defendible para dotación venezolana es **36–46**, con **34/35** para mujeres pequeñas y 47–48 solo por pedido especial.

La hipótesis de que «16 era un 36 truncado» **no se sostiene**: el catálogo contiene 16…46 completos, incluido el 36 (id 211). El defecto no es un dígito perdido, sino una serie infantil y adulta fusionada bajo una etiqueta regional que no le corresponde. Llamarla «LATAM» es doblemente engañoso: no hay norma latinoamericana y la numeración es europea. La etiqueta correcta es **«EUR / punto París»** o, mejor, talla + **largo de pie en cm**, que es la única magnitud que el trabajador puede verificar y el proveedor no puede reinterpretar.

**Vacíos de esta sección.** No se localizó un pliego de dotación venezolano que fije qué rangos compra realmente el Estado; la conclusión se apoya en la coherencia numérica de la serie y en la ausencia documentada de norma, no en un catálogo de proveedor. Tampoco se leyó página por página el reglamento de etiquetado de 2022, solo su alcance, así que no se afirma que exija o deje de exigir la talla en la etiqueta.

## La auditoría local vio 2 perfiles; la producción no se puede suponer vacía

| Métrica de la base conectada | Valor | Lectura |
|---|---:|---|
| Filas del catálogo | **115** | LATAM 52, US 33, EUR 30; camisa 21, pantalón 21, zapato 52, chaqueta 21 |
| Perfiles físicos | **2** | Ambos de empleados; 0 de familiares |
| Filas de talla referenciadas | **8 de 115 (7 %)** | 107 filas no se usan nunca |
| Perfiles mixtos de región | **1** | Empleado 11888: US en camisa/pantalón/chaqueta + LATAM en zapatos |
| Tallas infantiles asignadas | **0** | Ningún zapato LATAM 16–30 usado en la muestra |
| Nulos / huérfanos / duplicados por dueño | **0 / 0 / 0** | El esquema permite nulos y no tiene `UNIQUE` por dueño |
| Cobertura | **2 de 1.024 empleados (0,20 %); 0 de 2.538 familiares** | No es un censo de demanda |
| Grupos de valores repetidos entre regiones | **26 grupos / 54 filas** | `S`, `M`, `32`, `36`, `40`… identifican cuerpos distintos |

El dato de **2 perfiles** es una foto de la base conectada, no un censo de producción. La propia auditoría documenta que el catálogo se creó fuera de este repositorio: el dump previo a la migración ya traía las mismas 115 filas (ids 128–242) y **cero perfiles**, con la secuencia de `perfil_fisico` en 3.043, lo que sugiere que la tabla tuvo miles de altas y se vació en el sistema legado (`migrar/respaldos/NUEVABD-GATH_pre-migracion_20260818_154845.sql:17619-17622, 20926-21042, 23407-23408`). Si la producción real tiene muchas tallas en uso —como indica el usuario—, las explicaciones plausibles son que la base conectada es local/QA, que producción vive en otra instancia, o que los perfiles se depuraron después de una exportación. **Ninguna de esas hipótesis se resuelve con la evidencia actual**, y por eso el plan no puede asumir uso bajo ni ejecutar borrados masivos.

El riesgo principal no es limpiar 8 referencias: es el diseño. La tabla `Talla` y sus catálogos son **espejos `managed=False`** (`BACKEND/apps/personal/infrastructure/models/catalogos_soporte_models.py:141-192`), así que las migraciones de Django no las crean ni las alteran; cualquier cambio exige DDL explícito y coordinado. Las cuatro FK de `perfil_fisico` y las FK de `Talla` hacia región y prenda son **`NO ACTION` diferidas** en PostgreSQL y **`PROTECT`** en Django: borrar una talla referenciada falla con 409, y borrar una región o prenda con tallas también falla. Editar una talla por `PUT` **sí funciona** y conserva el ID, pero reescribe en silencio el significado histórico del perfil: un `40.5` que hoy significa 81 cm pasaría a significar 80 cm sin que el trabajador lo sepa (`BACKEND/apps/personal/infrastructure/repositories/repo_catalogos_soporte_orm.py:259-331`; `.../presentation/views/catalogos_soporte_views.py:474-492`).

Tampoco existe un campo de **género o unisex** en el catálogo ni en el perfil físico. El expediente del empleado tiene `sexoId` (`BACKEND/apps/personal/infrastructure/models/personal_models.py:22-27`), pero ni `Talla` ni `perfil_fisico` declaran si una talla es de hombre, mujer o unisex, y ninguna pantalla usa el sexo para filtrar. Eso explica que un catálogo con calzado «de mujer» (35.5/38.5) no tenga 36–39, y que un `S` de camisa pueda ser el `S` de dos curvas distintas. Tampoco hay columna `activo`: hoy «desactivar» solo se puede hacer borrando o cambiando el valor, ambas operaciones peligrosas.

Las rutas de escritura agravan el problema. Los serializers de empleado y familiar aceptan **cualquier ID de `Talla`** —incluido un zapato en el campo de camisa— porque usan `TallaModel.objects.all()` sin validar prenda ni región (`BACKEND/apps/personal/infrastructure/serializers/empleado_escritura_serializers.py:179-188`; `BACKEND/apps/familiares/presentation/serializers/familiares_serializers.py:132-143`). La carga masiva resuelve por **valor**, no por región: el importador de expediente cachea `{valor_normalizado: objeto}` y asigna cuatro tallas **por posición** en una sola columna, sin validar prenda ni región (`BACKEND/apps/personal/infrastructure/importadores/carga_masiva_expediente.py:155, 281-289`); el importador de aplicación usa `.first()` sin `order_by`, de modo que ante un valor repetido elige una región arbitraria (`BACKEND/apps/carga_masiva/infrastructure/aplicacion_personales.py:186-205`). La plantilla Excel deduplica por valor con `dict.fromkeys`, pierde la región y **ni siquiera incluye chaqueta** (`.../plantilla_excel.py:159-164`). Hay una prueba que exige que no haya etiquetas repetidas en las plantillas, lo que consagra la ambigüedad en lugar de resolverla.

En pantalla, **ninguna vista filtra por región**. Postulación (Ventana 2) es la única que desambigua en el texto (`valor (REGION)`) y valida la prenda en backend; registro, edición y familiar muestran la región como encabezado de grupo; autogestión, catálogos admin, carga masiva, PDFs y «Mi expediente» **no la muestran en absoluto**. El resultado es que el mismo `40` impreso en un PDF no dice si es LATAM o EUR, y que un trabajador en autogestión elige entre 21 filas de camisa con 6 etiquetas repetidas sin ver la región (`NextJS/src/modules/autogestion/ui/solicitudes/selector-catalogo.tsx:130`; `BACKEND/apps/autogestion/infrastructure/repositories/repo_catalogos_lectura_orm.py:68-72`). El orden además es lexicográfico (`order_by('valor')`), así que el calzado US se muestra `10, 10.5, 11, 12, 12.5, 13.5, 5, 6…` y las camisas `3XL, L, M, S, XL, XS, XXL`.

**Vacío crítico.** `perfil_fisico` no tiene `created_at` ni `updated_at`, y `audit_log`/`auditoria_log` no registran eventos de talla, así que no se puede saber quién cambió qué ni cuándo. El inventario de producción debe incluir, por tanto, un mecanismo de trazabilidad nuevo, no confiar en el histórico.

## Plan de corrección en cinco fases

| Fase | Objetivo | Entregable | Puerta de salida |
|---|---|---|---|
| **0. Congelar e inventariar** | Saber qué hay realmente en producción antes de tocar nada | Inventario read-only, backup, mapa de filas referenciadas/mixtas/infantiles/legacy | Conteos reconciliados y aprobados por RRHH + TI |
| **1. UI/UX** | Un solo sistema por registro, visible y filtrado | Selector de región, etiqueta `valor (REGION)`, filtros por región+prenda en los cuatro selectores y en todas las salidas | Ninguna pantalla permite mezclar regiones |
| **2. Catálogo** | Rangos adulto definidos y filas inválidas neutralizadas | Metadatos de sistema/segmento/género/medida/activo; filas nuevas; archivo de legacy | Catálogo activo sin infantiles ni valores inválidos |
| **3. Migración** | Corregir datos sin perder historia | Tabla de mapeo origen→destino, perfiles mixtos marcados, IDs antiguos conservados | 100 % de referencias reconciliadas |
| **4. Ventana de actualización** | Que el trabajador corrija lo heredado sin propagar errores | Flujo de corrección con aviso, guía de medidas y auditoría | 0 selecciones nuevas inválidas |
| **5. Pruebas y despliegue** | Cerrar con métricas, piloto y rollback probado | Batería de tests, tablero, acta de cierre | Criterios de aceptación cumplidos |

### Fase 0: congelar, respaldar e inventariar producción

La primera acción no es un `UPDATE`: es **bloquear la edición del catálogo** (permiso temporal sobre `PUT/POST/DELETE` de tallas, regiones y prendas) y ejecutar un inventario de solo lectura contra producción. El inventario mínimo debe responder: filas por región y prenda; filas referenciadas y su distribución; perfiles con las cuatro tallas completas, incompletas o nulas; perfiles **mixtos** (región distinta entre campos); perfiles con zapato LATAM 16–30; perfiles con tallas que no existen o están inactivas; duplicados por dueño; cobertura real de empleados y familiares; y conteo por origen (empleado vs. familiar). Como no hay `created_at`, hay que cruzar con `Employee.fecha_actualizacion`, `origen_expediente` y los logs disponibles, aceptando que la fecha exacta de captura es un vacío.

El entregable es un **CSV/hoja de inventario con IDs**, no nombres ni cédulas, más un `pg_dump` completo y un export separado de `Talla`, `RegionTalla`, `TipoPrenda` y `perfil_fisico`. La comparación entre producción y la base local debe explicar la diferencia entre «2 perfiles» y «muchas tallas en uso» antes de cualquier decisión. Si producción no es accesible desde este entorno, la fase termina con un procedimiento firmado para que el equipo de infraestructura lo ejecute y devuelva los agregados.

### Fase 1: una región por registro, visible en todas partes

La decisión de UX es convertir la región en un **atributo del registro**, no en una etiqueta implícita del valor. El formulario debe pedir primero el sistema (LATAM por defecto, US, EUR —o el valor de un parámetro configurable por institución) y luego filtrar los cuatro selectores a esa región y a la prenda correcta. Si un trabajador necesita excepciones legítimas —camisa US y zapato EUR—, se modelan con **equivalencias en cm**, no mezclando etiquetas: la mezcla de regiones es un dato ambiguo, no una preferencia.

El cambio debe replicarse en un solo patrón visual y de datos en: registro (paso 6), diálogo de actualización de vestimenta, mini-expediente de familiar, autogestión, catálogos admin, plantilla y aplicación de carga masiva, PDFs de empleado/pasivo/documentos y «Mi expediente». Postulación ya es la implementación de referencia: incluye la región en el DTO y en la etiqueta, ordena por prenda/región/valor y valida la prenda en backend. Archivos impactados: `NextJS/src/modules/personal/ui/registrar/paso-physical-profile.tsx`, `.../dialogs/form-physical-profile-update-dialog.tsx`, `NextJS/src/modules/familiares/ui/familiar-perfil-fisico.tsx`, `NextJS/src/modules/autogestion/ui/solicitudes/selector-catalogo.tsx`, `.../mi-expediente-view.tsx`, `NextJS/src/modules/catalogos/ui/catalogos-page.tsx` y sus columnas/diálogo, `BACKEND/apps/carga_masiva/infrastructure/plantilla_excel.py`, `.../carga_masiva_expediente.py`, `.../aplicacion_personales.py`, `BACKEND/apps/personal/infrastructure/pdf_empleado.py`, `BACKEND/apps/pasivos/infrastructure/pdf_pasivo.py` y `BACKEND/apps/documentos/infrastructure/proveedor_trabajador.py`.

Mientras existan valores heredados, la pantalla debe **mostrarlos con una advertencia** («talla heredada: no pertenece al catálogo activo; actualícela») y no borrarlos silenciosamente. El diálogo de edición necesita un `respaldo`: hoy, si el ID guardado no está en la lista filtrada, el selector queda vacío. También hay que corregir el orden numérico y eliminar o reparar la pantalla muerta `expediente-campos.tsx`, que recibe el catálogo vacío y repetiría cuatro selectores sin filtro si se reactivara.

### Fase 2: limpiar el catálogo sin editar IDs referenciados

La regla de oro es simple: **nunca se cambia el valor de una fila referenciada**. Un `PUT` sobre `40.5` para convertirlo en `40` haría que todos los perfiles que apuntan a ese ID pasen de 81 cm a 80 cm sin auditoría. El procedimiento correcto es crear la fila nueva, migrar la referencia y marcar la vieja como `legacy`; el ID antiguo se conserva para la historia.

Para no alterar la tabla legacy con columnas nuevas, se recomienda una **tabla satélite** `talla_metadata(talla_id PK/FK, sistema, segmento, genero, medida_min_cm, medida_max_cm, activo, reemplazo_id)`. Es reversible, no altera la tabla legacy y permite que el catálogo siga funcionando si hay que volver atrás. Los valores a definir con RRHH son: rango adulto de camisa/chaqueta (¿XS–3XL? ¿hasta 5XL?), rango de pantalón (¿28–46 in? ¿o cintura en cm?), rango de zapato (¿36–46 con 34/35?), cobertura de mujer, vigencia de EUR y qué hacer con 31–35.

Las filas nuevas mínimas son: **EUR pantalón 40** (hoy no existe; solo está 40.5), **US zapato 5.5, 6.5, 7.5, 9, 11.5, 13**, y **EUR zapato 36, 37, 38, 39** si el catálogo es mixto. Si RRHH decide que EUR no se usa en Venezuela, no se borra: se marca inactivo y se conserva como historia. Las tallas infantiles 16–30 se archivan o se separan en un segmento `infantil`, no se eliminan: hoy no hay uso local, pero producción puede tener familiares y borrarlas impediría capturar hijos en el futuro.

### Fase 3: migrar datos con mapa explícito y validación cruzada

La migración debe ser un **mapa aprobado**, no una regla automática. Para cada grupo problemático se registra `origen_id → destino_id`, motivo, aprobador y fecha en una tabla `talla_migracion`. Los casos seguros se migran; los dudosos se marcan y se resuelven en la ventana. Un perfil con zapato LATAM 20 no se «convierte» a 36 por aritmética: se marca como infantil/erróneo y se le pide al trabajador o a RRHH el dato correcto.

La validación cruzada debe exigir que **las cuatro tallas de un perfil pertenezcan a la misma región** y que cada campo apunte a la prenda correcta. Esa regla se aplica en escritura (serializers, repositorios, importadores) y se reporta en lectura para los datos históricos. No se debe imponer como `CHECK` duro de base mientras existan perfiles legacy, porque bloquearía la corrección; primero se limpia, luego se evalúa la restricción. También conviene añadir `UNIQUE` por dueño o una restricción de exclusividad empleado/familiar: hoy nada impide dos perfiles para la misma persona, y `update_or_create` lanzaría `MultipleObjectsReturned`.

### Fase 4: abrir la ventana solo con el catálogo y la validación ya corregidos

La ventana de actualización es una oportunidad y un multiplicador de riesgo. Si se abre con 21 camisas y 6 etiquetas repetidas, miles de trabajadores pueden grabar una talla ambigua en una sola tarde; si se abre después de la Fase 1–3, el mismo esfuerzo sirve para corregir la historia. El orden es inequívoco: **catálogo activo + validación en escritura + pantallas con región, y solo entonces la ventana**.

El flujo debe permitir que un trabajador vea su talla heredada aunque esté fuera de rango, con un aviso claro y la opción de corregirla; no debe forzar una conversión silenciosa ni borrar el valor anterior. Debe ofrecer una guía de medidas en cm (pecho, cintura, largo de pie), una opción «no conozco mi talla» que no invente un valor, y registro de auditoría de quién cambió qué y cuándo. RRHH necesita un guion de soporte y una lista de casos frecuentes (por ejemplo, mujer que usa 37 y solo ve 35.5/38.5; hombre que usa 9 y no encuentra su talla). Al cierre de la ventana se congela de nuevo, se reconcilia el inventario y se mide cuántos perfiles quedaron completos, mixtos o legacy.

### Fase 5: pruebas, métricas, despliegue y rollback

Las pruebas mínimas son: unitarias de serializer que rechazan un zapato en camisa y una región distinta; integración de los dos importadores con columna de región y rechazo de valores ambiguos; E2E de registro, edición, autogestión y PDF; y una prueba de que una talla inactiva no se ofrece pero sí se muestra si es legacy. Las métricas de salida son: porcentaje de perfiles completos, porcentaje legacy, porcentaje mixto, porcentaje con talla infantil, selecciones inválidas (debe ser 0), tiempo medio de actualización y errores de importación.

El despliegue va con **feature flag** (`tallas_region_mode`) para volver a la lectura anterior sin restaurar base, piloto con RRHH y 20–50 trabajadores, y luego apertura general. El rollback tiene dos niveles: apagar la bandera y restaurar el `pg_dump` si hubo migración de datos. Las filas antiguas no se borran hasta completar al menos dos ciclos de dotación; así el rollback es real y la auditoría puede reconstruir qué pasó.

## Qué hacer con cada grupo problemático

| Grupo | Por qué es problema | Decisión recomendada | Ejecución técnica | Riesgo si se hace mal |
|---|---|---|---|---|
| **LATAM zapato 16–30** | Son tallas infantiles/juveniles ofrecidas a adultos | Archivar/segmentar como `infantil`; excluir de flujos adultos; conservar filas | `activo=false` o `segmento='infantil'`; filtro por edad/rol si se capturan familiares | Borrar impide capturar hijos; dejar visibles permite que un adulto elija 20 |
| **LATAM zapato 31–35** | Zona transicional juvenil/adulto pequeño | Definir con RRHH: 34/35 para mujer pequeña; 31–33 juvenil | Etiquetar segmento y mostrar solo 34/35 en adulto | Mezclar juvenil con adulto sin aviso |
| **US zapato 5–6** | Se solapan con juventud (5Y/6Y) y mujer (6–6.5) | Etiquetar como unisex con equivalencia (US M5 = US W6.5 = EU 38) o iniciar hombre en 7 | Etiqueta compuesta y guía de medidas | Una mujer pide «5 de hombre» creyendo que es su 5 de mujer |
| **EUR pantalón 40.5** | No existe como talla de pantalón; 81 cm cae fuera de la rejilla 80/84 | Crear **40** (nuevo), migrar referencias y marcar 40.5 como legacy | Fila nueva + mapa `40.5→40` + `activo=false` en 40.5 | Editar el ID 40.5 cambia el significado histórico sin aviso |
| **EUR zapato 35.5 y 38.5** | Válidas pero fuera de patrón; dejan hueco 36–39 de mujer | Conservar y añadir 36, 37, 38, 39; declarar segmento mujer/unisex | Filas nuevas + metadatos de género | Catálogo «mixto» que no calza a la mayoría de las trabajadoras |
| **US zapato incompleto** | Faltan 5.5, 6.5, 7.5, 9, 11.5, 13; 13.5 es poco surtida | Completar la serie o recortarla de forma coherente; decidir si 13.5 se queda | Filas nuevas; orden numérico; validación de secuencia | Usuario de 9 exacta sin opción; devoluciones y mala selección |
| **Duplicados pantalón/camisa** | `S`, `32`, `36`, `40` existen en varias regiones y significan cuerpos distintos | No deduplicar por valor; mostrar región siempre; importadores exigen región | Etiqueta `valor (REGION)`; columna región en plantilla; validación | Un `36` de pantalón puede ser LATAM, US o EUR; el importador elige al azar |
| **Perfiles mixtos** | Un perfil combina US y LATAM (empleado 11888) | Marcar, notificar y corregir en la ventana; si la mezcla es real, resolver por equivalencia en cm | Bandera `mixto`; tarea de corrección; no convertir en silencio | Se consolida un dato incoherente y se pierde la trazabilidad |
| **Perfiles nulos/legacy** | Campos nullable y tallas heredadas fuera de catálogo | Permitir visualización, no bloquear nómina; exigir completitud en la ventana | `respaldo` en los selectores; aviso; métrica de completitud | Selects vacíos o bloqueo de trámites por un dato de vestimenta |

## Qué es seguro ahora, qué exige RRHH y qué debe esperar el inventario

| Seguro ahora (sin aprobación adicional) | Requiere aprobación de RRHH | Debe esperar el inventario de producción |
|---|---|---|
| Congelar `POST/PUT/DELETE` del catálogo y dejar solo lectura | Definir rangos adulto de camisa, pantalón y zapato | Borrar o archivar filas masivamente |
| Ejecutar el inventario read-only y el `pg_dump` | Decidir si EUR sigue vigente y si el catálogo es mixto | Crear filas nuevas que dependan de esos rangos |
| Corregir el orden numérico y añadir la región a etiquetas de solo lectura (PDF, autogestión, «Mi expediente») | Aprobar cobertura de mujer (34–42) y tallas grandes (3XL–5XL, 42–44) | Migrar referencias de `40.5` a `40` y de infantiles |
| Escribir tests de validación y documentar la convención de cada lista | Decidir qué hacer con 31–35 y con el segmento infantil | Imponer restricciones `CHECK`/`UNIQUE` en base |
| Crear la tabla de mapeo y el borrador de metadatos | Aprobar el tratamiento del perfil mixto y el guion de la ventana | Cerrar la ventana y reconciliar métricas finales |

## Criterios de aceptación y orden de trabajo

El catálogo se considera corregido cuando se cumplan, con evidencia verificable, estos criterios:

| Criterio | Evidencia de cumplimiento |
|---|---|
| Cero tallas infantiles seleccionables en flujos de adulto | Prueba E2E y consulta del catálogo activo |
| Cero filas activas con valores inválidos (40.5 archivado o remapeado) | Reporte de filas activas vs. valores permitidos |
| Todas las pantallas de captura, edición, importación y PDF muestran la región y filtran por región+prenda | Revisión de las nueve superficies, con capturas |
| La API rechaza una talla de otra prenda o de otra región | Pruebas unitarias e integración en CI |
| Todas las referencias históricas se conservan y reconcilian al 100 % | Conciliación origen→destino antes/después |
| Cero perfiles mixtos sin marcar | Reporte de perfiles mixtos con dueño y fecha |
| La plantilla de carga masiva incluye región y chaqueta | Archivo generado y prueba de importación |
| Existe tablero de métricas y el rollback se probó | Tablero publicado y acta de simulacro |
| RRHH aprobó por escrito los rangos | Acta firmada y anexa al plan |

La aceptación no es «que compile»: es que un trabajador de talla 9 US o 37 EUR encuentre su talla, y que un `40` impreso diga a qué sistema pertenece.

El orden de trabajo recomendado es: **1)** inventario read-only y backup; **2)** aprobación de rangos y política de región; **3)** metadatos y filas nuevas; **4)** etiquetas y filtros de solo lectura; **5)** validación en escritura (serializers, repositorios, importadores); **6)** migración de casos seguros y marcado de dudosos; **7)** apertura de la ventana con guía y auditoría; **8)** cierre, métricas y acta. Cada paso depende del anterior: migrar antes de definir rangos crea un mapa que hay que rehacer; abrir la ventana antes de validar convierte un error de catálogo en miles de registros; borrar antes de inventariar destruye la única evidencia de la historia.

## Conclusión

El defecto de GATH no es que falten tallas: es que **el catálogo no declara qué significa cada número**. Un `40` puede ser cintura en pulgadas, media cintura en centímetros o punto París; un `S` puede ser una curva de hombre o de mujer; un `16` es un niño con pie de 95 mm. Mientras esa semántica viva solo en la cabeza de quien capturó los datos, ninguna validación será suficiente y ninguna migración será segura. La corrección durable es añadir sistema, segmento, género y medida en cm, y hacer que la región sea visible en cada pantalla y en cada PDF.

La ventana de actualización no es la solución por sí sola: es el momento en que la deuda se paga o se multiplica. Abrirla con el catálogo actual permitiría que miles de trabajadores eligieran a ciegas entre etiquetas duplicadas; abrirla después de las Fases 0–3 convierte ese mismo esfuerzo en la corrección masiva que el sistema necesita. La regla que debe guiar todo el plan es conservadora y simple: **no se borra lo que no se entiende, no se edita un ID referenciado y no se abre la ventana hasta que el catálogo y la validación estén arreglados.**

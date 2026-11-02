# Plan final — Editor visual de layout de carnet + gap de "constancias"

> Estado: **PLAN, sin implementar.** Ningún código, migración ni commit escrito todavía.
> Alcance: `apps.carnetizacion` (+ un endpoint de autoservicio en `apps.autogestion`) y documentación del gap de constancias.
> No se tocan `apps.reportes`, `apps.personal` ni `apps.familiares` (zonas de otros workers en paralelo).

---

## 0. Decisiones confirmadas por el usuario

| Tema | Decisión |
|---|---|
| Alcance del layout | **Uno por plantilla** (no global) |
| Interacción | **Solo mover** por drag; ancho/alto editables por inputs; sin redimensión por drag ni rotación |
| Campos del editor | foto, nombre, cédula, cargo, departamento, código, QR (sin texto libre, fecha de emisión ni tipo de personal por ahora) |
| Fuentes | Helvetica / Helvetica-Bold, sin embeber fuentes nuevas |
| Mi Expediente (autogestión) | **Sí** usa el layout de la plantilla activa (consistencia visual) |
| Migración | **Tabla nueva propia** (opción A), probada primero en copia aislada de la BD |
| Constancias | **Solo opción (a): documentar el gap.** (b) y (c) en pausa |

---

## 1. Estado actual verificado (punto de partida)

- `NextJS/src/modules/carnetizacion/ui/components/disenador-carnet.tsx` (521 líneas): busca empleado, edita nombre/cargo/departamento/foto, emite carnet y descarga PDF. **No contiene lógica de posiciones propia**: delega el render en `CarnetVistaPrevia`.
- `NextJS/src/shared/ui/components/carnet-vista-previa.tsx` (381 líneas): posiciones **fijas en px CSS** (`top: 68px`, `top: 196px`, `bottom: 10px`…). La usan el diseñador y `autogestion/ui/mi-expediente-view.tsx` (esta última **sin imagen de plantilla de fondo**).
- `NextJS/src/modules/carnetizacion/ui/components/plantilla-upload-form.tsx` (123 líneas): solo sube imagen + nombre. La página `/carnetizacion/plantillas` lista/activa plantillas.
- `BACKEND/apps/carnetizacion/infrastructure/pdf/carnet_pdf.py` (191 líneas): PDF CR80 vertical 5,5 × 8,56 cm con posiciones **fijas en cm**; no dibuja el **código** del empleado.
- Tabla `CarnetTemplate`: **legada** (`managed=False`), campos `nombre, imagen, activo, creado`; sin campo JSON reutilizable. `apps.carnetizacion` **no tiene carpeta `migrations/`**.
- No hay librería de drag-and-drop instalada en `NextJS/package.json`.
- **Desfase existente:** vista previa (px) y PDF (cm) son dos layouts fijos independientes; lo que se ve no necesariamente coincide con lo que se imprime.
- Permisos ya sembrados reutilizables: `carnetizacion.ver`, `carnetizacion.emitir` (no hace falta sembrar permisos nuevos).

---

## 2. ITEM 1 — Editor visual de posicionamiento

### 2.1 Modelo de coordenadas

Coordenadas **normalizadas (fracciones 0–1) del carnet**, no px ni cm. La misma coordenada se traduce a `%` en CSS y a cm en ReportLab → cierra el desfase vista previa/PDF.

Elemento de layout:

```
{ campo, x, y, ancho, alto, font_size, alineacion, negrita, visible }
```

- `campo` ∈ `{foto, nombre, cedula, cargo, departamento, codigo, qr}`, sin duplicados.
- `x, y, ancho, alto` ∈ [0, 1] y la caja no puede salirse del carnet (`x + ancho ≤ 1`, `y + alto ≤ 1`). Origen arriba-izquierda (convención de pantalla); el PDF invierte el eje Y al dibujar.
- `font_size` ∈ [4, 14] pt (ignorado en foto/QR).
- `alineacion` ∈ `{izquierda, centro, derecha}`.
- `negrita`, `visible`: booleanos.

`LAYOUT_PREDETERMINADO` = las posiciones fijas actuales de `carnet_pdf.py` traducidas a fracciones (+ el código, hoy no dibujado). Es la **única fuente de verdad del fallback** cuando una plantilla no tiene layout guardado.

### 2.2 Backend (`apps.carnetizacion`)

**Dominio (puro, sin Django)**
- `domain/value_objects/layout_carnet.py`: `ElementoLayout`, `LayoutCarnet` (frozen dataclasses, validación en `__post_init__`), `LAYOUT_PREDETERMINADO`.
- `domain/ports/repo_carnetizacion.py` gana:
  - `obtener_layout(plantilla_id) -> LayoutCarnet | None`
  - `guardar_layout(plantilla_id, layout, usuario_id) -> LayoutCarnet`
  - `eliminar_layout(plantilla_id) -> None`

**Aplicación**
- `application/dtos/`: `LayoutCarnetDTO` (con `es_predeterminado: bool`).
- `application/use_cases/gestionar_layout_plantilla.py`:
  - `obtener_layout_plantilla` → guardado o predeterminado.
  - `guardar_layout_plantilla` → `NotFoundError` si la plantilla no existe.
  - `restablecer_layout_plantilla` → borra el guardado (vuelve al predeterminado).

**Infraestructura**
- Modelo `PlantillaLayoutModel(BaseModel)` (UUIDv7 + `created_at`/`updated_at`), tabla **`carnetizacion_plantilla_layout`**:
  - `plantilla`: `OneToOneField(CarnetTemplateModel, db_constraint=False, on_delete=CASCADE, db_column='plantilla_id')` — la tabla legada no se altera.
  - `layout`: `JSONField`.
  - `actualizado_por_id`: `IntegerField(null=True)` (mismo patrón que `apps.configuracion`).
- Migración `apps/carnetizacion/migrations/0001_initial.py`: verificar con `sqlmigrate` que **solo** emite `CREATE TABLE carnetizacion_plantilla_layout` (los modelos `managed=False` quedan como estado, sin SQL).
- Mapper ORM ↔ `LayoutCarnet`.
- `carnet_pdf.py`: `generar_carnet_pdf(datos, layout=None)`; sin layout usa `LAYOUT_PREDETERMINADO`; cada elemento se dibuja convirtiendo fracciones → cm. `DatosCarnetPdf` gana `codigo`. Se respeta `visible=False`.
- `RepoCarnetizacionORM.generar_pdf` / `generar_vista_previa`: cargan el layout de la plantilla activa.

**Presentación**

| Método | Ruta (`/api/v1/carnetizacion/…`) | Permiso | Respuesta |
|---|---|---|---|
| GET | `plantillas/<id>/layout/` | `carnetizacion.ver` | layout guardado o predeterminado (`es_predeterminado`) |
| PUT | `plantillas/<id>/layout/` | `carnetizacion.emitir` | layout guardado (400 si inválido, 404 si no existe la plantilla) |
| DELETE | `plantillas/<id>/layout/` | `carnetizacion.emitir` | restablece al predeterminado |

Serializers validan solo forma; reglas de negocio en el VO. Respuestas por `envelope.py` (B9).

### 2.3 Autogestión (Mi Expediente)

- El trabajador común **no tiene** `carnetizacion.ver`, así que no puede usar los endpoints de plantillas.
- Endpoint nuevo de autoservicio: **`GET /api/v1/autogestion/mi-carnet/diseno/`** (`IsAuthenticated`) → `{imagen_url, layout}` de la **plantilla activa**. No recibe IDs → Zero-IDOR.
- Implementado vía el repositorio de `autogestion` en su capa `infrastructure` (única capa autorizada a leer otros módulos según `.importlinter`).
- El PDF de `mi-carnet/pdf/` hereda el layout automáticamente vía `RepoCarnetizacionORM.generar_pdf`.

**Violación B16 preexistente (pendiente de decisión del usuario):** `MiCarnetPdfView` (`apps/autogestion/presentation/views/autogestion_views.py:316`) importa ORM y repo de `carnetizacion` desde `presentation`. Opciones: (i) solo documentarla, (ii) moverla al repo de autogestión en este mismo trabajo (~30 min). No se toca sin autorización.

### 2.4 Frontend

**Módulo `carnetizacion`**
- `domain/entities/layout-carnet.ts`: tipos.
- `application/use-cases/editar-layout.ts`: funciones puras (mover, clamp 0–1, redondeo, movimiento por teclado).
- `infrastructure/`: http + repo + mapper + actions `getLayoutPlantillaAction`, `guardarLayoutPlantillaAction`, `restablecerLayoutPlantillaAction`.
- `ui/components/editor-layout-plantilla.tsx` (nuevo):
  - Lienzo CR80 con la imagen de la plantilla de fondo y una caja por campo con datos de ejemplo.
  - Drag con **pointer events nativos** (mouse + touch, `setPointerCapture`). **Sin librería nueva.**
  - Flechas del teclado mueven el campo seleccionado (1 %; Shift = 0,2 %).
  - Panel lateral: x, y, ancho, alto, tamaño de fuente, alineación, negrita, visible.
  - Botones: Guardar, Restablecer predeterminado, Descartar cambios.
- Nueva ruta `/carnetizacion/plantillas/[id]/layout`; en `/carnetizacion/plantillas` solo se agrega el botón "Editar posiciones" (no se refactoriza esa página).

**Compartido**
- `LAYOUT_PREDETERMINADO` y tipos del layout en `shared/` (lo usan 2 módulos: carnetización y autogestión).
- `CarnetVistaPrevia` gana props opcionales `layout` y `plantillaUrl`; posiciona en `%` según fracciones. Sin `layout` → usa `LAYOUT_PREDETERMINADO` (ya no el CSS fijo).
- `disenador-carnet.tsx`: pasa el layout de la plantilla seleccionada.
- `mi-expediente-view.tsx`: solo cambia la llamada a `CarnetVistaPrevia` (consume `mi-carnet/diseno/`).

**Alternativas de librería evaluadas**

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| Pointer events nativos | 0 dependencias, ~150–250 líneas, mouse+touch, accesible por teclado | snap/guías a mano (no requeridos) | **Elegida** |
| `@dnd-kit/core` | a11y resuelta, madura | orientada a listas ordenables; posicionamiento libre requiere forzarla; dependencia nueva | Descartada |
| `react-moveable` / `konva` | resize/rotate resueltos | pesadas; exceso para mover 7 cajas; rotación/resize no requeridos | Descartada |

### 2.5 Migración en copia aislada (antes de tocar la BD real)

El rol de conexión tiene `CREATEDB` (verificado en `BITACORA_RECONSTRUCCION.md:948`).

1. `pg_dump --schema-only` de `GATH` → BD nueva `gath_copia_layout` (no `CREATE DATABASE … TEMPLATE`, que exige cero conexiones a GATH).
2. Con settings apuntando a la copia: `showmigrations`, `sqlmigrate carnetizacion 0001` (debe ser solo `CREATE TABLE` de la tabla nueva), `migrate carnetizacion`, `migrate carnetizacion zero` (reversa), `migrate` otra vez.
3. Humo: guardar/leer un layout contra un `CarnetTemplate` real de la copia.
4. `DROP DATABASE gath_copia_layout` y reporte de salidas al usuario **antes** de aplicar en la BD real.

Si el worker de Solicitudes documentó otro procedimiento, se adopta ese.

### 2.6 Carnets ya emitidos — pregunta y recomendación

**Pregunta:** si el administrador cambia el layout de una plantilla, ¿qué pasa con los carnets emitidos antes?

**Comportamiento actual (verificado):** el PDF se genera **al momento de descargarlo**, con la **plantilla activa en ese momento** — no con la que estaba activa al emitir. Es decir, hoy ya no existe "congelamiento" del diseño por emisión, ni siquiera de la imagen de fondo.

| Opción | Pros | Contras |
|---|---|---|
| **A. Regenerar con el layout vigente** (sin snapshot) | Coherente con cómo funciona hoy la imagen de la plantilla; cero cambios en `CarnetEmitido` (tabla legada); simple | Re-descargar un carnet antiguo produce el diseño nuevo |
| B. Snapshot por emisión (guardar `plantilla_id` + layout en cada emisión) | Reimpresión fiel al original | Requiere tabla adicional (no alterar `CarnetEmitido` legada), cambia `emitir_carnet` y `generar_pdf`; para ser coherente también habría que congelar la imagen de fondo → alcance mayor |

**Recomendación: Opción A.** El carnet impreso es el documento físico; el PDF es una representación regenerable y su autenticidad la da el `security_hash` del QR, que no cambia con el layout. Congelar el layout sin congelar la imagen sería inconsistente, y congelar ambas es alcance nuevo sin requerimiento. Se documenta el comportamiento; si RRHH pide reimpresiones fieles, la opción B se agrega luego como tabla `carnetizacion_emision_diseno` sin tocar lo legado.

### 2.7 Tests

- **pytest:** VO (límites, duplicados, campos inválidos, caja fuera del carnet); casos de uso con repo en memoria; PDF sin layout (se genera, posiciones clave iguales a las actuales); PDF con layout (aparece el código, `visible=False` no se dibuja); vistas (401/403/404/400, PUT/DELETE, endpoint de autoservicio sin IDOR); `lint-imports` y `manage.py check`.
- **vitest:** lógica de arrastre (clamp 0–1, teclado, redondeo), mapper, `CarnetVistaPrevia` con y sin layout, schema del layout.
- **Playwright:** admin arrastra "nombre" → guarda → recarga → persiste; restablecer vuelve al predeterminado; trabajador ve en Mi Expediente el layout de la plantilla activa.

### 2.8 Commits (atómicos, en orden)

1. `feat(carnetizacion): VO LayoutCarnet + puerto y casos de uso de layout por plantilla`
2. `feat(carnetizacion): tabla carnetizacion_plantilla_layout + repo ORM + endpoints` (migración incluida, solo tras validarla en la copia aislada)
3. `feat(carnetizacion): carnet_pdf usa el layout de la plantilla activa (fallback a posiciones actuales)`
4. `feat(autogestion): endpoint mi-carnet/diseno/` (+ corrección B16 si se autoriza)
5. `feat(carnetizacion): editor visual de posiciones de plantilla`
6. `feat(shared,carnetizacion,autogestion): CarnetVistaPrevia guiada por layout`
7. `test(carnetizacion): e2e del editor de layout`

### 2.9 Riesgos abiertos

1. **Cambio visual percibido:** al pasar la vista previa a `LAYOUT_PREDETERMINADO`, el diseñador y Mi Expediente se verán distintos a hoy (pasan a coincidir con el PDF).
2. **Violación B16 de `MiCarnetPdfView`:** corregir o solo documentar (§2.3).
3. **Choque con el worker de Solicitudes:** solo se toca la llamada a `CarnetVistaPrevia` en `mi-expediente-view.tsx`; commit corto y aislado.
4. **Plantillas con otra proporción:** una imagen no CR80 vertical se estira (igual que hoy en el PDF). Sin validación de proporción salvo que se pida.
5. **Carnets ya emitidos:** ver §2.6 (recomendación A).

### 2.10 Estimación

| Bloque | Días |
|---|---|
| Backend (VO, casos de uso, modelo, migración, repo, endpoints, PDF) | ~1,5 |
| Endpoint autoservicio + validación de migración en copia aislada | ~0,5 |
| Frontend (editor, vista previa compartida, diseñador, Mi Expediente) | ~1,5–2 |
| E2E + ajustes | ~0,5 |
| **Total Item 1** | **3,5–4,5 días** |

---

## 3. ITEM 2 — "Constancias" individuales: hallazgo y decisión

### 3.1 Hallazgo: no hay contenido real que recuperar

La premisa de `PLAN_REPARACION_GATH.md:129` ("documentos de un solo registro con formato de certificado") **es incorrecta**. Los 5 generadores del legado (`gath-CON AJUSTES EN APN/BACKEND/RAC/services/pdf/generators/`) fueron leídos completos:

- Son **reportes tabulares multi-registro**, A4 horizontal, con encabezado de logos, caja de estadísticas, agrupación jerárquica (Dependencia → DG → Línea → Coordinación), tabla y cintillo al pie.
- **No existe** texto tipo "Quien suscribe… hace constar", ni firmante, ni bloque de firma en ninguna parte del legado (búsqueda en `BACKEND`, `NextJS`, `NestJS-Files`).
- Se invocaban desde `POST /api/reports/pdf/` y `POST /api/reports/pasivo/` (este último fallaba con las categorías `asignaciones`/`egresados`: la vista devolvía `None`).

| Generador legado | Qué era | Equivalente actual en `apps.reportes` |
|---|---|---|
| `employee_active_pdf.py` | Reporte de trabajadores activos | `personal-activo/pdf/` |
| `employee_passive_pdf.py` | Reporte de personal pasivo | `pasivos/pdf/` |
| `family_pdf.py` | Reporte de familiares por empleado | `familiares/pdf/` |
| `assignment_pdf.py` | Reporte de cargos (ocupados/vacantes) | Parcial: `cargos-vacantes/pdf/` + `codigos/pdf/` |
| `graduate_pdf.py` | Reporte de **egresados** | `reporte_egresos_pasivos` |

**"Graduado" = egresado** (tabla `EmployeeEgresado` + `CargoEgresado`: trabajador que salió del organismo), no estudios ni pasantes. El concepto sigue vigente en `apps.pasivos` (`EmployeeEgresadoModel`) → **no falta ninguna entidad**.

### 3.2 Decisión: solo documentar el gap (opción a)

Un único commit: `docs(plan): corregir premisa de "constancias" en PLAN_REPARACION_GATH.md`, que reemplaza el párrafo de la línea 129 por el hallazgo de §3.1 y deja registrados como gaps abiertos:

- **Constancias reales tipo certificado** (trabajo, pasivo, carga familiar, cargo): pendientes de que RRHH entregue texto oficial, firmante, cargo del firmante y si llevan sello/firma digitalizada. **No se inventa contenido institucional.**
- **Paridad de formato de reportes con el legado** (agrupación jerárquica, columnas): pendiente, se cruza con el worker de reportes.
- **Error del legado** en `POST /api/reports/pasivo/` con `asignaciones`/`egresados`: registrado como "no replicar".

Opciones (b) constancias nuevas y (c) paridad de reportes: **en pausa** hasta confirmación del usuario.

Diseño de referencia de (b), solo si se reactiva: app `apps.constancias` sin modelos ni migraciones; `GET /api/v1/constancias/<tipo>/<id>/pdf/` (tipo ∈ `trabajo|pasivo|carga-familiar|cargo`); reutiliza `create_header`/`draw_footer` + `construir_config_pdf`; estimación 2–3 días una vez recibido el texto oficial.

### 3.3 Estimación Item 2 (opción a)

**< 1 hora.**

---

## 4. Pendiente de confirmación antes de implementar

1. Autorización para implementar el Item 1 según este plan.
2. Riesgo §2.9.1 (cambio visual percibido): ¿aceptado?
3. Violación B16 de `MiCarnetPdfView`: ¿corregir o solo documentar?
4. Carnets ya emitidos: ¿se acepta la recomendación A (regenerar con layout vigente)?

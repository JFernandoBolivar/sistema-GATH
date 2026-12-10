# Plan: panel de gráficos estilo SILOG

**Estado:** propuesta para aprobación (2026-12-10) · **Auditoría hecha; sin implementar**

## 1. Qué hace SILOG (auditoría)

Proyecto: `~/Documentos/sistemas/silog` (Next.js + Django). No tiene un “gráfico único”: tiene un **tablero de tarjetas** donde cada gráfico es independiente y se puede leer como gráfico o como tabla, y descargar solo o con todo el informe.

### 1.1 Componentes clave

| Pieza | Archivo | Qué resuelve |
|---|---|---|
| `ChartCard` | `nextjs/shared/ui/charts/chart-card.tsx` | Tarjeta con título-pregunta, descripción del período/filtros, `aria-label` con la conclusión, botón **«Ver como tabla» / «Ver gráfico»**, botón **PDF** de ese gráfico, estados de carga/vacío/error y nota al pie |
| `ChartTable` | `shared/ui/charts/chart-table.tsx` | Tabla responsive equivalente (tarjetas en móvil) |
| `lazy.tsx` | `shared/ui/charts/lazy.tsx` | Recharts cargado bajo demanda (`dynamic`, `ssr:false`) |
| `BotonExportarPdf` | `shared/ui/components/exportar-pdf-button.tsx` | Descarga un PDF del backend con los filtros vigentes (`endpoint`, `archivo`, `params`) |
| `FiltrosGraficosBar` | `shared/ui/components/filtros-graficos.tsx` | Filtros con presets de fecha, granularidad, comparación, cascada de adscripción y selects con buscador; además del **PDF de todo** |
| Páginas | `modules/comedor/ui/graficos/…`, `modules/transporte/graficos/…` | Tablero por dominio |

### 1.2 Tipos de gráfico disponibles

- Barras comparadas (`bar-compare`).
- Barras horizontales ordenadas (`bar-ranked`, top N).
- Dona de participación (`donut-share`, máximo 5 + «Otras»).
- Línea de tendencia (`line-trend`, con serie de comparación punteada).
- Área apilada (`stacked-area`).
- Razón de progreso (`progress-ratio`, para “X de Y”).

Paleta: tokens `--chart-1..6` (cambian con el tema); colores semánticos por entidad; comparación siempre tenue.

### 1.3 Tablero de comedor (6 tarjetas + 4 KPIs)

1. Participación: ¿cuántos comieron frente a los activos? (progress ratio + detalle por servicio).
2. Consumos por servicio (barras).
3. Distribución por servicio (dona).
4. Evolución del consumo (línea o área apilada, con comparación).
5. Participación por gerencia (barras ordenadas).
6. Afluencia por hora (barras).

Cada tarjeta tiene su `tabla=` y su `pdf={ seccion }`. El PDF global reúne todas las secciones; el individual descarga solo esa (`?seccion=comedor-tendencia`). El backend valida la sección y devuelve 400 si no existe (test `test_pdf_seccion_descarga_solo_ese_grafico`).

### 1.4 Filtros

- Presets de fecha + rango personalizado + granularidad (día/semana/mes).
- Comparación con período anterior (deltas en los KPIs y serie punteada).
- Cascada Dependencia → Oficina → División → Coordinación.
- Selects con buscador para catálogos largos.
- Estado en la URL (enlaces compartibles) y exportación global.

## 2. GATH hoy

`/reportes/graficos` (y su gemelo de pasivos) muestra:

- 4 KPIs.
- **Un** gráfico principal (barras o dona, según el selector).
- Una dona de sexo.
- La tabla de detalle.
- Un único PDF (el que acabamos de dotar de logos y cintillo configurados).

Filtros: 4 columnas con selects (ya con buscador en catálogos > 12), botón «Aplicar filtros», sin URL, sin comparación. 27 dimensiones disponibles pero se ve **una a la vez**.

### Brecha frente a SILOG

| Capacidad | SILOG | GATH |
|---|---|---|
| N.º de gráficos por pantalla | 6–8 | 1 + dona |
| Ver como tabla por gráfico | Sí | Solo la tabla global |
| PDF por gráfico | Sí (sección) | No |
| PDF de todo | Sí | Sí (cliente) |
| Tipos de gráfico | 6 | 2 |
| Del tas / comparación | Sí | No |
| Tendencia temporal | Sí | No |
| Filtros en URL / presets / granularidad | Sí | No |
| Carga diferida de Recharts | Sí | No |

## 3. Propuesta para GATH

### 3.1 Infraestructura (fase 1)

1. **`ChartCard`** compartido (adaptado al sistema actual): recibe `titulo`, `descripcion`, `ariaLabel`, `tabla`, `pdf`, estados y `children`.
   - Botón «Ver como tabla» ↔ «Ver gráfico».
   - Botón PDF individual con `seccion`.
2. **`ChartTable`** responsive (tabla en escritorio, tarjetas en móvil).
3. **`PanelGraficos`** con secciones y grid de 2 columnas en escritorio.
4. **PDF por sección y global**:
   - Mantener el jsPDF actual (ya usa logos/cintillo configurados) y añadir `seccion` opcional.
   - `seccion` ausente → informe completo; presente → solo esa tarjeta.
   - Nombre `panel-grafico-<seccion>-AAAA-MM-DD.pdf`.
5. **Carga diferida** de Recharts por tarjeta.

### 3.2 Catálogo de gráficos (fase 2, con datos actuales)

| # | Tarjeta | Tipo | Dimensión / fuente |
|---|---|---|---|
| 1 | ¿Cómo se distribuye el personal por estructura? | Barras ordenadas (top 15) | `dependencia` |
| 2 | Composición por sexo | Dona | `sexo` |
| 3 | Composición por tipo de nómina | Dona | `tipo_nomina` |
| 4 | Distribución por grado | Barras | `grado` |
| 5 | Nivel académico | Barras | `nivel_academico` |
| 6 | Cargos con más personal | Barras ordenadas (top 15) | `cargo` |
| 7 | Ubicación del personal | Barras ordenadas (top 12) | `estado` / `region` |
| 8 | Dotación: tallas | Barras agrupadas | `talla_camisa`, `talla_pantalon`, `talla_zapatos` |
| 9 | Condición de vivienda | Dona | `condicion_vivienda` |

Todas usan dimensiones que el backend ya agrega. Cada una con su tabla y su PDF.

### 3.3 Nuevas agregaciones (fase 3, requieren backend)

| # | Tarjeta | Tipo | Necesidad |
|---|---|---|---|
| 10 | Pirámide de edad por sexo | Barras agrupadas | Buckets 18-24, 25-34, 35-44, 45-54, 55+ |
| 11 | Antigüedad en el organismo | Barras | Buckets de años de servicio (APN) |
| 12 | Ingresos por año | Línea / área | Serie por año/mes desde `fecha_ingreso` |
| 13 | Comparación con el período anterior | Línea + delta | Para ingresos; deltas en KPIs |

### 3.4 Filtros (fase 4)

- Estado en la URL (compartir enlaces).
- Presets de ingreso/edad y granularidad para la tendencia.
- Aplicación automática con debounce (sin botón «Aplicar»), manteniendo «Limpiar».
- Chips de filtros aplicados (ya existen) y contador de resultados.
- Comparación con el período anterior cuando la tarjeta lo permita.

### 3.5 Pasivos (fase 5)

- Cobertura de fe de vida (progress ratio + dona).
- Distribución por tipo de pensión y año de egreso.
- Mismas tarjetas, tablas y PDF.

## 4. Distribución de la pantalla

```
Encabezado + acciones (Descargar todo · PDF)
Filtros (barra + chips + estado en URL)
KPIs (4, con deltas cuando aplique)
Sección «Estructura»        → tarjetas 1, 6
Sección «Personas»          → 2, 3, 4, 10, 11
Sección «Formación y vivienda» → 5, 7, 9
Sección «Dotación»          → 8
Sección «Tendencias»        → 12, 13
```

Grid de 2 columnas en escritorio, 1 en móvil; cada tarjeta con altura estable y su tabla/PDF.

## 5. Pruebas y aceptación

- Cada tarjeta alterna gráfico/tabla con **los mismos datos**.
- El PDF individual contiene **solo** su sección; el global las contiene todas y numera páginas.
- PDF con logos/cintillo configurados en todas las secciones (ya resuelto en fase 0).
- Gráficos con `aria-label` que resume la conclusión; tabla como alternativa accesible.
- Estados de carga, vacío y error por tarjeta.
- Filtros reflejados en todas las tarjetas y en la URL.
- Responsive 390 / 768 / 1482; sin desbordes.
- Pruebas: unitarias de `ChartCard`/`ChartTable`, de datos, y captura visual de cada sección.
- Rendimiento: Recharts fuera del bundle inicial (lazy).

## 6. Fases y esfuerzo

| Fase | Alcance | Estimación |
|---|---|---|
| 0 | Identidad configurada en el PDF (hecho, `02db6156`) | — |
| 1 | `ChartCard`, `ChartTable`, PDF por sección y global, lazy | 4–6 h |
| 2 | 9 tarjetas con dimensiones existentes | 6–8 h |
| 3 | Agregaciones de edad/antigüedad/tendencia + deltas | 6–8 h |
| 4 | Filtros en URL, presets, auto-aplicar, comparación | 4–6 h |
| 5 | Tablero de pasivos (fe de vida) | 3–4 h |

## 7. Decisiones a aprobar

1. **Alcance inicial:** ¿fase 1 + 2 (nueve tarjetas con lo que ya agrega el backend) o también 3 (pirámide de edad, antigüedad y tendencia)?
2. **PDF:** mantener el jsPDF del cliente (ya funciona y usa la identidad configurada) o moverlo al backend con ReportLab, como SILOG. Recomendado: cliente ahora; backend solo si se necesita el mismo PDF desde correo/programación.
3. **Filtros:** aplicar automáticamente con debounce (recomendado) o conservar «Aplicar filtros».
4. **Gráficos sensibles** (discapacidad, patología): dejarlos fuera por defecto u ofrecerlos con permiso adicional.
5. **Densidad:** 9 tarjetas en el MVP o empezar con 6 (estructura, sexo, nómina, grado, académico, cargos) y crecer.
6. **Pasivos:** ¿mismo catálogo + fe de vida, o solo fe de vida?

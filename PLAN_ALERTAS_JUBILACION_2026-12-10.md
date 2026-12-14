# Plan: alertas de próximos a jubilarse / pasar a pasivo

**Estado:** implementado (fases 1–3) el 2026-12-14 · pendiente la validación de Consultoría Jurídica sobre los años de servicio

> **Aclaración previa:** se entiende que la alerta es para **personal activo** que está próximo a cumplir los requisitos para jubilarse o pensionarse y, por tanto, próximo a pasar a pasivo. Si lo que se pide es vigilar a **pasivos ya registrados**, el criterio y el flujo cambian; conviene confirmarlo antes de construir.

## 1. Base legal

### 1.1 Norma principal del sector público

**Decreto con Rango, Valor y Fuerza de Ley sobre el Régimen de Jubilaciones y Pensiones de los Trabajadores y las Trabajadoras de la Administración Pública Nacional, Estadal y Municipal** — Decreto N.º 1.440, publicado en **Gaceta Oficial Extraordinaria N.º 6.156 del 19/11/2014**. Su Reglamento es el publicado en **Gaceta Oficial N.º 36.618 del 11/01/1999** (aún no actualizado al decreto).

Según la ficha oficial de la **Tesorería de Seguridad Social (TSS)**, la **jubilación ordinaria** exige:

- **25 años de servicio** en la Administración Pública.
- **Edad**: 55 años para la mujer y 60 años para el hombre.
- Al menos **60 cotizaciones**.
- Estar **activo** en la nómina del órgano o ente.

### 1.2 Norma anterior (referencia histórica)

La **Ley del Estatuto sobre el Régimen de Jubilaciones y Pensiones de los Funcionarios o Empleados de la Administración Pública Nacional, de los Estados y de los Municipios** (Gaceta Oficial N.º 3.850 Extraordinario del 18/07/1986) se asociaba a **30 años de servicio para hombres y 25 para mujeres** y edades de 60/55. Fue sustituida por el Decreto 1.440.

**Punto crítico a confirmar con Consultoría Jurídica:** la TSS resume **25 años para ambos sexos** y diferencia la **edad** (55/60). La creencia de “años distintos por sexo” corresponde a la ley de 1986. El sistema debe **parametrizar** ambos valores por sexo para no quedar amarrado a una interpretación.

### 1.3 Régimen general (IVSS)

**Ley Orgánica del Sistema de Seguridad Social** (Gaceta Oficial N.º 39.912 del 30/04/2012): pensión de vejez a los **60 años (hombre) / 55 (mujer)** con **750 cotizaciones** semanales para quienes no están cubiertos por el régimen especial de la Administración Pública. Aplica como referencia para personal contratado o no funcionario.

### 1.4 Otras referencias

- **Ley del Estatuto de la Función Pública** (Gaceta Oficial N.º 37.522 del 06/09/2002), art. 17: no puede ejercer cargo público quien goce de jubilación o pensión del Estado (salvo excepciones).
- **Constitución de la República Bolivariana de Venezuela**, arts. 80 y 86: derecho a la seguridad social y protección a la vejez.
- **Pensión por discapacidad** (TSS): 3 años en la Administración Pública, discapacidad ≥ 67 % y 36 cotizaciones. Se propone tratarla en una fase aparte.
- **Jubilación especial**: la administra la Vicepresidencia; se manejaría como marca manual, no automática.

## 2. Qué debe calcular el sistema

Para cada trabajador **activo**:

1. **Edad** a la fecha de corte, desde `Employee.fecha_nacimiento`, con el sexo de `Employee.sexoid`.
2. **Años de servicio APN** con la fórmula oficial que ya usa GATH: `apps/personal/infrastructure/repositories/consultas_apn.anotar_apn_oficial` y `tiempo_servicio.calcular_total_apn` (suma antecedentes cerrados + tramo CONATEL en curso, 30E/360).
3. **Fecha en que cumple cada requisito**:
   - Fecha de edad: nacimiento + edad legal según sexo.
   - Fecha de servicio: el momento en que la suma cronológica de periodos alcanza los años exigidos (no una estimación lineal, para respetar huecos y solapamientos).
4. **Fecha de elegibilidad** = la mayor entre la fecha de edad y la de servicio (ambas deben cumplirse). Si se exigen cotizaciones, se incorpora cuando exista el dato.
5. **Días/meses restantes** hasta la elegibilidad.

### Reglas de alerta

| Situación | Alerta |
|---|---|
| Faltan ≤ 12 meses para la elegibilidad | «Próximo a jubilarse» (hito 12) |
| Faltan ≤ 6 meses | «Jubilación en 6 meses» |
| Faltan ≤ 3 meses | «Jubilación en 3 meses» |
| Ya cumple los requisitos y sigue activo | «Elegible para jubilación» |
| Sin fecha de nacimiento o sexo | «Datos incompletos para evaluar jubilación» |
| Sin antecedentes de servicio | «Antecedentes incompletos» (el cálculo puede quedar por debajo) |

Las ventanas (12/6/3) y los umbrales son **parámetros configurables**.

## 3. Producto

### 3.1 Panel de Bienestar Social

Ruta propuesta: `/personal/bienestar/jubilaciones` (grupo «Bienestar Social» del menú).

- Listado de activos próximos, ordenado por fecha de elegibilidad.
- Columnas: trabajador, cédula, sexo, edad, años APN, fecha de elegibilidad, tiempo restante, estado de la alerta y datos faltantes.
- Filtros: dependencia, sexo, rango de meses, «solo elegibles», «datos incompletos».
- Acciones: ver ficha, **marcar atendida/descartar** con motivo, exportar XLSX/PDF.
- Contador en la campana para Bienestar.

### 3.2 Notificaciones

- Tipo nuevo `JUBILACION_PROXIMA` (y `JUBILACION_DATOS_INCOMPLETOS`).
- Destinatarios: usuarios con el permiso nuevo `bienestar.ver_jubilaciones` (rol Bienestar Social / Admin Bienestar).
- Enlace directo al panel o a la ficha.
- **Sin duplicados**: una alerta por trabajador, hito y fecha de elegibilidad; se guarda en una tabla de alertas con estado (`PENDIENTE`, `ATENDIDA`, `DESCARTADA`) y se reutiliza.
- Correo opcional (parámetro), con la misma deduplicación.

### 3.3 Ficha del trabajador

Bloque «Jubilación» con edad, años APN, fecha estimada, requisitos que faltan y un botón «Iniciar pase a pasivo» (reutiliza el flujo actual de egreso/pasivo).

## 4. Arquitectura propuesta

| Pieza | Dónde | Qué hace |
|---|---|---|
| Servicio de dominio puro | `apps/personal/domain/services/jubilacion.py` | Calcula edad, fecha de servicio, elegibilidad y resultado (`elegible`, `proximo`, `datos_incompletos`) sin tocar BD |
| Repositorio | `apps/personal/infrastructure/repositories/jubilacion_orm.py` | Activos con fecha de nacimiento/sexo y APN oficial; periodos de servicio |
| Modelo de alerta | `apps/personal/infrastructure/models/jubilacion_models.py` | Trabajador, fecha de elegibilidad, hito, estado, motivo, fechas; única por (empleado, hito, elegibilidad) |
| Tarea diaria | `apps/personal/infrastructure/tasks/jubilacion_tasks.py` | Evalúa activos, crea/actualiza alertas y notifica; idempotente |
| Notificación | `apps/notificaciones` + `tipos-notificacion.ts` | Tipo, permiso y enlace |
| Permiso | `identidad` (`seed_permisos`) | `bienestar.ver_jubilaciones`, `bienestar.gestionar_jubilaciones` |
| Parámetros | `configuracion` grupo «Jubilaciones» | Edad y años por sexo, ventanas, cotizaciones, correo |
| Panel | `NextJS/.../bienestar/jubilaciones` | Lista, filtros, acciones y exportación |

### Parámetros propuestos

```
jubilaciones.alertas_habilitadas = true
jubilaciones.edad_mujer = 55
jubilaciones.edad_hombre = 60
jubilaciones.anios_servicio_mujer = 25
jubilaciones.anios_servicio_hombre = 25   # confirmar con Jurídico (la ley de 1986 usaba 30)
jubilaciones.meses_aviso = 12,6,3
jubilaciones.exigir_cotizaciones = false  # GATH no tiene cotizaciones
jubilaciones.cotizaciones_minimas = 60
jubilaciones.notificar_correo = false
jubilaciones.avisar_datos_incompletos = false
```

### Implementación (2026-12-14)

- Panel `/personal/bienestar/jubilaciones` con filtros (búsqueda, estado, alerta, incluir lejanos y datos incompletos), resumen, acciones (atender/descartar/reabrir) y exportación a Excel.
- API: `GET /api/v1/personal/jubilaciones/`, `GET .../exportar/` y `POST .../<cedula>/<accion>/`, con permisos `bienestar.ver_jubilaciones` y `bienestar.gestionar_jubilaciones`.
- Servicio de dominio puro `apps/personal/domain/services/jubilacion.py` (30E/360, periodos reales, edad por sexo, fecha de elegibilidad).
- Alerta persistida con deduplicación por trabajador, hito y fecha; tarea diaria `personal.alertar_jubilaciones` (08:10) y aviso único a Bienestar.
- Todos los valores anteriores se editan en **Configuración → Parámetros → Jubilaciones**; los cambios aplican sin reiniciar.
- Los expedientes con datos incompletos se ven en el panel con el interruptor «Datos incompletos», pero no generan aviso salvo que se active `avisar_datos_incompletos`.

## 5. Fases

| Fase | Alcance | Estimación |
|---|---|---|
| 1 | Servicio de dominio + pruebas de fechas límite (hombre/mujer, 25/30, sin datos) | 4–6 h |
| 2 | Panel de Bienestar, permiso, parámetros y exportación | 6–8 h |
| 3 | Tarea diaria, notificaciones, deduplicación y auditoría | 4–6 h |
| 4 | Opcionales: cotizaciones, pensión por discapacidad, jubilación especial, correo | 4–8 h |

## 6. Pruebas y aceptación

- Mujer de 54 años con 25 años APN → elegible por servicio, alerta por edad.
- Hombre de 59 con 30 años → próximo (edad); mujer de 55 con 24 → próximo (servicio).
- Persona que ya cumple ambos → «Elegible», una sola alerta.
- Sin fecha de nacimiento o sexo → «Datos incompletos», sin falsos positivos.
- Huecos en antecedentes: la fecha de servicio respeta los periodos reales.
- No se duplican avisos al correr la tarea dos veces.
- El panel y la ficha muestran las mismas cifras que el reporte APN.
- Permisos: sin `bienestar.ver_jubilaciones` no se ve el panel ni se recibe la alerta.

## 7. Decisiones a aprobar

1. **Interpretación legal:** ¿25 años para ambos sexos + edad 55/60 (Decreto 1.440, resumen TSS) o 25/30 por sexo (ley de 1986)? Recomendado: confirmar con Jurídico y dejar ambos valores parametrizados; por defecto 25/25 y edad 55/60.
2. **Ventanas de aviso:** 12/6/3 meses (recomendado) u otras.
3. **¿Quién recibe?** Rol Bienestar Social y Admin Bienestar, o usuarios concretos.
4. **¿Se notifica también al trabajador?** Recomendado: solo a Bienestar en la primera versión.
5. **Cotizaciones:** GATH no las tiene; ¿se dejan como «no evaluable» o se incorporan desde nómina/TSS?
6. **Casos especiales:** ¿incluir pensión por discapacidad y jubilación especial en la fase 1 o después?
7. **Confirmar el sujeto:** ¿activos próximos a pasar a pasivo (recomendado) o pasivos ya registrados?

## 8. Fuentes consultadas

- Tesorería de Seguridad Social (ficha de beneficios y base legal): Decreto 1.440, G.O. Extraordinaria 6.156 del 19/11/2014; Reglamento G.O. 36.618 del 11/01/1999.
- Wikipedia, «Jubilación» (sección Venezuela): pensión IVSS 60/55 y 750 cotizaciones; remisión a la ley especial de empleados públicos.
- Wikipedia, «Tesorería de Seguridad Social»: requisitos de la jubilación ordinaria (25 años, 55/60, 60 cotizaciones) y pensión por discapacidad.
- Ley Orgánica del Sistema de Seguridad Social, G.O. 39.912 del 30/04/2012.
- Ley del Estatuto de la Función Pública, G.O. 37.522 del 06/09/2002, art. 17.

> Las fuentes en línea confirman el marco y los requisitos generales; antes de fijar los valores por defecto, Consultoría Jurídica debe validar el texto vigente del Decreto 1.440 y si existe alguna norma interna de CONATEL que module los años de servicio por sexo.

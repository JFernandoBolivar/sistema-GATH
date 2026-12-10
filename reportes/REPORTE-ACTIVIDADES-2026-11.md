# Reporte mensual de actividades — Noviembre 2026

**Sistema:** GATH — Gestión de Personal (CONATEL) · **Período:** 01–22/11/2026

**En una línea:** se consolidó la operación diaria en producción (personal, fe de vida, carnet, reportes) con dos pases en el mes, quedó pendiente un único ajuste de prórrogas y se avanzó la Fase 2 (Captación y Postulación) hasta completar la Ventana 1 del postulante.

**Volumen:** 342 confirmaciones (257 cambios + 85 integraciones), 2.303 archivos, +205.274 / −48.508 líneas.

**Avance general del sistema: 82 %.** Fase 1 (base operativa) 100 % en producción · Fase 2 (onboarding, captación y documentos) ≈ 60 %, ponderada como el 45 % del alcance total.

---

## 1. Ya está en producción (pases del 16 y 19/11)

- **Personal y pasivos:** corrección de cédula desde la ficha, «¿Tiene hijos?» editable, egreso que desactiva la cuenta, APN con fórmula de RRHH, Nivel desde la Dirección General y serial del Carnet de la Patria.
- **Familiares:** orden de nacimiento 1–9, cédula de 8 dígitos, cédula distinta a la del titular, un documento por tipo y errores marcados en el formulario.
- **Autogestión:** solicitudes por registro con ciclo de aprobación y cambios propuestos (identidad, salud, estado civil, tallas), «Reportar error en datos laborales» y vivienda por país.
- **Carga masiva por Excel:** población y cambio de condición, crear cargo y asignarlo, con bloqueos y permisos.
- **Fe de Vida:** constancias, reenvío y regeneración, descarga de constancias y ventana vigente, **planilla PDF con foto y la maquetación del expediente**, estadísticas para Bienestar, registro presencial y exclusión de egresados del cálculo.
- **Carnetización:** diseñador fiel al PDF de dos caras, QR de 22 caracteres con verificación pública, vigencia por tipo, colores por nómina, eventos e invitados y endpoint para SILOG.
- **Reportes:** pasivos con fe de vida, totales por sexo, agrupación por nivel y Dirección General, Excel/PDF institucional y exportaciones asíncronas.
- **Identidad y accesos:** nueva matriz de permisos, restablecimiento de contraseñas en bloque, cuentas automáticas y app instalable (PWA).
- **Auditoría y seguridad:** IP y dispositivo en todos los registros, Argon2, token de un solo uso y cierre de las auditorías de seguridad.
- **Rendimiento y móvil:** arranque de 7,4 s a 0,2 s, vista previa del carnet de 19 s a 2 s, menú móvil corregido, teléfonos con código de país y contador único en campos con máximo.
- **Operación:** control de cambio formal y scripts de restauración de base de datos.

## 2. Pendiente del próximo pase (solo 2 ajustes)

- **Prórrogas de Fe de Vida:** una sola prórroga vigente por alcance, con extensión e historial.
- **Flujo de prórrogas por vistas** y validación de fecha.

## 3. En desarrollo (rama `feature/fase2-captacion-carnet`)

- **Carnetización II:** solicitudes con revisión de RRHH, PDF formato imprenta (sangrado y marcas de corte), reimpresión idéntica, ciclo físico (impreso/entregado/anulado), impresión por lote con dúplex, fondo por cara desde la biblioteca y plantilla heredada (LEGACY). Incluye la corrección de 16 hallazgos de auditoría.
- **Captación y Postulación (módulo nuevo):** roles, permisos y parámetros; expediente con 17 estados y 24 transiciones; credencial y portal del postulante; bandeja de Captación, psicofísico y correos. **Ventana 1 completa.**
- **Infraestructura:** SeaweedFS con identidades propias y bandeja compartida de notificaciones («el primero que actúa resuelve»).

---

## 4. Porcentaje general del sistema

| Componente | Estado | Avance |
|---|---|---|
| **Fase 1** — base operativa (personal, cargos, reportes, fe de vida, carnet, autogestión, seguridad) | En producción | **100 %** |
| **Fase 2** — onboarding, captación y documentos | En desarrollo | **≈ 60 %** |
| **Avance general del sistema** | | **≈ 82 %** |

**Fase 2 en detalle** (ponderado por las etapas del plan, 30 semanas):

| Etapa | Estado |
|---|---|
| E-0 Infraestructura · E-1 Permisos · E-2 Notificaciones · E-3 Ventana 1 · E-7 Autogestión · E-8 Carnet | ✅ Completadas (18 de 30 semanas) |
| E-4 Presupuesto y Dirección General · E-5 Documentos · E-6 Ventana 2 y asignación de cargo | ⬜ Pendientes (9 semanas) |
| E-9 Sincronización con nómina · E-10 Endurecimiento final | ⏸️ Bloqueadas / parciales |

Por tareas del seguimiento: **60 de 91 completadas (66 %)**. Lo pendiente se concentra en Presupuesto/DG, documentos oficiales y la promoción del postulante a trabajador.

**Bloqueos externos:** entrega de los formatos oficiales (HCM, Caja de Ahorro, Oferta de Servicios) y definición del sistema de nómina destino.

**Próximo paso:** bloque E — bandeja de Presupuesto, reserva de puesto, Punto de Cuenta de ingreso y aprobación de la Dirección General.

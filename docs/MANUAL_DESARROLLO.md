<p align="center">
  <img src="assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center">
  <img src="assets/logo-conatel.png" alt="Ministerio del Poder Popular para la Comunicación e Información — CONATEL" width="560">
</p>

# Manual de Desarrollo — GATH

**Sistema de Gestión Administrativa de Talento Humano**  
Comisión Nacional de Telecomunicaciones (CONATEL)

| Campo | Detalle |
|---|---|
| Versión del documento | 1.0 |
| Fecha de actualización | Diciembre de 2026 |
| Rama de referencia | `feature/fase2-captacion-procesos` |
| Público objetivo | Desarrolladores, ingenieros, soporte técnico y operaciones |

---

## Contenido

1. [Presentación y autoría](#1-presentación-y-autoría)
2. [Stack tecnológico](#2-stack-tecnológico)
3. [Arquitectura general](#3-arquitectura-general)
4. [Backend: arquitectura y convenciones](#4-backend-arquitectura-y-convenciones)
5. [Frontend: arquitectura y convenciones](#5-frontend-arquitectura-y-convenciones)
6. [Modelo de datos y diagrama entidad-relación](#6-modelo-de-datos-y-diagrama-entidad-relación)
7. [Flujos del sistema](#7-flujos-del-sistema)
8. [Entorno de desarrollo y puesta en marcha](#8-entorno-de-desarrollo-y-puesta-en-marcha)
9. [API REST](#9-api-rest)
10. [Seguridad](#10-seguridad)
11. [Pruebas y calidad](#11-pruebas-y-calidad)
12. [Despliegue y operación](#12-despliegue-y-operación)
13. [Mantenimiento y contribución](#13-mantenimiento-y-contribución)
14. [Solución de problemas frecuentes](#14-solución-de-problemas-frecuentes)
15. [Deuda técnica y pendientes conocidos](#15-deuda-técnica-y-pendientes-conocidos)
16. [Anexos](#16-anexos)

---

## 1. Presentación y autoría

Este manual describe cómo está construido, configurado, probado y desplegado **GATH**. Está pensado para que un desarrollador nuevo pueda incorporarse sin depender de conocimiento oral.

**Autoría y titularidad.** GATH fue concebido, diseñado y desarrollado de forma independiente con anterioridad a su incorporación a CONATEL. La autoría intelectual y la titularidad del sistema corresponden a los ingenieros **José Bolívar (C.I. 30.799.436)**, **Danjovit Villalba (C.I. 30.540.704)** e **Hitler Machado (C.I. 30.540.767)**. El sistema ya existía al llegar a la institución; en CONATEL se realizaron mejoras, adaptaciones e integraciones para su puesta en operación. El uso institucional y las mejoras posteriores no modifican esa autoría ni titularidad originaria.

---

## 2. Stack tecnológico

| Componente | Versión / tecnología | Notas |
|---|---|---|
| Backend | Python 3.14 en imagen Docker (`python:3.14.10`), Django 5.2.15, DRF 3.16.1 | También funciona con Python 3.11 en el entorno local de pruebas |
| Autenticación | JWT en cookies httpOnly + NextAuth (JWT) | Access/refresh emitidos por Django; sesión Next.js de hasta 8 h |
| API y documentación | `/api/v1/...`, drf-spectacular (`/api/schema/`, `/api/docs/`, `/api/redoc/`) | Respuestas JSON con sobre `{status, message, data}` |
| Base de datos | PostgreSQL 18 (compose), psycopg2 | Tablas heredadas y modelos Django |
| Almacenamiento | SeaweedFS 3.80, gateway S3 autenticado | Buckets lógicos: fotos, documentos, soportes, plantillas |
| Colas y tareas | RabbitMQ 3.13, Redis 7.4, Celery 5.6 | Worker y beat; colas separables por `CELERY_COLAS_SEPARADAS` |
| Frontend | Next.js 16.1.3 (App Router), React 19.2.3, TypeScript 5.8 | `output: "standalone"` para Docker |
| UI | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide, Recharts/D3, Konva | Diseño responsive y accesible |
| Formularios y datos | React Hook Form, Zod, SWR | Validación en cliente y servidor |
| Pruebas backend | pytest + pytest-django + pytest-cov opcional, import-linter | 4050 pruebas verificadas (1 omitida) en la entrega |
| Pruebas frontend | Vitest + Testing Library + jsdom; Playwright para E2E | 1966 pruebas unitarias verificadas |
| Calidad frontend | TypeScript, ESLint 9, Prettier | `pnpm lint` sin errores (advertencias no bloqueantes) |
| Infraestructura | Docker Compose, Gunicorn (gthread), nginx recomendado delante | Redes internas para storage/broker/cache |

Dependencias principales:

- Backend: `BACKEND/requirements.txt`.
- Frontend: `NextJS/package.json` y `NextJS/pnpm-lock.yaml` (gestor declarado: pnpm).

---

## 3. Arquitectura general

### 3.1 Diagrama de arquitectura

```mermaid
flowchart LR
    U["Navegador / PWA<br/>(usuario, trabajador, postulante)"] -->|HTTPS :3000/3001| N["Next.js 16<br/>App Router + Server Actions"]
    N -->|"Proxy /api/v1 y archivos<br/>Bearer / cookies"| D["Django 5.2 + DRF<br/>/api/v1"]
    D --> PG[("PostgreSQL<br/>datos y auditoría")]
    D -->|"objetos por clave opaca"| S3[("SeaweedFS S3<br/>fotos, docs, plantillas")]
    D --> R[("Redis<br/>caché, throttling, resultados")]
    D <--> Q[["RabbitMQ<br/>vhost gath"]]
    Q --> W["Celery worker<br/>correo, PDF, tareas"]
    Q --> B["Celery beat<br/>tareas programadas"]
    W --> PG
    W --> S3
    W --> SMTP["SMTP institucional<br/>correo saliente"]
    D --> SMTP
    N -->|"NextAuth JWT en cookie"| U
```

Principios clave:

1. **El navegador nunca habla directamente con Django ni con SeaweedFS.** Next.js consume la API de Django en el servidor (Server Actions o Route Handlers) y entrega los archivos por streaming desde el mismo origen.
2. **El control de acceso es del backend.** El frontend oculta opciones sin permiso, pero cada endpoint valida autenticación, permiso y condición del usuario. Sin permiso explícito se responde `403`.
3. **Arquitectura Onion por módulos.** Las reglas de negocio viven en `domain/` y `application/`; Django/ORM/HTTP viven en `infrastructure/` y `presentation/`. Hay contratos automáticos con `import-linter`.
4. **Tareas pesadas fuera de la petición.** Exportaciones, correos y vencimientos se ejecutan con Celery y se reintentan o programan con beat.
5. **Configuración y auditoría.** Parámetros y textos se administran desde la interfaz; las acciones sensibles se registran en `auditoria_log`.

### 3.2 Estructura del repositorio

```
.
├── BACKEND/
│   ├── apps/                  # 24 apps/módulos de dominio + legado
│   │   ├── identidad/         # cuentas, roles, permisos, auth, password
│   │   ├── organizacion/      # dependencias, direcciones, coordinaciones
│   │   ├── catalogos/         # catálogos maestros
│   │   ├── cargos/            # denominaciones, AsigTrabajo, préstamos
│   │   ├── familiares/        # cargas familiares y documentos
│   │   ├── personal/          # Employee, vivienda, salud, formación, jubilaciones
│   │   ├── pasivos/           # egresados y cargos de egreso
│   │   ├── movimientos/       # historial de movimientos
│   │   ├── carnetizacion/     # plantillas, emisión, QR, eventos, credenciales
│   │   ├── autogestion/       # mi expediente, solicitudes, procesos, censo
│   │   ├── fe_de_vida/        # procesos, solicitudes, constancias, verificación
│   │   ├── postulacion/       # captación, expedientes, presupuesto, dirección
│   │   ├── documentos/        # plantillas documentales y firma
│   │   ├── notificaciones/    # notificaciones y outbox de correo
│   │   ├── reportes/          # consultas, filtros, catálogo de columnas
│   │   ├── exportaciones/     # exportaciones asíncronas
│   │   ├── configuracion/     # parámetros, identidad visual, reglas, correo
│   │   ├── auditoria/         # consulta y exportación de bitácora
│   │   ├── carga_masiva/      # importaciones Excel
│   │   ├── puntocuenta/       # Puntos de Cuenta
│   │   └── registros/         # borradores de registro
│   ├── core/                  # kernel: dominio puro, auditoría, storage, PDF, tareas
│   ├── GATH/                  # settings, urls, wsgi, celery
│   ├── tests/                 # unit/ e integration/
│   ├── scripts/               # utilidades y verificación de migraciones
│   ├── requirements.txt
│   └── manage.py
├── NextJS/
│   ├── src/app/               # rutas App Router: (auth), (app), portal postulación, públicas
│   ├── src/modules/           # módulos con domain/application/infrastructure/ui
│   ├── src/shared/            # UI, lib, infraestructura HTTP, proveedores
│   ├── src/components/        # componentes de layout y legado
│   ├── e2e/                   # pruebas Playwright
│   ├── public/                # logos, fondos, fuentes, PWA
│   ├── package.json
│   └── next.config.ts
├── docs/                      # este manual, manual de usuario, anexos y activos
├── infra-fase2/               # soporte SeaweedFS (s3-entrypoint, plantilla identidades)
├── compose.yml                # stack completo
├── compose.example.yml        # variante de referencia
├── .env.example               # variables de la raíz
└── README.md
```

### 3.3 Comunicación frontend ↔ backend

- El frontend usa **Server Actions** para operaciones de negocio y un **proxy dinámico** `NextJS/src/app/api/v1/[...path]/route.ts` para archivos y rutas específicas.
- El proxy reenvía la cookie `dj_access` como `Authorization: Bearer` y renueva el token con `refreshTokens()` si recibe `401`.
- La lista blanca `RUTAS_PERMITIDAS` define qué archivos pueden pedirse (fotos de personal, documentos de familiares, logos, plantillas, QR, soportes, carnets). No es un proxy genérico.
- Las páginas y layouts del servidor leen la identidad visual pública con `getIdentidadPublica()` (con `cache()` de React) y la inyectan mediante `IdentidadProvider`.

---

## 4. Backend: arquitectura y convenciones

### 4.1 Capas Onion

Cada módulo de `BACKEND/apps/<modulo>/` sigue la misma estructura:

| Capa | Contenido | Regla |
|---|---|---|
| `domain/` | Entidades, value objects, servicios puros, puertos (interfaces), errores de dominio | Sin Django, sin ORM, sin HTTP, sin otras apps |
| `application/` | Casos de uso, DTOs, coordinación de puertos | Sin frameworks; recibe repositorios/servicios por parámetro (DI) |
| `infrastructure/` | Modelos Django, repositorios ORM, mappers, storage, tareas Celery, integraciones | Única capa que puede importar modelos/repositorios de otros módulos |
| `presentation/` | Vistas DRF, serializers, URLs, permisos | Delgada: valida entrada, llama al caso de uso, responde |

Contratos automáticos en `BACKEND/.importlinter` (115 contratos, ejecutar desde `BACKEND/` con `lint-imports`):

- `core.domain` y cada `apps.<mod>.domain` no dependen de framework ni librerías de I/O.
- `application` no depende de Django/DRF/Celery/boto3/PIL/requests.
- Las capas apuntan hacia adentro (`presentation → infrastructure → application → domain`).
- `domain/application/presentation` no importan otras apps (el acoplamiento entre apps solo se permite en `infrastructure`).
- Los módulos nuevos no importan apps legadas.

> Al agregar una funcionalidad, ubique primero la regla en `domain`, luego el caso de uso en `application` y finalmente el adaptador en `infrastructure`/`presentation`. Si `lint-imports` falla, no ignore el contrato: use un puerto o mueva el adaptador.

### 4.2 Módulos backend relevantes

| App | Responsabilidad principal | Modelos clave |
|---|---|---|
| `identidad` | Login, logout, refresh, recuperación/cambio de contraseña, usuarios, roles, permisos PBAC, bloqueo por intentos, desactivación por egreso | `CuentaModel`, `RolModel`, `PermisoModel`, `RolPermisoModel`, `UsuarioPermisoModel`, `PasswordInicialModel` |
| `organizacion` | Estructura organizativa y organismos adscritos | `DependenciaModel`, `DireccionGeneralModel`, `DireccionLineaModel`, `CoordinacionModel`, `OrganismoAdscritoModel` |
| `catalogos` | Tablas maestras (sexo, estatus, nómina, grado, parentesco, ubicaciones geográficas, movimientos...) | `SexoModel`, `TipoNominaModel`, `EstatusModel`, `EstadoModel`, `MunicipioModel`, etc. |
| `cargos` | Cargos, cargos específicos, asignaciones (`AsigTrabajo`), préstamos/encargadurías y vencimientos | `DenominacionCargoModel`, `AsigTrabajoModel`, `PrestamoCargoModel` |
| `personal` | Expediente del trabajador activo, vivienda, salud, formación, aptitudes, jubilaciones, carga masiva, reportes de error | `EmployeeModel` y ~30 modelos satélite |
| `familiares` | Familiares/cargas y documentos | `EmployeefamilyModel`, `FamilyDocumentModel` |
| `movimientos` | Historial de movimientos laborales | `EmployeeMovementHistoryModel` |
| `pasivos` | Egreso y datos de personal pasivo | `EmployeeEgresadoModel`, `CargoEgresadoModel` |
| `postulacion` | Períodos de captación, postulantes, expedientes, máquina de estados, presupuesto, dirección general, ventana complementaria, contratación | 16 modelos (ver ER) |
| `autogestion` | Mi expediente, solicitudes y procesos de actualización, secciones, soportes, censo de vivienda, mi carnet | `SolicitudActualizacionModel`, `ProcesoActualizacionModel`, `CambioPropuestoModel`, etc. |
| `fe_de_vida` | Procesos, solicitudes, decisiones, constancias, verificación pública, prórrogas | `ProcesoFeDeVidaModel`, `SolicitudFeDeVidaModel`, `DecisionFeDeVidaModel`, `ConstanciaFeDeVidaModel` |
| `carnetizacion` | Plantillas, biblioteca, emisión, solicitudes, ciclo físico, eventos, QR, credenciales externas | `PlantillaCarnetModel`, `CarnetEmitidoModel`, `EventoModel`, `EventoInvitadoModel`, etc. |
| `documentos` | Plantillas documentales, versiones, generación, firma por clic | `PlantillaDocumentoModel`, `VersionPlantillaDocumentoModel`, `DocumentoGeneradoModel`, `FirmaDocumentoModel` |
| `notificaciones` | Notificaciones internas y outbox de correo con reintentos | `NotificacionModel`, `EventoOutboxModel` |
| `reportes` / `exportaciones` | Consultas filtradas, catálogo de columnas, PDF/Excel, exportaciones asíncronas | `TrabajoExportacionModel` (exportaciones) |
| `configuracion` | Parámetros, identidad visual, versiones de imágenes, reglas de catálogos, correo de acceso | `ConfiguracionVisualModel`, `ParametroSistemaModel`, `VersionImagenCintilloModel`, `ReglaParentescoModel`, etc. |
| `auditoria` / `carga_masiva` / `puntocuenta` / `registros` | Bitácora, importación Excel, Puntos de Cuenta, borradores de alta | Varios |
| `core` | Dominio/kernel compartido, auditoría, almacenamiento SeaweedFS, generación PDF, tareas base, throttles | — |

### 4.3 Convenciones de backend

- **Respuesta JSON:** usar helpers `ok(data, message)` / `fail(message, status=...)` para mantener `{status, message, data}`.
- **Permisos:** `HasPermission('modulo.accion')` en vistas DRF. Para permisos propios de un usuario o condición (p. ej. PASIVO), validar en el caso de uso o vista; nunca confiar en el cliente.
- **Zero-IDOR:** la cédula del usuario autenticado sale de `request.user`, nunca del cuerpo/URL cuando se trata de datos propios.
- **Validación:** los serializers validan forma; los casos de uso/dominio validan reglas y lanzan `ValidationError`/errores de dominio. Los mensajes se muestran al usuario en español.
- **Auditoría:** `registrar_auditoria(...)` con `trace_id`, actor (id/cédula/rol), módulo, recurso, estado previo/nuevo y origen de la petición para operaciones sensibles (configuración, usuarios, permisos, documentos, descargas, decisiones de ingreso, aprobaciones, etc.).
- **Tareas Celery:** declarar en `apps/<modulo>/infrastructure/tasks/`, encolarlas mediante el puerto `TaskQueue` (nunca `.delay()` directo desde dominio/aplicación) y registrarlas en `CELERY_RUTAS_POR_COLA` si se usan colas separadas. El test `tests/unit/core/test_colas_celery.py` verifica que toda tarea esté clasificada.
- **Almacenamiento:** subir archivos con `SeaweedFSStorage` y claves opacas generadas por el sistema; nunca exponer claves del almacén al navegador. Los archivos se sirven por streaming autenticado desde Django/Next.
- **Migraciones:** una migración por cambio de esquema, con dependencia explícita; ejecutar `makemigrations --check --dry-run` y `scripts/verificar_migraciones.sh` antes de integrar.
- **Modelos heredados:** algunas tablas (`USER_cuenta`, `USER_rol`, `Employee`, `AsigTrabajo`, etc.) conservan nombres/columnas legadas; respetar `db_column`, `db_table` y `managed` existentes.

### 4.4 Autenticación y sesión

- Django expone `/api/v1/identidad/auth/login/`, `/refresh/`, `/logout/`, `/me/`, `/cambiar-password/`, `/solicitar-recuperacion/`, `/restablecer-password/`.
- Los tokens viajan en cookies `dj_access` y `dj_refresh` (httpOnly). `CookieJWTAuthentication` acepta cookie o `Authorization: Bearer`.
- NextAuth mantiene la sesión del usuario (JWT, 8 h) con `role`, `permisos[]`, `condicionTrabajador`, datos de dirección y bandera `debeCambiarPassword`.
- El postulante usa una sesión de invitado independiente con token firmado y expiración propia (≤ 2 h); no obtiene permisos de empleado.
- Contraseñas con Argon2id (parámetros OWASP) y fallback PBKDF2; política de vencimiento de claves iniciales y bloqueo por intentos fallidos.

### 4.5 Modelo de permisos

- Formato de permiso: `modulo.accion` en minúsculas (p. ej. `personal.editar_laborales`, `fe_de_vida.aprobar_directo`).
- El catálogo y la matriz inicial viven en `BACKEND/apps/identidad/management/commands/seed_permisos.py`; es **idempotente** y no pisa cambios hechos desde la interfaz salvo `--forzar-matriz`.
- Resolución: permisos del rol + permisos individuales concedidos − restricciones individuales. El frontend recibe la lista efectiva en la sesión.
- El catálogo completo se documenta en [MATRIZ_PERMISOS.md](anexos/MATRIZ_PERMISOS.md).

### 4.6 Notificaciones, correo y tareas programadas

- Las notificaciones internas se guardan en `notificaciones_notificacion` (leída/atendida, módulo, permiso destino, enlace, clave única).
- El correo sale por `notificaciones_evento_outbox` y se envía con Celery; si falla se reintenta con backoff configurable. En desarrollo, el outbox puede enviar correos reales: use direcciones `@ejemplo.invalid` en pruebas.
- El calendario de Celery está definido en `GATH/settings.py` (`CELERY_BEAT_SCHEDULE`): vencimientos de préstamos, procesos de autogestión y fe de vida, períodos de captación, reservas vencidas, alertas de jubilación, barrido de claves iniciales, métricas de cola, retención de datos, limpieza de borradores, etc.

---

## 5. Frontend: arquitectura y convenciones

### 5.1 Organización

- **App Router (`src/app/`):**
  - `(auth)/`: login, recuperar contraseña, restablecer contraseña.
  - `(app)/`: rutas autenticadas del personal (dashboard, personal, pasivos, carnetización, autogestión, administración, ingreso, reportes, auditoría, configuración...).
  - `postulacion/`: portal público/autenticado del postulante.
  - Públicas: `/carnet/[hash]`, `/fe-de-vida/verificar/[codigo]`, `/offline`.
- **Módulos (`src/modules/<dominio>/`):**
  - `domain/`: tipos, entidades, reglas puras, validaciones.
  - `application/`: DTOs, casos de uso y puertos.
  - `infrastructure/`: HTTP (`*-api.ts`), repositorios, mappers, server actions (`*-actions.ts`).
  - `ui/`: vistas, componentes, esquemas Zod, tablas y filtros.
- **Compartido (`src/shared/`):** componentes UI (shadcn), infraestructura HTTP (`apiClient`, manejo de errores y sesión expirada), utilidades de permisos (`evaluador-iam`, `permiso-menu`), identidad visual y componentes de layout.

### 5.2 Patrones de UI

- Los componentes de servidor cargan datos y pasan **DTOs** a componentes de presentación; las mutaciones usan **Server Actions** con `useTransition` y manejo de errores.
- Los formularios usan `react-hook-form` + `zodResolver`; los mensajes de error se muestran en español y asociados a cada campo.
- Las listas usan `BarraFiltros`, paginación y estados de carga/vacío/error consistentes; en móvil los filtros se colapsan.
- El **menú lateral** filtra entradas por `permisos` y, en autogestión, por condición `ACTIVO`/`PASIVO` y configuración del backend.
- La **identidad visual** se consume con `useIdentidad()` (`IdentidadProvider`) y `LogoInstitucional`; las URLs personalizadas se versionan con `urlVersionada()` para invalidar caché.
- Las imágenes configurables usan `<img>` con `loading="lazy"` (deshabilitando la regla de `next/image` cuando la URL es dinámica). Los archivos privados se piden siempre por el proxy `/api/v1/...` del mismo origen.

### 5.3 Identidad visual

- Backend: `ConfiguracionVisualModel` guarda textos en `textos_web` (JSON validado) y claves de 9 imágenes web (`logo_sistema`, `logo_login`, `fondo_login`, `fondo_dashboard`, `favicon`, imágenes de 4 módulos) más las 3 imágenes del cintillo PDF.
- Endpoints públicos: `GET /api/v1/configuracion/identidad-publica/` y `GET /api/v1/configuracion/identidad/archivo/<slug>/` (sin sesión, solo para login/shell; caché pública de 5 min).
- Endpoints protegidos: `PUT /api/v1/configuracion/visual/`, subida/restablecimiento de imágenes, versiones y restauración; exigen `configuracion.editar` para escritura.
- Validaciones de imagen: tipo MIME/extensión, tamaño máximo, dimensiones mínimas y relación de aspecto por uso (definidas en `configuracion_visual_views.py`), además de verificación con Pillow. Se guardan versiones y se audita cada cambio.
- Frontend: el servidor lee la identidad en `root layout`, layouts de auth/dashboard y metadatos dinámicos; si Django no responde, usa los valores por defecto de `IDENTIDAD_PUBLICA_DEFECTO`.

---

## 6. Modelo de datos y diagrama entidad-relación

> Los nombres de entidades corresponden a los modelos Django; las tablas reales pueden conservar nombres legados (`db_table`) como `USER_cuenta`, `USER_rol`, `RAC_employeefamily`, etc. El diagrama es de alto nivel: los detalles de columnas están en los `models.py` de cada app.

### 6.1 ER — Núcleo institucional, acceso y carnetización

```mermaid
erDiagram
    Dependencia ||--o{ DireccionGeneral : contiene
    DireccionGeneral ||--o{ DireccionLinea : contiene
    DireccionLinea ||--o{ Coordinacion : contiene

    Employee ||--o{ AsigTrabajo : ocupa
    Dependencia ||--o{ AsigTrabajo : ubica
    DireccionGeneral ||--o{ AsigTrabajo : ubica
    DireccionLinea ||--o{ AsigTrabajo : ubica
    Coordinacion ||--o{ AsigTrabajo : ubica
    DenominacionCargo ||--o{ AsigTrabajo : denomina
    DenominacionCargoEspecifico ||--o{ AsigTrabajo : especializa
    TipoNomina ||--o{ AsigTrabajo : clasifica
    Estatus ||--o{ AsigTrabajo : estado
    Grado ||--o{ AsigTrabajo : grado
    TipoPersonal ||--o{ AsigTrabajo : tipo
    OrganismoAdscrito ||--o{ AsigTrabajo : adscribe

    Employee ||--o{ Employeefamily : tiene
    Parentesco ||--o{ Employeefamily : parentesco
    Employeefamily ||--o{ FamilyDocument : documentos
    Employee ||--o{ DatosVivienda : habita
    Employee ||--o{ PerfilSalud : salud
    Employee ||--o{ PerfilFisico : tallas
    Employee ||--o{ FormacionAcademica : estudios
    Employee ||--o{ FormacionComplementaria : cursos
    Employee ||--o{ ContactoEmergencia : contactos
    Employee ||--o{ AntecedenteServicio : servicios
    Employee ||--o{ AlertaJubilacion : alertas
    Employee ||--o{ EmployeeMovementHistory : movimientos
    TipoMovimiento ||--o{ EmployeeMovementHistory : motivo
    Cuenta ||--o{ EmployeeMovementHistory : ejecuta
    Employee ||--o| EmployeeEgresado : egreso
    TipoMovimiento ||--o{ EmployeeEgresado : motivo
    EmployeeEgresado ||--o{ CargoEgresado : ultimo_cargo

    Employee ||--o| Cuenta : acceso
    Rol ||--o{ Cuenta : asigna
    Rol ||--o{ RolPermiso : tiene
    Permiso ||--o{ RolPermiso : incluido
    Cuenta ||--o{ UsuarioPermiso : excepcion
    Permiso ||--o{ UsuarioPermiso : permiso
    Departamento ||--o{ Cuenta : agrupa

    Employee ||--o{ CarnetEmitido : recibe
    PlantillaCarnet ||--o{ CarnetEmitido : genera
    PlantillaCarnet ||--o{ PlantillaCarnet : versiona
    CarnetEmitido ||--o{ CarnetCiclo : ciclo_fisico
    Evento ||--o{ EventoCategoria : categorias
    Evento ||--o{ EventoZona : zonas
    Evento ||--o{ EventoInvitado : invita
    EventoCategoria ||--o{ EventoInvitado : clasifica
    EventoZona ||--o{ EventoInvitado : ubica
    Employee ||--o{ EventoInvitado : titular
    EventoInvitado ||--o{ EventoRegistroAcceso : accesos
    Evento ||--o{ EventoRegistroAcceso : registra
```

### 6.2 ER — Procesos de ingreso, autogestión, fe de vida y documentos

```mermaid
erDiagram
    Postulante ||--o{ ExpedientePostulacion : presenta
    PeriodoCaptacion ||--o{ ExpedientePostulacion : convoca
    PeriodoCaptacion ||--o{ PuestoConvocado : oferta
    PeriodoCaptacion ||--o{ DocumentoRequerido : exige
    PuestoConvocado ||--o{ RequisitoCargo : requisitos
    PuestoConvocado ||--o{ DocumentoRequerido : exige
    PuestoConvocado ||--o{ PostulacionCargo : recibe
    ExpedientePostulacion ||--o{ PostulacionCargo : selecciona
    ExpedientePostulacion ||--o{ TransicionExpediente : historial
    ExpedientePostulacion ||--o{ CredencialPostulante : credencial
    ExpedientePostulacion ||--o{ ReservaPuesto : reserva
    ExpedientePostulacion ||--o{ ConstanciaPresupuestaria : constancia
    ExpedientePostulacion ||--o{ PuntoCuentaIngreso : punto_cuenta
    ExpedientePostulacion ||--o{ ResultadoPsicofisico : psicofisico
    ExpedientePostulacion ||--o{ VerificacionDocumento : verifica
    DocumentoRequerido ||--o{ VerificacionDocumento : evaluado
    ExpedientePostulacion ||--o{ TareaIncorporacion : incorporacion
    ExpedientePostulacion ||--o{ ExcepcionDocumental : excepcion
    ExpedientePostulacion ||--o| Employee : promueve

    ProcesoActualizacion ||--o{ SolicitudActualizacion : convoca
    SolicitudActualizacion ||--o{ SeccionAbierta : secciones
    SolicitudActualizacion ||--o{ ProrrogaVentana : prorrogas
    SolicitudActualizacion ||--o{ CambioPropuesto : cambios
    SolicitudActualizacion ||--o{ SoporteDocumental : soportes
    Employee ||--o{ RespuestasEncuesta : responde
    PreguntasEncuestas ||--o{ OpcionesPregunta : opciones
    PreguntasEncuestas ||--o{ RespuestasEncuesta : pregunta
    OpcionesPregunta ||--o{ RespuestasEncuesta : opcion

    ProcesoFeDeVida ||--o{ SolicitudFeDeVida : convoca
    SolicitudFeDeVida ||--o{ DecisionFeDeVida : decisiones
    SolicitudFeDeVida ||--o{ ConstanciaFeDeVida : constancia
    ConstanciaFeDeVida ||--o{ ReenvioConstancia : reenvios
    ProcesoFeDeVida ||--o{ ProrrogaProcesoFeDeVida : prorrogas

    PlantillaDocumento ||--o{ VersionPlantillaDocumento : versiones
    PlantillaDocumento ||--o{ DocumentoGenerado : genera
    VersionPlantillaDocumento ||--o{ DocumentoGenerado : version
    DocumentoGenerado ||--o{ FirmaDocumento : firma
    PlantillaDocumento ||--o{ ValoresDocumento : campos

    ConfiguracionVisual ||--o{ VersionImagenCintillo : versiones
```

### 6.3 Diccionario resumido de entidades clave

| Entidad | Tabla física típica | Notas |
|---|---|---|
| `Employee` | `Employee` | Clave natural `cedulaidentidad`; foto en `foto_objeto` (clave opaca), campos de origen del expediente |
| `AsigTrabajo` | `AsigTrabajo` | Puesto/código, empleado (nullable para vacante), catálogos y ubicación; `unique_together` con tipo de nómina |
| `Employeefamily` | `RAC_employeefamily` | Familiar del empleado; parentesco, misma entidad, heredero, documentos |
| `EmployeeEgresado` / `CargoEgresado` | `EmployeeEgresado` / `CargoEgresado` | Datos de egreso y snapshot del último cargo |
| `CuentaModel` | `USER_cuenta` | Login (correo), rol, departamento, cédula OneToOne con `Employee`, `is_active` |
| `RolModel` / `PermisoModel` | `USER_rol` / `identidad_permiso` | Roles y catálogo de permisos; matriz en `identidad_rol_permiso` |
| `ConfiguracionVisualModel` | `configuracion_configuracion_visual` | Textos web y claves de imágenes; una fila de configuración |
| `ExpedientePostulacionModel` | `postulacion_expediente` | 35 campos: estado, período, propuesta de cargo, ventanas, fotos, bloqueo, etc. |
| `SolicitudFeDeVidaModel` | `fe_de_vida_solicitud` | Estado, evidencia, envíos, canal, via de aprobación, decisiones |
| `ConstanciaFeDeVidaModel` | `fe_de_vida_constancia` | PDF/QR y código de verificación pública |
| `PlantillaCarnetModel` | `CarnetPlantillaMotor` | Definición JSON de caras/elementos, reglas de uso, versiones y estado |
| `CarnetEmitidoModel` | `CarnetEmitido` | Hash de seguridad, snapshot de plantilla, vencimiento, activo |
| `NotificacionModel` | `notificaciones_notificacion` | Destinatario por cédula, módulo, permiso destino, leída/atendida, clave única |
| `EventoOutboxModel` | `notificaciones_evento_outbox` | Correo pendiente/enviado/fallido con reintentos |

---

## 7. Flujos del sistema

### 7.1 Flujo general de navegación y seguridad

```mermaid
flowchart TD
    A["Acceso a GATH"] --> B{"¿Tiene sesión?"}
    B -- No --> C["Login / recuperación / portal postulante"]
    C --> D["Django valida credenciales<br/>Argon2 + throttle + bloqueo"]
    D --> E["NextAuth crea sesión JWT<br/>con permisos y condición"]
    E --> F["Dashboard: tarjetas según permisos"]
    B -- Sí --> F
    F --> G["Módulo seleccionado"]
    G --> H["Next.js valida sesión y ruta"]
    H --> I["Server Action / proxy → Django"]
    I --> J["DRF autentica cookie/Bearer<br/>HasPermission + condición + auditoría"]
    J --> K["Caso de uso → dominio → repositorio"]
    K --> L["Respuesta {status, message, data}"]
    L --> M["UI actualiza tabla/formulario/notificación"]
```

### 7.2 Autenticación y petición autenticada

```mermaid
sequenceDiagram
    participant N as Navegador
    participant X as Next.js (Server Action / Proxy)
    participant D as Django + DRF
    participant P as PostgreSQL
    N->>X: POST login (correo, contraseña)
    X->>D: POST /api/v1/identidad/auth/login/
    D->>P: Buscar cuenta, verificar hash y permisos
    D-->>X: Tokens + perfil + permisos (cookies httpOnly)
    X-->>N: Sesión NextAuth + redirección al Dashboard
    N->>X: Solicita módulo / recurso
    X->>X: Valida sesión y permisos de menú/ruta
    X->>D: Server Action o GET /api/v1/... con Bearer
    D->>D: Autenticación + HasPermission + condición
    D->>P: Consulta/transacción + auditoría
    D-->>X: JSON {status, message, data}
    X-->>N: HTML/DTO/render
```

### 7.3 Proceso de ingreso de personal (máquina de 17 estados)

```mermaid
flowchart TD
    PRE["PRE_REGISTRADO"] --> CAP["EN_CAPTURA"]
    CAP --> ENV["ENVIADO_CAPTACION"]
    CAP --> EXP["EXPIRADO"]
    PRE --> EXP
    ENV --> CORR["EN_CORRECCION_DATOS"]
    CORR --> ENV
    ENV --> RECH_C["RECHAZADO_CAPTACION"]
    ENV --> PRES["EN_PRESUPUESTO"]
    ENV --> DG["EN_DIRECCION_GENERAL"]
    ENV --> APR["APROBADO"]
    PRES --> CORR_C["EN_CORRECCION_CARGO"]
    CORR_C --> PRES
    PRES --> DIF["DIFERIDO_PRESUPUESTO"]
    DIF --> PRES
    DIF --> DES["DESISTIDO"]
    PRES --> DG
    DG --> RECH_D["RECHAZADO_DIRECCION"]
    DG --> APR
    APR --> CONS["CONSOLIDANDO"]
    CONS --> CONS
    CONS --> EXP
    CONS --> REV["EN_REVISION_FINAL"]
    REV --> CONS
    REV --> LISTO["LISTO_PARA_ASIGNAR"]
    LISTO --> CONT["CONTRATADO"]
    LISTO --> PRES
    LISTO --> ENV
```

Notas del flujo:

- Los estados terminales son `CONTRATADO`, `RECHAZADO_CAPTACION`, `RECHAZADO_DIRECCION`, `EXPIRADO` y `DESISTIDO`.
- La máquina y sus guardas están en `BACKEND/apps/postulacion/domain/services/maquina_estados.py`; las transiciones registran historial (salvo autotransiciones de borrador).
- El proceso puede configurarse sin Presupuesto y/o sin Dirección General (`requiere_presupuesto`, `requiere_direccion_general`); existen transiciones específicas para esos casos.
- La contratación es atómica: promueve `Postulante → Employee`, ocupa el puesto, genera documentos de contratación y tareas de incorporación; si algo falla, hace rollback.
- Tareas programadas: cierre de períodos, liberación de reservas vencidas, paso a `DESISTIDO`/`EXPIRADO` según plazos.

### 7.4 Autogestión: solicitud de actualización de datos

```mermaid
flowchart TD
    A["Trabajador activo"] --> B["Solicitar actualización<br/>(ventana o proceso habilitado)"]
    B --> C["Editar borrador por secciones<br/>y subir soportes"]
    C --> D["Enviar solicitud"]
    D --> E["Bienestar Social revisa comparativo<br/>valor actual vs. propuesto"]
    E -- Devuelve --> F["Solicitud DEVUELTA<br/>con motivo"]
    F --> C
    E -- Rechaza --> G["Solicitud RECHAZADA"]
    E -- Aprueba total/parcial --> H["Aplica cambios aprobados<br/>al expediente"]
    H --> I["Notificación al trabajador<br/>y registro de auditoría"]
    E --> J["Procesos masivos:<br/>prórrogas, cobertura y recordatorios"]
```

- Entidades: `ProcesoActualizacionModel` (alcance, secciones, campos, ventanas, recordatorios) y `SolicitudActualizacionModel` (borrador, secciones habilitadas, cambios propuestos, soportes, decisión).
- Los cambios se aplican solo al aprobar sobre datos reales (`Employee`, vivienda, contacto, formación, familiares), nunca directamente por el trabajador.
- Configuración relacionada: Administración → Configuración → Solicitudes de actualización y Reglas de catálogos.

### 7.5 Fe de vida de pasivos

```mermaid
flowchart TD
    A["ProcesoFeDeVida<br/>BORRADOR → ABIERTO → CERRADO"] --> B["Pasivo con proceso vigente"]
    B --> C["Solicitud BORRADOR / DEVUELTA"]
    C --> D["Acta de cambios + evidencia<br/>(cámara o archivo)"]
    D --> E["Enviar → PENDIENTE_REVISION"]
    E --> F{"Revisión Bienestar"}
    F -- Devuelve --> G["DEVUELTA (opcional nueva foto)"]
    G --> D
    F -- Rechaza --> H["RECHAZADA"]
    F -- Check Analista / Administradora --> I["PENDIENTE_SEGUNDO_CHECK / VALIDADA"]
    I -- Aprobar directo Administradora --> J["VALIDADA"]
    I --> K["Genera Constancia PDF + QR"]
    K --> L["Verificación pública<br/>/fe-de-vida/verificar/{codigo}"]
    E --> M["Alternativa presencial:<br/>Bienestar registra comparecencia"]
```

- Reglas: doble check de personas/roles distintos; la Administradora puede aprobar directo con justificación; el pasivo solo edita en `BORRADOR` o `DEVUELTA`; la evidencia se guarda con clave opaca y su consulta se audita.
- Las prórrogas (generales o individuales) extienden el plazo sin cambiar el alcance del proceso; las constancias solo se verifican públicamente si la solicitud está `VALIDADA`.
- Contrato detallado de endpoints en [API_FE_DE_VIDA.md](anexos/API_FE_DE_VIDA.md).

### 7.6 Carnetización

```mermaid
flowchart TD
    A["Trabajador / solicitud de carnet"] --> B["Buscar y validar datos + foto"]
    B --> C["Elegir motivo y plantilla según reglas<br/>(tipo credencial, nómina, condición)"]
    C --> D["Generar carnet PDF con QR<br/>y snapshot de plantilla"]
    D --> E["Ciclo físico:<br/>emitido → impreso → entregado"]
    E --> F["Validación pública del QR<br/>/carnet/{hash}"]
    F --> G["Ficha pública con datos<br/>según preferencia de privacidad"]
    H["Eventos"] --> I["Categorías, zonas e invitados"]
    I --> J["Emitir credenciales / enviar correo"]
    J --> K["Control de entrada QR<br/>+ bitácora de accesos"]
    L["Credenciales externas"] --> M["Visitantes / contratistas / temporales"]
    M --> E
```

- El diseñador de plantillas usa Konva/React-Konva en el frontend y guarda definiciones JSON validadas en backend; la biblioteca de medios reutiliza imágenes/fondos PDF rasterizados.
- La emisión usa un dibujador único para PDF individual y por lote (misma apariencia), con reglas de color/plantilla por tipo de nómina y condición real.
- El hash de seguridad del carnet y el QR permiten validar autenticidad y registrar accesos a eventos; la ficha médica tiene control adicional.

### 7.7 Reportes y exportaciones asíncronas

```mermaid
flowchart TD
    A["UI Reportes<br/>filtros + columnas (máx. 11)"] --> B["POST /api/reports/pdf<br/>o /api/v1/reportes/.../excel/"]
    B --> C["Next.js valida sesión<br/>y reenvía a Django"]
    C --> D["Django valida permiso<br/>reportes.generar_pdf / excel"]
    D --> E{"¿Reporte grande?"}
    E -- No --> F["Genera PDF/Excel en memoria<br/>y responde 200"]
    E -- Sí --> G["Encola exportación en Celery<br/>responde 202 + job id"]
    G --> H["Worker consulta datos por lotes<br/>aplica catálogo de columnas"]
    H --> I["Genera archivo en SeaweedFS<br/>con TTL configurable"]
    I --> J["UI consulta estado<br/>y descarga cuando está listo"]
    F --> K["Descarga / registro de auditoría"]
    J --> K
```

- El catálogo de columnas por reporte está duplicado intencionalmente en backend (`apps/reportes/application/catalogos/columnas_reporte.py`) y frontend (`modules/reportes/application/catalogos/columnas-reportes.ts`) con pruebas de contrato.
- Límites configurables: `REPORTES_MAX_FILAS`, `REPORTES_MAX_FILAS_PDF`, `EXPORTACIONES_*`. Si se alcanza el tope, la UI avisa (`X-Reporte-Truncado` o campo `truncado`).

### 7.8 Identidad visual configurable

```mermaid
flowchart TD
    A["Administrador<br/>Configuración → Identidad visual"] --> B["Editar textos<br/>(sin HTML, longitudes)"]
    A --> C["Subir/restablecer imágenes<br/>(formato, tamaño, dimensiones)"]
    B --> D["PUT /api/v1/configuracion/visual/"]
    C --> E["POST /api/v1/configuracion/visual/logo/{campo}/"]
    E --> F["Valida con serializers + Pillow"]
    F --> G["Sube a SeaweedFS<br/>y registra versión"]
    D --> H["Guarda textos_web<br/>y audita cambio"]
    G --> H
    H --> I["GET /api/v1/configuracion/identidad-publica/<br/>(sin sesión)"]
    I --> J["Next.js SSR: root layout, login, dashboard,<br/>metadatos y sidebar"]
    J --> K["urlVersionada invalida caché<br/>cuando cambia actualizado_en"]
```

### 7.9 Notificaciones y outbox de correo

```mermaid
flowchart LR
    A["Evento de negocio<br/>(solicitud, decisión, movimiento)"] --> B["Caso de uso crea Notificacion<br/>y/o evento outbox"]
    B --> C[("notificaciones_notificacion<br/>notificaciones_evento_outbox")]
    C --> D["Celery worker<br/>envía por SMTP"]
    D -- Éxito --> E["Marca ENVIADO"]
    D -- Error --> F["Reintenta con backoff<br/>hasta máximo de intentos"]
    F --> D
    F -- Agotado --> G["Marca FALLIDO<br/>visible en administración"]
    C --> H["UI sondea /notificaciones/estado/<br/>cada 15 s con ETag"]
```

### 7.10 Despliegue y ciclo de cambio

```mermaid
flowchart TD
    A["Rama feature"] --> B["Desarrollo + pruebas locales"]
    B --> C["Commit + push a GitHub"]
    C --> D["Revisión / integración en rama de trabajo"]
    D --> E["Pipeline de verificación:<br/>pytest, import-linter, vitest, tsc, lint, build"]
    E --> F["Construir imágenes Docker<br/>(backend + frontend)"]
    F --> G["Desplegar con docker compose<br/>(bootstrap + migrate + seed)"]
    G --> H["Healthchecks: /api/v1/health/,<br/>Django, Next.js, Celery"]
    H --> I["Verificación funcional y E2E"]
```

---

## 8. Entorno de desarrollo y puesta en marcha

### 8.1 Requisitos

- **Docker Compose (recomendado):** Docker Engine 24+, Compose v2, red externa `portainer_network` y volumen `portainer_data` (o ajustar `compose.yml`).
- **Desarrollo local:** Python 3.11+ (el entorno verificado usa 3.11.2), `pip`, Node.js 24+ (imagen usa Node 26), `pnpm`, PostgreSQL accesible, opcionalmente Redis/RabbitMQ/SeaweedFS.
- Acceso a la red interna para GitLab (`origin`) y GitHub (`github`).

### 8.2 Variables de entorno

Nunca versionar `.env` reales. Plantillas: `.env.example` (raíz), `BACKEND/.env.example`, `NextJS/.env.example`.

**Raíz (`.env`, interpolado por Compose):**

| Variable | Uso |
|---|---|
| `RABBITMQ_USER`, `RABBITMQ_PASS` | Credenciales de RabbitMQ (obligatorias) |
| `REDIS_PASS` | Contraseña de Redis, solo caracteres URL-safe |
| `DJANGO_DB_HOST` | Opcional; host de PostgreSQL visto por los contenedores |
| `FRONTEND_URL`, `NEXTAUTH_URL` | URLs públicas para correos, QR y sesión |
| `PUERTO_DJANGO`, `PUERTO_NEXTJS` | Puertos publicados (por defecto 8001 y 3001) |
| `GATH_MEDIA_DIR`, `GATH_STATICFILES_DIR` | Rutas de volúmenes en el host |
| `CELERY_CONCURRENCY` | Concurrencia del worker |

**Backend (`BACKEND/.env`):**

| Grupo | Variables clave |
|---|---|
| Django | `DJANGO_SECRET_KEY` (obligatoria), `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `DJANGO_NUM_PROXIES`, `FRONTEND_URL` |
| Base de datos | `DJANGO_DB_NAME`, `DJANGO_DB_USER`, `DJANGO_DB_PASSWORD`, `DJANGO_DB_HOST`, `DJANGO_DB_PORT`, `DJANGO_CONN_MAX_AGE`, `DJANGO_CONN_HEALTH_CHECKS` |
| Seguridad/TLS | `DJANGO_SESSION_COOKIE_SECURE`, `DJANGO_CSRF_COOKIE_SECURE`, `DJANGO_SECURE_SSL_REDIRECT`, `DJANGO_SECURE_HSTS_SECONDS`, `DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS`, `DJANGO_SECURE_PROXY_SSL_HEADER`, `DJANGO_JWT_SIGNING_KEY` |
| Correo | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `EMAIL_TIMEOUT`, `DEFAULT_FROM_EMAIL`, `DOMINIO_CORREO_INSTITUCIONAL` |
| Outbox | `NOTIFICACIONES_CORREO_MAX_INTENTOS`, `NOTIFICACIONES_CORREO_BACKOFF_SEGUNDOS` |
| Almacenamiento | `SEAWEEDFS_S3_ENDPOINT`, `SEAWEEDFS_S3_ACCESS_KEY`, `SEAWEEDFS_S3_SECRET_KEY`, `SEAWEEDFS_S3_BUCKET` |
| Caché/Celery | `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `CELERY_COLAS_SEPARADAS`, `CELERY_HEARTBEAT_FILE` |
| Límites | `MAX_UPLOAD_SIZE`, `REPORTES_MAX_FILAS`, `REPORTES_MAX_FILAS_PDF`, `EXPORTACIONES_TTL_HORAS`, `EXPORTACIONES_MAX_ACTIVAS_POR_USUARIO`, `EXPORTACIONES_MAX_MINUTOS_EN_CURSO` |
| Throttling | `LOGIN_THROTTLE_RATE`, `PASSWORD_RESET_THROTTLE_RATE`, `UPLOAD_THROTTLE_RATE`, `EXPORT_THROTTLE_RATE`, `REFRESH_THROTTLE_RATE`, `FE_DE_VIDA_VERIFICACION_PUBLICA_THROTTLE_RATE` |
| Operación | `SEED_PERMISOS`, `SUPERADMIN_CEDULA`, `FE_DE_VIDA_EVIDENCIA_LADO_MINIMO_PX`, `FE_DE_VIDA_URL_VERIFICACION`, `CARNET_VALIDATOR_URL`, `INTEGRACION_CARNET_API_KEYS`, `LOG_LEVEL` |

**Frontend (`NextJS/.env`):**

| Variable | Uso |
|---|---|
| `DJANGO_API_SERVER` | URL interna del backend (`http://djangoapp:8000` en Docker) |
| `AUTH_COOKIE_SECURE` | `true` con HTTPS; `false` solo en HTTP local |
| `AUTH_TRUST_HOST` | `true`; confía en `x-forwarded-host/proto` |
| `AUTH_SECRET`, `AUTH_SECRET_PREVIOUS` | Firma de sesión NextAuth y rotación |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | Clave de Server Actions (producción) |
| `ALLOWED_DEV_ORIGINS` | Orígenes extra solo para `next dev` |

### 8.3 Arranque con Docker Compose

```bash
cp .env.example .env
cp BACKEND/.env.example BACKEND/.env
cp NextJS/.env.example NextJS/.env
# Editar valores y generar secretos aleatorios (nunca dejar __GENERAR__ o <CAMBIAR>)

docker compose up -d --build
docker compose ps
docker compose logs -f django bootstrap celery_worker
```

Servicios definidos en `compose.yml`:

| Servicio | Función | Puertos por defecto |
|---|---|---|
| `bootstrap` | Ejecuta migraciones, seed de permisos y `preparar_produccion --automatico` una vez | — |
| `django` | Gunicorn (gthread), API HTTP y streaming de archivos | `${PUERTO_DJANGO:-8001}:8000` |
| `nextjs` | Next.js standalone (SSR/Server Actions) | `${PUERTO_NEXTJS:-3001}:3000` |
| `celery_worker` | Cola `gath` (o colas separadas si se habilita) | — |
| `celery_beat` | Tareas programadas (`CELERY_BEAT_SCHEDULE`) | — |
| `postgres` | Base de datos | No publicado |
| `sw_master/sw_volume/sw_filer/sw_s3/sw_init` | SeaweedFS y buckets | Red interna `storage`; no publicados |
| `rabbitmq` | Broker | Red interna `broker`; no publicado |
| `redis` | Caché/throttling/resultados | Red interna `cache`; no publicado |
| `portainer` | Administración de contenedores solo local | `127.0.0.1:9443` |

> **Red y seguridad:** `compose.yml` define redes `storage`, `broker` y `cache` como internas (`internal: true`). No publique puertos de SeaweedFS, RabbitMQ ni Redis al host. Solo `django`, `nextjs` y Portainer (en loopback) quedan accesibles.

El `sw_s3` genera su archivo de identidades en `/tmp` al arrancar (`infra-fase2/seaweedfs/s3-entrypoint.sh`) a partir de las variables S3 de `BACKEND/.env`; si faltan o tienen `__GENERAR__`, el servicio no arranca (fallo cerrado). Los buckets se crean con `sw_init`.

### 8.4 Arranque local sin Docker

**Backend:**

```bash
cd BACKEND
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# Crear BACKEND/.env con BD local (y opcionalmente REDIS_URL/CELERY_BROKER_URL vacíos)
python manage.py migrate
python manage.py seed_permisos
python manage.py preparar_produccion --automatico   # solo si la base está vacía
python manage.py createcachetable                  # si no se usa Redis
python manage.py runserver 0.0.0.0:8000
```

Sin `REDIS_URL`/`CELERY_BROKER_URL`, las tareas Celery y exportaciones asíncronas no estarán disponibles; el sistema falla cerrado en esos flujos. Para probar tareas, levante Redis/RabbitMQ y un worker con las variables correspondientes.

**Frontend:**

```bash
cd NextJS
pnpm install
# Crear NextJS/.env:
# DJANGO_API_SERVER=http://127.0.0.1:8000
# AUTH_COOKIE_SECURE=false (solo HTTP local)
# AUTH_TRUST_HOST=true
pnpm dev
```

El backend de desarrollo usa `DJANGO_SECURE_SSL_REDIRECT=False`, cookies Secure en `False` y `DJANGO_DEBUG=True` para trabajar por HTTP local; en producción esos valores deben ser seguros.

### 8.5 Comandos de gestión útiles

| Comando | Cuándo usarlo |
|---|---|
| `python manage.py migrate` | Aplicar migraciones pendientes |
| `python manage.py seed_permisos` | Sembrar/actualizar catálogo de permisos y matriz de roles (idempotente) |
| `python manage.py preparar_produccion --automatico` | Bootstrap inicial: superadmin, datos base y tareas de preparación |
| `python manage.py createcachetable` | Solo si no se usa Redis y la caché es de base de datos |
| `python manage.py verificar_plantilla_legacy` | Antes de desplegar cambios de carnetización (revisa `LEGACY`) |
| `python manage.py migrar_claves_soportes` | Migración de soportes a claves opacas (probar en seco y luego `--aplicar`) |
| `python manage.py sembrar_plantillas_documentos ...` | Sembrar plantillas documentales de ingreso (requiere PDFs oficiales) |
| `python manage.py reducir_fotos_perfil` | Reducir/reprocesar fotos de perfil si se requiere |
| `python manage.py listar_correos_duplicados` | Diagnóstico de correos duplicados |
| `python manage.py sincronizar_cuentas_trabajadores` | Sincronizar cuentas `AUTOGESTION` con trabajadores |
| `python manage.py constancias_faltantes` / `regenerar_constancias` | Diagnóstico/regeneración de constancias de fe de vida |
| `BACKEND/scripts/verificar_migraciones.sh` | Verificar migraciones desde cero y reversa en PostgreSQL desechable (requiere Docker) |

---

## 9. API REST

### 9.1 Convenciones generales

- Prefijo: `/api/v1/`.
- Autenticación: cookie de sesión/JWT (`dj_access`) o `Authorization: Bearer <token>`.
- Formato de éxito:

```json
{ "status": "success", "message": "Mensaje legible", "data": {} }
```

- Formato de error:

```json
{ "status": "error", "message": "Descripción en español", "data": null }
```

- Códigos: `200/201` éxito, `202` tarea asíncrona encolada, `400` validación, `401` sin sesión, `403` sin permiso/condición, `404` inexistente, `409` conflicto de estado, `429` throttle, `500/503` error o servicio no disponible.
- Paginación de listados: parámetros `limit`/`offset` o `page`/`page_size` según el módulo; la respuesta incluye `count`/`total` y `results`.
- Fechas en ISO 8601; zona horaria `America/Caracas` (`USE_TZ=True`).
- Documentación interactiva: `/api/schema/` (OpenAPI), `/api/docs/` (Swagger UI), `/api/redoc/` (ReDoc). Requieren sesión autenticada.

### 9.2 Grupos de endpoints principales

| Prefijo | Módulo | Ejemplos |
|---|---|---|
| `/api/v1/identidad/` | Autenticación, usuarios, roles, permisos | `auth/login/`, `usuarios/`, `roles/`, `roles/matriz/`, `permisos/` |
| `/api/v1/organizacion/` | Estructura organizativa | dependencias, direcciones, coordinaciones |
| `/api/v1/catalogos/` | Catálogos maestros | sexo, estatus, nómina, grados, ubicaciones |
| `/api/v1/personal/` | Personal activo y procesos | listado, registro, expediente, jubilaciones, censo, carga masiva |
| `/api/v1/familiares/` | Familiares y documentos | consulta, alta, adjuntos |
| `/api/v1/cargos/` | Cargos y asignaciones | denominaciones, `AsigTrabajo`, préstamos |
| `/api/v1/movimientos/` | Historial de movimientos | consulta, exportación |
| `/api/v1/pasivos/` | Personal pasivo | registro, consulta, egresos |
| `/api/v1/carnetizacion/` | Carnets, plantillas, eventos, QR | `generar/`, `plantillas-motor/`, `eventos/`, `control-eventos/check-in/` |
| `/api/v1/autogestion/` | Mi expediente, solicitudes, censo, mi carnet | `mi-expediente/`, `solicitudes/`, `bienestar/...`, `censo/...` |
| `/api/v1/fe-de-vida/` | Fe de vida | `procesos/vigente/`, `mis-solicitudes/`, `solicitudes/` |
| `/api/v1/postulacion/` | Ingreso de personal y portal | `acceso/`, `mi-expediente/`, `expedientes/`, `periodos/`, `solicitudes/`, `ingresos/` |
| `/api/v1/documentos/` | Plantillas documentales y firma | plantillas, generación, firma |
| `/api/v1/notificaciones/` | Notificaciones y outbox | listado, estado, marcar leída |
| `/api/v1/reportes/` | Reportes PDF/Excel y datos | `personal-activo/pdf/`, `pasivos/excel/`, `codigos/pdf/` |
| `/api/v1/configuracion/` | Configuración, identidad visual, parámetros | `visual/`, `identidad-publica/`, `parametros/`, `reglas-catalogos/` |
| `/api/v1/auditoria/` | Bitácora | consulta y exportación |
| `/api/v1/exportaciones/` | Exportaciones asíncronas | estado/descarga de trabajos |
| `/api/v1/puntocuenta/` | Puntos de Cuenta | configuración, PDF |
| `/api/v1/documentos/` | Plantillas y documentos | catálogo, versiones, PDF |
| `/api/v1/health/` | Salud del proceso | público, sin BD ni autenticación |

### 9.3 Documentación específica

- Fe de vida: [API_FE_DE_VIDA.md](anexos/API_FE_DE_VIDA.md).
- Censo de vivienda: [API_ENCUESTAS_AUTOGESTION.md](anexos/API_ENCUESTAS_AUTOGESTION.md).
- Códigos postales: [API_CODIGOS_POSTALES.md](anexos/API_CODIGOS_POSTALES.md).
- Permisos: [MATRIZ_PERMISOS.md](anexos/MATRIZ_PERMISOS.md).

---

## 10. Seguridad

### 10.1 Controles implementados

| Área | Control |
|---|---|
| Autenticación | JWT firmado en cookies httpOnly, expiración de access/refresh, sesión NextAuth de 8 h, sesión de postulante ≤ 2 h, logout con blacklist |
| Contraseñas | Argon2id (OWASP), hash PBKDF2 de respaldo, cambio obligatorio de clave inicial, vencimiento de claves antiguas, recuperación con token de un solo uso y throttle |
| Autorización | Permisos granulares `modulo.accion` en backend con `HasPermission`; condición de trabajador (ACTIVO/PASIVO) calculada en servidor; sin rol hardcodeado en lógica nueva; fail-closed (denegar por defecto) |
| Zero-IDOR | La cédula del pasivo/trabajador propia sale de la sesión, no del body/URL; documentos y evidencias se autorizan por dueño o permiso |
| Auditoría | Registro de actor, cédula, rol, trace_id, IP/origen, estado previo/nuevo en operaciones sensibles y descargas de archivos |
| Archivos | Validación de extensión/MIME, tamaño máximo, píxeles máximos (anti-bomba), claves opacas, almacenamiento no público, streaming autenticado, `nosniff`, CSP para SVG |
| Cabeceras | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, CSP base y HSTS en producción |
| Throttling | Límites por login, recuperación, subida, exportación, refresh y verificación pública por IP |
| Secretos | `.env` fuera de git, fallo cerrado si faltan claves S3/secret key, Generación aleatoria de credenciales S3 en arranque |
| Datos | Contraseñas hasheadas, tokens no expuestos a la sesión pública, endpoints públicos limitados (identidad pública, verificación QR/carnet/constancia) con datos mínimos |
| Calidad de código | `import-linter` para evitar que dominio/aplicación importen frameworks u otras apps; pruebas de permisos y Zero-IDOR |

### 10.2 Checklist antes de producción

- [ ] `DJANGO_DEBUG=False`, `DJANGO_SECRET_KEY` larga y única, `DJANGO_JWT_SIGNING_KEY` propia.
- [ ] `FRONTEND_URL`, `NEXTAUTH_URL`/`AUTH_URL`, `CARNET_VALIDATOR_URL`, `FE_DE_VIDA_URL_VERIFICACION` con el dominio HTTPS real.
- [ ] Cookies Secure, `SECURE_SSL_REDIRECT=True`, HSTS activo, TLS terminado en proxy; `AUTH_COOKIE_SECURE=true`.
- [ ] `DJANGO_ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS` restringidos al dominio real; nunca `*`.
- [ ] Credenciales S3, RabbitMQ, Redis y BD robustas y rotadas; `.env` con permisos `600`.
- [ ] Redes `storage`, `broker`, `cache` internas; solo nginx/Next/Django expuestos según diseño; SeaweedFS/RabbitMQ/Redis sin puertos públicos.
- [ ] Respaldos programados y **restauración de prueba verificada** de PostgreSQL, volumen SeaweedFS (datos + metadatos) y `.env`.
- [ ] `DJANGO_EMAIL_BACKEND` SMTP real y correo institucional probado; `DEFAULT_FROM_EMAIL` válido.
- [ ] Workers y beat activos; `CELERY_HEARTBEAT_FILE` monitoreado; colas con healthcheck.
- [ ] Ejecutar `verificar_plantilla_legacy`, `migrar_claves_soportes` y `seed_permisos` según corresponda; revisar migraciones pendientes.
- [ ] Definir `SUPERADMIN_CEDULA` y asignar roles operativos (`CAPTACION`, `PRESUPUESTO`, `DIRECCION_GENERAL`, Bienestar, etc.).
- [ ] Revisar parámetros del sistema (plazos, retención, correo, autogestión, proceso de ingreso) con el área usuaria.
- [ ] Probar login, recuperación de contraseña, carga de archivos, generación de PDF, envío de correo, fe de vida y carnet en el ambiente productivo.

---

## 11. Pruebas y calidad

### 11.1 Comandos

```bash
# Backend (desde BACKEND/, con el entorno virtual y .env de pruebas)
python -m pytest -q
python -m pytest tests/unit -q
python -m pytest tests/integration -q
python manage.py makemigrations --check --dry-run
lint-imports

# Frontend (desde NextJS/)
pnpm test:unit --run
pnpm exec tsc --noEmit
pnpm lint
pnpm build

# E2E (requiere frontend/backend levantados y NextJS/.env.test.local)
set -a; . ./.env.test.local; set +a
pnpm exec playwright test
```

### 11.2 Cobertura funcional de pruebas

- **Backend (4050 pruebas aprobadas, 1 omitida en la entrega):** dominio puro por módulo, casos de uso, integración con Django/DRF, permisos, Zero-IDOR, migraciones, tareas Celery, PDFs, carnetización, fe de vida, postulación, autogestión, configuración visual, import-linter (115 contratos).
- **Frontend (1966 pruebas):** componentes y páginas con Testing Library, schemas Zod, mappers, permisos de menú/ruta, proxies, manejo de sesión, identidad visual, reportes, carnetización, autogestión y postulación.
- **E2E (Playwright):** flujos de login/sesión, dashboard por permisos, personal, carga masiva, autogestión (escritorio y móvil 390×844), fe de vida, carnetización/diseñador, captación, presupuesto/dirección, postulación, reportes, accesibilidad.

### 11.3 Estado de calidad verificado

| Verificación | Resultado en la entrega |
|---|---|
| `pytest` backend | ✅ 4050 passed, 1 skipped |
| `lint-imports` | ✅ 115 contratos KEPT |
| `makemigrations --check --dry-run` | ✅ No changes detected |
| `pnpm test:unit --run` | ✅ 356 archivos / 1966 pruebas |
| `pnpm exec tsc --noEmit` | ✅ sin errores |
| `pnpm lint` | ✅ 0 errores (101 advertencias no bloqueantes) |
| `pnpm build` | ✅ compilación y generación de rutas correctas |
| `ruff` | ⚠️ sin configuración de proyecto; existe deuda de estilo heredada (no es puerta de calidad actual) |

> Para E2E y pruebas en vivo: los correos del outbox pueden salir reales desde la base de desarrollo. Use direcciones `@ejemplo.invalid` y limpie los datos de prueba. No ejecute E2E contra producción.

---

## 12. Despliegue y operación

### 12.1 Flujo de despliegue recomendado

1. Integrar cambios en la rama de trabajo y ejecutar todas las verificaciones (`pytest`, `import-linter`, `vitest`, `tsc`, `lint`, `build`).
2. Construir imágenes: `docker compose build`.
3. Respaldar PostgreSQL y SeaweedFS antes de migrar.
4. Aplicar: `docker compose up -d` (el `bootstrap`/`django` ejecutan migraciones y seed; los workers usan `SKIP_MIGRATE=1`).
5. Verificar healthchecks y logs: `docker compose ps`, `curl http://<host>:8001/api/v1/health/`, logs de Django/Next/Celery.
6. Ejecutar tareas de despliegue particulares (`verificar_plantilla_legacy`, `sembrar_plantillas_documentos`, migraciones de claves de soportes, etc.).
7. Validar funcionalmente con usuarios de prueba y revisar la bitácora.

### 12.2 Respaldos y restauración

Respaldar las **tres piezas** de forma coordinada:

1. **PostgreSQL:** `pg_dump`/`pg_dumpall` con verificación de integridad (o respaldo físico del volumen según política).
2. **SeaweedFS:** volumen de datos (`/opt/gath/seaweedfs/data` en compose de producción) **y** metadatos del filer (`/opt/gath/seaweedfs/metadata`). Un respaldo sin metadatos deja objetos sin nombre; sin base de datos las claves UUID no se pueden asociar.
3. **Configuración:** `.env` de raíz/backend/frontend y certificados/TLS del proxy, en un gestor de secretos.

Pruebe periódicamente una **restauración completa** en un entorno aislado y documente el procedimiento. En `compose.yml`, `sw_volume` y `sw_filer` usan rutas del host configurables; ajuste capacidad y retención.

### 12.3 Observabilidad y mantenimiento

- **Logs:** Django emite logs JSON con `trace_id`; Gunicorn registra accesos/errores; workers Celery registran tareas. `LOG_LEVEL` configurable.
- **Salud:** `GET /api/v1/health/` (proceso, sin BD), healthchecks de Compose para PostgreSQL, Redis, RabbitMQ, SeaweedFS, Django, Next, worker Celery y beat.
- **Colas:** tarea `core.metricas_cola` cada 60 s; monitorear profundidad, reintentos de outbox y exportaciones atascadas.
- **Tareas programadas:** revisar `CELERY_BEAT_SCHEDULE`; si habilita `CELERY_COLAS_SEPARADAS=1`, levante un worker por cola (`mail`, `docs`, `maint,gath`) según `compose.example.yml`.
- **Limpieza:** exportaciones vencidas (`EXPORTACIONES_TTL_HORAS`), retención configurable, borradores vencidos, logs de auditoría (`rotate_audit_logs.py`).
- **Actualizaciones de seguridad:** reconstruir imágenes base (Python/Node/PostgreSQL/Redis/RabbitMQ/SeaweedFS) con etiquetas fijas y revisar dependencias (`pip`, `pnpm`).

---

## 13. Mantenimiento y contribución

### 13.1 Flujo de trabajo con Git

- Ramas de trabajo: `feature/<nombre>`, `fix/<nombre>`, `refactor/<nombre>`. No hacer push directo a `main`, `dev` o `qa`.
- Antes de integrar: rebase/merge desde la rama base, ejecutar pruebas y resolver conflictos sin borrar cambios de otros.
- Commits claros en español/inglés consistente con el historial (prefijos `feat:`, `fix:`, `docs:`, `refactor:`, `test:`), con alcance cuando aplique.
- **Nunca** commitear `.env`, secretos, respaldos, `.xlsx`/`.csv` con datos personales, capturas temporales ni artefactos de compilación. Verificar `git status --short` y `git diff` antes de cada push.
- Remotos: `origin` (GitLab interno) y `github` (GitHub del proyecto). Verificar a qué remoto y rama se publica antes de `git push`.

### 13.2 Agregar una funcionalidad (checklist)

1. **Dominio:** entidad/value object/servicio puro y pruebas unitarias sin Django.
2. **Aplicación:** caso de uso con dependencias inyectadas por puertos; DTOs de entrada/salida; pruebas.
3. **Infraestructura:** modelo (si aplica) + migración, repositorio ORM/mapper, tarea Celery si es asíncrono, storage si hay archivos.
4. **Presentación:** serializer, vista delgada, URL con barra final, permiso `modulo.accion` en `seed_permisos.py` y en la vista; auditoría si es sensible.
5. **Frontend:** módulo con `domain/application/infrastructure/ui`, DTOs, Server Actions/HTTP, schema Zod, permisos en menú/ruta, estados de carga/vacío/error y responsive.
6. **Pruebas:** unitarias/integración backend, unitarias frontend, E2E si cambia un flujo crítico; actualizar `MATRIZ_PERMISOS.md` si agrega permisos.
7. **Verificación:** `pytest`, `lint-imports`, `vitest`, `tsc`, `lint`, `build`; revisar que no haya secretos ni archivos generados.
8. **Documentación:** actualizar README/manual correspondiente si cambia el uso o la arquitectura.

### 13.3 Reglas de UI y accesibilidad

- Un único `<h1>` por pantalla; jerarquía de encabezados correcta.
- Foco visible, etiquetas asociadas a campos, textos alternativos en imágenes, contraste AA, objetivos táctiles ≥ 44 px, sin scroll horizontal involuntario en 390×844.
- Toda acción destructiva pide confirmación con motivo cuando corresponde; los errores se muestran junto al campo o en un `role="alert"`.
- Respetar `prefers-reduced-motion`; usar componentes shadcn/Radix existentes antes de crear nuevos.
- Textos en español claro para el usuario final; no mostrar códigos de permiso ni jerga técnica en la interfaz.

### 13.4 Migraciones y datos heredados

- Las migraciones deben funcionar desde cero y revertirse en las apps de Fase 2 (`scripts/verificar_migraciones.sh`).
- Para tablas heredadas no gestionadas (`managed=False`), usar migraciones con SQL idempotente (`IF NOT EXISTS`) como en `identidad`/`personal`.
- Antes de modificar datos masivos, hacer respaldo y probar en seco; dejar comando de gestión o script reproducible.

---

## 14. Solución de problemas frecuentes

| Síntoma | Causa probable | Acción |
|---|---|---|
| `sw_s3` no arranca | Faltan `SEAWEEDFS_S3_ACCESS_KEY/SECRET` o tienen `__GENERAR__` | Completar `BACKEND/.env` con claves reales y `docker compose up -d` |
| Error de conexión a BD al arrancar | `DJANGO_DB_HOST`/credenciales incorrectas o Postgres no listo | Revisar logs de `postgres` y `django`; `wait-for-postgres.py` reintenta; validar variables |
| 401/403 en todas las peticiones | Sesión expirada, cookie Secure en HTTP, `AUTH_TRUST_HOST`/URL incorrecta | Revisar cookies del navegador, `AUTH_COOKIE_SECURE=false` solo en HTTP local, `AUTH_TRUST_HOST=true` |
| Imágenes/archivos no cargan | S3 mal configurado, clave opaca inexistente o ruta fuera de la lista blanca del proxy | Revisar logs de Django, endpoint `/api/v1/configuracion/identidad-publica/`, `RUTAS_PERMITIDAS`, Storage |
| El worker no procesa tareas | RabbitMQ/Redis caídos, worker sin arrancar o sin variables `CELERY_*` | `docker compose logs celery_worker`, verificar healthchecks y `CELERY_BROKER_URL` |
| `lint-imports` falla | Capa de dominio/aplicación importando Django/ORM u otra app | Mover dependencia a infrastructure o crear puerto; no silenciar el contrato |
| `pytest` falla por BD | PostgreSQL de pruebas no disponible o migraciones pendientes | Revisar `BACKEND/.env`, usar `--create-db` si se cambió el esquema |
| Migración no detectada | Modelo cambió sin migración o migración en app no instalada | `makemigrations --check --dry-run`, revisar `INSTALLED_APPS` y dependencias |
| Next.js no compila | Dependencias desactualizadas o error de tipos | `pnpm install --frozen-lockfile`, `pnpm exec tsc --noEmit`, revisar versión Node/pnpm |
| PDF sale en Helvetica | Falta fuente Arial en el sistema | Instalar `ttf-mscorefonts-installer` o configurar `PDF_FUENTES_DIR`; Helvetica tiene métricas equivalentes |
| Correos no salen | SMTP incorrecto, outbox en fallo o worker caído | Revisar logs del worker, estado del outbox en administración, credenciales de correo |
| Tareas E2E dejan datos | Las pruebas crean empleados/expedientes reales en BD de desarrollo | Usar base de pruebas/limpiar con scripts; nunca ejecutar E2E en producción |

---

## 15. Deuda técnica y pendientes conocidos

- **Plantillas documentales del ingreso:** mecanismo completo (campos propios, prellenado, vista previa, firma, vínculo al contratar), pero las plantillas oficiales (HCM, Caja de Ahorro, Oferta de Servicios, contrato, declaraciones) requieren revisión jurídica/publicación por el área usuaria.
- **Sincronización con nómina:** outbox/mapeo/conciliación diseñados pero no implementados; el sistema destino no está definido.
- **Multi-organización:** el proceso de ingreso configurable está enfocado en CONATEL; falta el modelo `Organizacion` y alcance multiempresa.
- **Purga de expedientes rechazados:** existe parámetro de retención; falta tarea programada que purgue.
- **Verificación en producción:** confirmar S3 autenticado en servidor real y ejecutar `verificar_plantilla_legacy` antes de desplegar.
- **Datos de negocio:** asignar roles operativos y validar parámetros (retención, plazos, correo) con las áreas.
- **Años de servicio APN:** posible doble fuente de cálculo (Python vs. trigger PL/pgSQL heredado); auditar y unificar según nota en `tiempo_servicio.py`.
- **Calidad de estilo backend:** no hay configuración de `ruff` como gate; existe deuda de formato/estilo heredada. Mantener las reglas de `import-linter` y pruebas como controles principales.
- **Advertencias frontend:** ESLint reporta advertencias no bloqueantes (hooks, imports legacy); se recomienda reducirlas al tocar cada módulo.

---

## 16. Anexos

- [Manual de Usuario](MANUAL_USUARIO.md)
- [Matriz de permisos](anexos/MATRIZ_PERMISOS.md)
- [API de fe de vida](anexos/API_FE_DE_VIDA.md)
- [API de censo de vivienda](anexos/API_ENCUESTAS_AUTOGESTION.md)
- [API de códigos postales](anexos/API_CODIGOS_POSTALES.md)
- [README del repositorio](../README.md)
- Configuración de infraestructura SeaweedFS: [`infra-fase2/README.md`](../infra-fase2/README.md)

---

<p align="center">
  <img src="assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center"><sub>GATH — Manual de Desarrollo · CONATEL · Diciembre de 2026</sub></p>

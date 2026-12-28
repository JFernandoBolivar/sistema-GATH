<p align="center">
  <img src="assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center">
  <img src="assets/logo-conatel.png" alt="Ministerio del Poder Popular para la Comunicación e Información — CONATEL" width="560">
</p>

# Manual de Desarrollo y Documentación del Código — GATH

**Sistema de Gestión Administrativa de Talento Humano**  
Comisión Nacional de Telecomunicaciones (CONATEL)

| Campo | Detalle |
|---|---|
| Versión del documento | 1.1 |
| Fecha de actualización | Diciembre de 2026 |
| Rama de referencia | `feature/fase2-captacion-procesos` |
| Público objetivo | Desarrolladores, ingenieros, soporte técnico y operaciones |
| Alcance | Documentación del sistema, de la arquitectura y del código fuente |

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
16. [Documentación del código y referencia de implementación](#16-documentación-del-código-y-referencia-de-implementación)
17. [Anexos](#17-anexos)

---

## 1. Presentación y autoría

Este manual describe cómo está construido, configurado, probado y desplegado **GATH**, e incluye la documentación del código fuente a nivel de archivos, capas, símbolos, recorridos de implementación y plantillas de desarrollo. Está pensado para que un desarrollador nuevo pueda incorporarse, leer el código, modificarlo y desplegarlo sin depender de conocimiento oral.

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
flowchart TB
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

> La referencia detallada de archivos, símbolos y plantillas de código backend está en la sección [16. Documentación del código](#16-documentación-del-código-y-referencia-de-implementación).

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

> La referencia detallada de archivos, módulos, rutas y patrones de código frontend está en la sección [16. Documentación del código](#16-documentación-del-código-y-referencia-de-implementación).

---

## 6. Modelo de datos y diagrama entidad-relación

> Los nombres de entidades corresponden a los modelos Django; las tablas reales pueden conservar nombres legados (`db_table`) como `USER_cuenta`, `USER_rol`, `RAC_employeefamily`, etc. El diagrama es de alto nivel: los detalles de columnas están en los `models.py` de cada app.

### 6.1 ER — Núcleo institucional, acceso y carnetización

#### 6.1.1 Estructura organizativa y asignación del puesto

```mermaid
erDiagram
    Dependencia ||--o{ DireccionGeneral : contiene
    DireccionGeneral ||--o{ DireccionLinea : contiene
    DireccionLinea ||--o{ Coordinacion : contiene
    Dependencia ||--o{ AsigTrabajo : ubica
    DireccionGeneral ||--o{ AsigTrabajo : ubica
    DireccionLinea ||--o{ AsigTrabajo : ubica
    Coordinacion ||--o{ AsigTrabajo : ubica
    Employee ||--o{ AsigTrabajo : ocupa
```

#### 6.1.2 Catálogos del puesto

```mermaid
erDiagram
    AsigTrabajo }o--|| DenominacionCargo : denomina
    AsigTrabajo }o--|| DenominacionCargoEspecifico : especializa
    AsigTrabajo }o--|| TipoNomina : clasifica
    AsigTrabajo }o--|| Estatus : estado
```

```mermaid
erDiagram
    AsigTrabajo }o--|| Grado : grado
    AsigTrabajo }o--|| TipoPersonal : tipo
    AsigTrabajo }o--|| OrganismoAdscrito : adscribe
```

#### 6.1.3 Familiares y documentos

```mermaid
erDiagram
    Employee ||--o{ Employeefamily : tiene
    Parentesco ||--o{ Employeefamily : parentesco
    Employeefamily ||--o{ FamilyDocument : documentos
```

#### 6.1.4 Datos personales, vivienda, salud y contacto

```mermaid
erDiagram
    Employee ||--o{ DatosVivienda : habita
    Employee ||--o{ PerfilSalud : salud
    Employee ||--o{ PerfilFisico : tallas
    Employee ||--o{ ContactoEmergencia : contactos
```

#### 6.1.5 Formación, servicio y alertas de jubilación

```mermaid
erDiagram
    Employee ||--o{ FormacionAcademica : estudios
    Employee ||--o{ FormacionComplementaria : cursos
    Employee ||--o{ AntecedenteServicio : servicios
    Employee ||--o{ AlertaJubilacion : alertas
```

#### 6.1.6 Movimientos, egreso y último cargo

```mermaid
erDiagram
    Employee ||--o{ EmployeeMovementHistory : movimientos
    TipoMovimiento ||--o{ EmployeeMovementHistory : motivo
    Cuenta ||--o{ EmployeeMovementHistory : ejecuta
    Employee ||--o| EmployeeEgresado : egreso
    TipoMovimiento ||--o{ EmployeeEgresado : motivo
    EmployeeEgresado ||--o{ CargoEgresado : ultimo_cargo
```

#### 6.1.7 Acceso, roles y permisos

```mermaid
erDiagram
    Employee ||--o| Cuenta : acceso
    Rol ||--o{ Cuenta : asigna
    Departamento ||--o{ Cuenta : agrupa
```

```mermaid
erDiagram
    Rol ||--o{ RolPermiso : tiene
    Permiso ||--o{ RolPermiso : incluido
    Cuenta ||--o{ UsuarioPermiso : excepcion
    Permiso ||--o{ UsuarioPermiso : permiso
```

#### 6.1.8 Carnetización

```mermaid
erDiagram
    Employee ||--o{ CarnetEmitido : recibe
    PlantillaCarnet ||--o{ CarnetEmitido : genera
    PlantillaCarnet ||--o{ PlantillaCarnet : versiona
    CarnetEmitido ||--o{ CarnetCiclo : ciclo_fisico
```

#### 6.1.9 Eventos y control de acceso

```mermaid
erDiagram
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

#### 6.2.1 Período, puestos, requisitos y documentos

```mermaid
erDiagram
    PeriodoCaptacion ||--o{ PuestoConvocado : oferta
    PeriodoCaptacion ||--o{ DocumentoRequerido : exige
    PuestoConvocado ||--o{ RequisitoCargo : requisitos
    PuestoConvocado ||--o{ DocumentoRequerido : exige
```

#### 6.2.2 Postulante y expediente

```mermaid
erDiagram
    Postulante ||--o{ ExpedientePostulacion : presenta
    PeriodoCaptacion ||--o{ ExpedientePostulacion : convoca
    PuestoConvocado ||--o{ PostulacionCargo : recibe
    ExpedientePostulacion ||--o{ PostulacionCargo : selecciona
```

#### 6.2.3 Ciclo del expediente, credencial y reserva

```mermaid
erDiagram
    ExpedientePostulacion ||--o{ TransicionExpediente : historial
    ExpedientePostulacion ||--o{ CredencialPostulante : credencial
    ExpedientePostulacion ||--o{ ReservaPuesto : reserva
    ExpedientePostulacion ||--o{ ConstanciaPresupuestaria : constancia
    ExpedientePostulacion ||--o{ PuntoCuentaIngreso : punto_cuenta
```

#### 6.2.4 Verificación documental y excepciones

```mermaid
erDiagram
    ExpedientePostulacion ||--o{ VerificacionDocumento : verifica
    DocumentoRequerido ||--o{ VerificacionDocumento : evaluado
    ExpedientePostulacion ||--o{ ExcepcionDocumental : excepcion
```

#### 6.2.5 Psicofísico, incorporación y contratación

```mermaid
erDiagram
    ExpedientePostulacion ||--o{ ResultadoPsicofisico : psicofisico
    ExpedientePostulacion ||--o{ TareaIncorporacion : incorporacion
    ExpedientePostulacion ||--o| Employee : promueve
```

#### 6.2.6 Autogestión y solicitudes de actualización

```mermaid
erDiagram
    ProcesoActualizacion ||--o{ SolicitudActualizacion : convoca
    SolicitudActualizacion ||--o{ SeccionAbierta : secciones
    SolicitudActualizacion ||--o{ ProrrogaVentana : prorrogas
    SolicitudActualizacion ||--o{ CambioPropuesto : cambios
    SolicitudActualizacion ||--o{ SoporteDocumental : soportes
```

#### 6.2.7 Censo de vivienda

```mermaid
erDiagram
    Employee ||--o{ RespuestasEncuesta : responde
    PreguntasEncuestas ||--o{ OpcionesPregunta : opciones
    PreguntasEncuestas ||--o{ RespuestasEncuesta : pregunta
    OpcionesPregunta ||--o{ RespuestasEncuesta : opcion
```

#### 6.2.8 Fe de vida

```mermaid
erDiagram
    ProcesoFeDeVida ||--o{ SolicitudFeDeVida : convoca
    SolicitudFeDeVida ||--o{ DecisionFeDeVida : decisiones
    SolicitudFeDeVida ||--o{ ConstanciaFeDeVida : constancia
    ConstanciaFeDeVida ||--o{ ReenvioConstancia : reenvios
    ProcesoFeDeVida ||--o{ ProrrogaProceso : prorrogas
```

#### 6.2.9 Documentos digitales y configuración visual

```mermaid
erDiagram
    PlantillaDocumento ||--o{ VersionPlantillaDocumento : versiones
    PlantillaDocumento ||--o{ DocumentoGenerado : genera
    VersionPlantillaDocumento ||--o{ DocumentoGenerado : version
    DocumentoGenerado ||--o{ FirmaDocumento : firma
    PlantillaDocumento ||--o{ ValoresDocumento : campos
```

```mermaid
erDiagram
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
flowchart TB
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

## 16. Documentación del código y referencia de implementación

Esta sección es la guía **de código** propiamente dicha: cómo está organizado el código fuente, qué archivo hace qué, cómo se recorre una petición de principio a fin y cómo implementar cambios siguiendo las convenciones del proyecto. Está pensada para que un desarrollador pueda leer, depurar, extender y revisar el código sin depender de explicaciones externas.

### 16.1 Cómo leer y navegar el código

- **Fuente de verdad:** el código de `BACKEND/apps/`, `BACKEND/core/`, `NextJS/src/modules/` y `NextJS/src/shared/`. La documentación explica el diseño, pero ante una duda de comportamiento manda el código y sus pruebas.
- **Lenguaje del código:** identificadores y nombres de archivos siguen las convenciones del framework (inglés para infraestructura/API y términos estándar; español para dominio, mensajes, comentarios y documentación). Mantener el idioma usado por el módulo que se está tocando.
- **Backend:** cada módulo en `BACKEND/apps/<modulo>/` tiene cuatro capas: `domain/`, `application/`, `infrastructure/`, `presentation/`. El kernel compartido está en `BACKEND/core/` (no importa apps; las apps sí pueden importar `core`).
- **Frontend:** cada dominio en `NextJS/src/modules/<modulo>/` replica las cuatro capas con TypeScript: `domain/`, `application/`, `infrastructure/`, `ui/`. Lo transversal está en `NextJS/src/shared/`; los componentes visuales de layout/legado están en `NextJS/src/components/`.
- **Alias de importación:** en frontend usar siempre `@/...` (nunca rutas relativas de más de dos niveles). En backend usar `apps.<modulo>...`, `core...` o relativas dentro de la misma capa/módulo.
- **Trazabilidad:** el `X-Trace-Id` viaja del navegador a Next.js y de Next.js a Django; se usa en `auditoria_log`, `logs/backend/audit_backend.txt`, `logs/frontend/audit_frontend.txt` y en errores. Al depurar, buscar primero el `trace_id`.
- **Herramientas útiles:** `rg "símbolo" BACKEND NextJS`, `python manage.py shell`, `/api/docs/` (OpenAPI), pruebas del módulo con `pytest -k` / `pnpm test:unit -t`, y `git log -p` del archivo.

### 16.2 Backend: mapa de archivos y responsabilidades

#### 16.2.1 Configuración y puntos de entrada

| Archivo | Responsabilidad |
|---|---|
| `BACKEND/GATH/settings.py` | Variables de entorno, `INSTALLED_APPS`, middlewares, `AUTH_USER_MODEL`, base de datos, JWT/cookies, `REST_FRAMEWORK` (autenticación, permisos, throttles, exception handler), `SPECTACULAR_SETTINGS`, correo, Celery/beat, caché, logging |
| `BACKEND/GATH/urls.py` | Monta `/api/v1/<modulo>/`, `/api/schema/`, `/api/docs/`, `/api/redoc/`, health y media |
| `BACKEND/GATH/celery.py` | App `Celery('gath')`, autodiscover de `apps.*.infrastructure.tasks`, sonda de latido del worker (`CELERY_HEARTBEAT_FILE`) |
| `BACKEND/GATH/wsgi.py` / `asgi.py` | Puntos de entrada WSGI/ASGI (despliegue con Gunicorn en WSGI) |
| `BACKEND/manage.py` | CLI de Django; comandos de gestión y pruebas |

#### 16.2.2 Kernel compartido (`BACKEND/core/`)

| Ruta | Qué contiene | Uso desde el código |
|---|---|---|
| `core/domain/exceptions.py` | `DomainError`, `NotFoundError`, `ValidationError`, `PermissionDeniedError`, `ConflictError`, `AlmacenamientoNoDisponible`, `ColaTareasNoDisponible` | Lanzar desde dominio/aplicación; el exception handler los traduce a HTTP |
| `core/domain/ports.py` | Protocolos `Repository`, `UnitOfWork`, `FileStorage`, `Notificador`, `TaskQueue`, `AuditLogger`, `ReportGenerator`, `ResolutorPermisos`, `ResolutorCondicionTrabajador`, `ResolutorRolActor`, `LectorConfiguracion`, `ReportFieldRegistry` | Define contratos que `infrastructure` implementa y `application` recibe por parámetro |
| `core/domain/configuracion.py` | Claves y helpers de parámetros del sistema | Leer configuración tipada desde casos de uso |
| `core/domain/formato_tiempo_servicio.py` | `formatear_tiempo_servicio` puro | Compartido por personal y reportes (evita acoplamiento entre apps) |
| `core/domain/auditoria.py`, `notificaciones.py`, `paginacion.py`, `secciones.py`, `tipos_soporte.py`, `validacion_texto.py`, `validacion_personas.py`, `limites_texto.py`, `catalogos.py`, `categorias_motivo.py`, `value_objects.py` | Value objects, validadores y catálogos puros | Reglas comunes sin Django |
| `core/infrastructure/providers.py` | Registro de implementaciones de puertos transversales (`registrar_resolutor_permisos`, `obtener_notificador`, etc.) | Cada `AppConfig.ready()` registra la implementación de su app; sin registro se falla cerrado |
| `core/infrastructure/storage/seaweedfs_storage.py` | `SeaweedFSStorage` (`subir`, `descargar`, `existe`, `eliminar`, `descargar_flujo`, `con_tiempos`) | Único adaptador de archivos; usa boto3 contra gateway S3 |
| `core/infrastructure/storage/validacion_archivo.py` | `TipoArchivo`, `validar_archivo`, `clave_segura`, `extension_de` | Valida MIME/extensión/tamaño y genera claves opacas |
| `core/infrastructure/storage/imagenes.py`, `antivirus.py` | Procesamiento/validación de imágenes y hook ClamAV | Apoyo a subidas |
| `core/infrastructure/pdf/` | `pdf_styles.py`, `pdf_components.py`, `report_pdf.py`, `report_excel.py`, `tabla_columnas.py`, `fuentes.py`, `rasterizar_pdf.py`, `expediente_estilos.py`, `paleta.py` | Generación de PDF/Excel institucional; `generar_reporte_pdf`, `generar_reporte_excel`, `create_header`, `draw_footer`, `create_data_table` |
| `core/infrastructure/tasks/celery_queue.py` | `CeleryTaskQueue.encolar(nombre_tarea, **kwargs)` | Publica tareas por nombre con `trace_id`; falla con `ColaTareasNoDisponible` si no hay broker |
| `core/infrastructure/tasks/metricas_tasks.py`, `ping_tasks.py` | Tareas del kernel | Métricas de cola y ping |
| `core/infrastructure/logging/` | `json_formatter.py`, `trace_context.py`, `handlers.py`, `rotator.py` | Logs JSON, `trace_id` por contexto y rotación |
| `core/infrastructure/cache/redis_reutilizable.py` | Cliente Redis reutilizable | Caché/throttling cuando `REDIS_URL` está definido |
| `core/infrastructure/reportes.py`, `report_field_registry.py` | Registro de campos para reportes | Metadatos de columnas/formatos |
| `core/presentation/permissions.py` | `HasPermission`, `HasAnyPermission`, `RequiereCondicion`, `IsOwnerOrHasPermission`, `EsPropiaCedulaOTienePermiso` | Fábricas de permisos DRF; consultan `ResolutorPermisos`/`ResolutorCondicionTrabajador` |
| `core/presentation/envelope.py` | `ok(data, message, status)`, `fail(message, status, data)` | Sobre único de respuesta `{status, message, data}` |
| `core/presentation/exception_handler.py` | `custom_exception_handler`, `aplanar_errores` | Traduce excepciones de dominio/DRF a HTTP y al sobre C-1 |
| `core/presentation/audit.py` | `registrar_auditoria(...)`, `origen_de_peticion(request)` | Inserta en `auditoria_log` y escribe `audit_backend.txt` |
| `core/presentation/trace_middleware.py`, `auditoria_middleware.py`, `security_headers.py` | Middlewares de `trace_id`, contexto de origen y cabeceras | Se ejecutan en todo request |
| `core/presentation/throttles.py`, `ip_cliente.py`, `cookies.py` | Throttling, IP tras proxies (`DJANGO_NUM_PROXIES`), cookies | Seguridad y límites |
| `core/presentation/archivos.py`, `descargas.py`, `views/media_views.py` | Streaming de archivos y respuestas de descarga | Sirve binarios por streaming autenticado; `Cache-Control`, `nosniff` |
| `core/presentation/health.py` | `health` | `GET /api/v1/health/` sin autenticación ni BD |

#### 16.2.3 Plantilla de capas de una app backend

Tomando `apps.configuracion` como ejemplo real:

```
apps/configuracion/
├── domain/
│   ├── entities/configuracion_visual.py      # dataclass frozen + invariantes
│   ├── ports/repo_configuracion_visual.py    # Protocol / contrato
│   ├── parametros.py, reglas_catalogos.py    # claves/reglas puras
│   └── value_objects/paginacion.py
├── application/
│   ├── dtos/configuracion_visual_dto.py      # DTO de salida sin Django
│   └── use_cases/obtener_configuracion_visual.py, actualizar_configuracion_visual.py, ...
├── infrastructure/
│   ├── models/configuracion_visual_model.py  # modelo ORM y constantes
│   ├── mappers/mapper_configuracion_visual.py
│   ├── repositories/repo_configuracion_visual_orm.py
│   ├── serializers/...                       # validación de entrada/salida HTTP
│   ├── tasks/...                             # tareas Celery
│   └── pdf_config.py                         # lectura de config para PDFs
└── presentation/
    ├── urls.py                               # rutas /api/v1/configuracion/...
    └── views/configuracion_visual_views.py   # vistas delgadas DRF
```

Reglas prácticas:

- **`domain/`:** `@dataclass(frozen=True)` para entidades/value objects; validar invariantes en `__post_init__` o métodos; lanzar errores de `core.domain.exceptions`; no importar Django/DRF/ORM.
- **`application/`:** funciones o clases de caso de uso que reciben repositorios/puertos por parámetro; devuelven DTOs; no conocen `request`, serializers ni modelos; los errores de negocio se lanzan como excepciones de dominio.
- **`infrastructure/`:** modelos Django (`BaseModel` de `core.infrastructure.models.base`), repositorios ORM que implementan el `Protocol`, mappers modelo↔entidad, serializers DRF, tareas Celery y adaptadores externos. Aquí sí se permite importar otras apps si es necesario (contrato B16).
- **`presentation/`:** vistas `APIView`/genéricas delgadas: validan con serializer, llaman al caso de uso, registran auditoría y responden con `ok()`/`fail()`. La URL siempre termina en `/` y usa minúsculas (`/api/v1/configuracion/visual/`).

#### 16.2.4 Ciclo de una petición en backend

1. **Middlewares** (`settings.MIDDLEWARE`): CORS, seguridad, `TraceIDMiddleware` (genera/lee `X-Trace-Id` y lo deja en `request.trace_id`), `OrigenAuditoriaMiddleware` (ContextVar con IP/UA/dispositivo), cabeceras de seguridad, sesión/CSRF/autenticación Django.
2. **URLs:** `GATH/urls.py` incluye `apps.<modulo>.presentation.urls` bajo `/api/v1/<modulo>/`.
3. **Autenticación DRF:** `CookieJWTAuthentication` lee `Authorization: Bearer` o cookie `dj_access`, valida firma/expiración y carga la cuenta con `permisos_version`. Una versión de permisos atrasada invalida el token.
4. **Permisos:** `permission_classes` combina `IsAuthenticated` con `HasPermission('modulo.accion')`, `HasAnyPermission(...)`, `RequiereCondicion('PASIVO'|'ACTIVO')` o permisos de propiedad (`EsPropiaCedulaOTienePermiso`). `HasPermission` resuelve el permiso mediante el `ResolutorPermisos` registrado por `apps.identidad`; si no existe resolutor, deniega.
5. **Serializers:** `serializer.is_valid(raise_exception=True)` valida forma/tipos; `custom_exception_handler` aplana errores por campo en `data.errores`.
6. **Vista:** invoca el caso de uso; si hay escritura sensible, registra auditoría con `registrar_auditoria(...)` (actor, acción, módulo, recurso, estado previo/nuevo, IP/UA/dispositivo).
7. **Caso de uso → dominio → puerto → repositorio ORM → PostgreSQL.** Las transacciones se delimitan con `transaction.atomic` en infraestructura o en el caso de uso cuando cruza varios repositorios.
8. **Respuesta:** `ok(data, message)` o `fail(message, status, data)`; el cliente siempre recibe `{status, message, data}`. Los errores 500 no exponen trazas; se correlacionan por `trace_id` en logs.

#### 16.2.5 Autenticación y sesión en código

| Pieza | Archivo | Detalle |
|---|---|---|
| Emisión de tokens | `apps/identidad/application/use_cases/emitir_tokens_sesion.py` | Genera access/refresh con claims de cuenta y `permisos_version` |
| Login/refresh/logout | `apps/identidad/presentation/views/auth_views.py` | Endpoints `/auth/login/`, `/refresh/`, `/logout/`, `/me/` |
| Validación de token | `apps/identidad/infrastructure/auth/jwt_authentication.py` | `CookieJWTAuthentication`: header o cookie `dj_access`; verifica `permisos_version` |
| Hash de contraseña | `apps/identidad/infrastructure/auth/hasher_argon2.py` | Argon2id con parámetros OWASP; fallback PBKDF2 configurado en `settings.PASSWORD_HASHERS` |
| Resolución de permisos | `apps/identidad/domain/services/evaluador_permisos.py`, `apps/identidad/infrastructure/providers/resolutor_core.py` | Algoritmo AWS IAM: deny explícito > allow explícito > denegación implícita |
| Condición del trabajador | `apps/identidad/infrastructure/providers/resolutor_core.py` (registro) | `ACTIVO`/`PASIVO` calculada en servidor desde la asignación laboral |
| Sesión de postulante | `apps/postulacion/presentation/authentication.py` | `PostulanteJWTAuthentication` + `SesionPostulante` (sin permisos de empleado); `EsPostulante`, `ClaveAlDia` en `postulacion/presentation/permissions/` |
| Recuperación/cambio de clave | `apps/identidad/application/use_cases/` (`solicitar_recuperacion_password.py`, `restablecer_password.py`, `cambiar_password.py`) y `presentation/views/auth_views.py` | Tokens de un solo uso, throttle y vencimiento de clave inicial |

`apps/identidad/infrastructure/receivers.py` y `infrastructure/repositories/repo_cuentas_orm.py` sincronizan cuentas/roles con eventos de egreso/reingreso y gestionan bloqueos/intentos fallidos. Los proveedores transversales se registran en `AppConfig.ready()` y se consultan desde `core.infrastructure.providers`.

#### 16.2.6 Datos, migraciones y rendimiento

- **Modelos:** heredan de `core.infrastructure.models.base.BaseModel` (campos `created_at`/`updated_at` y convenciones comunes) cuando son tablas nuevas; las tablas legadas usan `managed = False` y `db_table`/`db_column` explícitos.
- **Repositorios ORM:** en `infrastructure/repositories/repo_*_orm.py`. Reciben/retornan entidades de dominio mediante mappers (`infrastructure/mappers/`). Evitar consultas N+1 con `select_related`/`prefetch_related` y cargas por lote; hay pruebas de rendimiento/consultas en módulos como postulación y reportes.
- **Migraciones:** en `apps/<modulo>/migrations/`; los datos semilla idempotentes suelen ir en migraciones de datos (`RunPython`) o comandos de gestión (`seed_permisos`, `preparar_produccion`). Verificar con `makemigrations --check --dry-run` y `scripts/verificar_migraciones.sh`.
- **Tablas de solo lectura/legado:** si una tabla existente no debe alterarse, declarar el modelo con `managed=False` y no crear migraciones que la modifiquen; documentar el contrato en el código.

#### 16.2.7 Archivos, PDF y tareas

- **Subida:** la vista valida con `validar_archivo(archivo, TIPOS, MAX_BYTES)`, opcionalmente valida dimensiones con Pillow, genera clave con `clave_segura(prefijo, ext)` y llama `SeaweedFSStorage().subir(clave, contenido, mime)`. La clave se guarda en el modelo (no la URL pública).
- **Descarga:** la vista autoriza con permisos/condición/dueño y responde con `FileResponse`/streaming usando `descargar_flujo()`; se establecen `Content-Type`, `Content-Disposition`, `Cache-Control`, `X-Content-Type-Options: nosniff`. El navegador accede por el proxy de Next.js (`/api/v1/[...path]`), nunca directo a S3.
- **PDF/Excel:** `core/infrastructure/pdf/report_pdf.py::generar_reporte_pdf` y `report_excel.py::generar_reporte_excel`; componentes reutilizables en `pdf_components.py` (encabezado con cintillo/logos, tabla, estadísticas, pie con paginación). La configuración del cintillo se lee con `apps/configuracion/infrastructure/pdf_config.py` y `report_field_registry.py`.
- **Tareas Celery:** declarar en `apps/<modulo>/infrastructure/tasks/` con `@shared_task(name='modulo.accion')`; encolar mediante `CeleryTaskQueue().encolar('modulo.accion', **kwargs)` en el caso de uso. Si se habilitan colas separadas (`CELERY_COLAS_SEPARADAS=1`), registrar la ruta en `CELERY_RUTAS_POR_COLA`; el test `tests/unit/core/test_colas_celery.py` exige que toda tarea esté clasificada.

#### 16.2.8 Auditoría y logging

- `registrar_auditoria(...)` en `core/presentation/audit.py` escribe en `auditoria_log` (append-only, con hash de cadena para verificación) y en el logger `audit_backend` (archivo rotado).
- `origen_de_peticion(request)` obtiene IP (respetando proxies de confianza), user-agent y dispositivo; el middleware deja contexto para que los casos de uso no dependan de `request`.
- Los logs usan `LOGGING` en `settings.py` con formatter JSON y `trace_id`; los errores no controlados se registran con `logger.exception('[TRACE:%s] ...')` y al cliente solo se devuelve un mensaje genérico.
- Los eventos de auditoría relevantes se prueban en integración (`assert AuditoriaLog.objects.filter(accion=...).exists()`), como en `tests/integration/configuracion/test_identidad_visual_sistema.py`.

### 16.3 Backend: mapa por módulo (archivos y símbolos clave)

| Módulo | Dominio / reglas | Aplicación / casos de uso | Infraestructura / presentación | Pruebas |
|---|---|---|---|---|
| `identidad` | `domain/services/evaluador_permisos.py`, `politica_password_inicial.py`, `entities/politica_acceso.py`, `value_objects/codigo_permiso.py` | `use_cases/*` (login, tokens, usuarios, roles, permisos, recuperación, bloqueo, corrección de cédula) | `auth/jwt_authentication.py`, `hasher_argon2.py`, `providers/resolutor_core.py`, `repositories/repo_*_orm.py`, `presentation/views/auth_views.py`, `cuenta_views.py`, `rol_catalogo_views.py`, `permiso_views.py` | `tests/unit/identidad/`, `tests/integration/identidad/` |
| `organizacion` | Entidades/reglas de dependencia, dirección general/línea, coordinación, organismo | Casos de uso de consulta/alta/edición | `infrastructure/models/organizacion_models.py`, repositorios y `presentation/views` | `tests/unit/organizacion/`, `tests/integration/organizacion/` |
| `catalogos` | Reglas de catálogos maestros | Consultas/gestión | `catalogo_models.py`, repositorios, views/serializers | `tests/unit/catalogos/`, `tests/integration/catalogos/` |
| `cargos` | Reglas de denominación, cargos específicos, asignaciones y préstamos; tareas de vencimiento | Casos de uso de cargos/asignaciones/préstamos | `models/cargo_models.py` (`AsigTrabajoModel`), `tasks/`, `repositories/`, views | `tests/unit/cargos/`, `tests/integration/cargos/` |
| `personal` | `domain/services/jubilacion.py` (elegibilidad), `shared/domain/services/tiempo_servicio.py`, value objects/validaciones | Casos de uso de empleado, vivienda, salud, formación, jubilaciones, carga masiva, reportes de error | `models/personal_models.py`, `models/jubilacion_models.py`, `importadores/carga_masiva_expediente.py`, `tasks/jubilacion_tasks.py`, `repositories/repo_jubilacion_orm.py`, `presentation/views/` | `tests/unit/personal/`, `tests/integration/personal/` |
| `familiares` | Reglas de parentesco/carga | Casos de uso de familiares y documentos | `EmployeefamilyModel`, `FamilyDocumentModel`, repositorios/views | `tests/unit/familiares/`, `tests/integration/familiares/` |
| `movimientos` | Historial y transiciones laborales | Registro/consulta/exportación de movimientos | `EmployeeMovementHistoryModel`, repositorios y views | `tests/unit/movimientos/`, `tests/integration/movimientos/` |
| `pasivos` | Reglas de egreso/pase a pasivo | Casos de uso de pasivos/egreso | `EmployeeEgresadoModel`, `CargoEgresadoModel`, repositorios/views | `tests/unit/pasivos/`, `tests/integration/pasivos/` |
| `carnetizacion` | Reglas de plantilla, QR, privacidad, eventos; `domain/services/*`, `domain/entities/*` | Casos de uso de emisión, plantillas, biblioteca, solicitudes, eventos, credenciales externas | `infrastructure/pdf/carnet_pdf.py` (dibujador único), `models/carnetizacion_models.py`, `tasks/`, `presentation/views/evento_views.py`, `credenciales_externas_views.py` | `tests/unit/carnetizacion/`, `tests/integration/carnetizacion/` |
| `autogestion` | `domain/entities/solicitud_actualizacion.py`, `proceso_actualizacion.py`, `domain/services/validacion_cambios.py`, `secciones.py` | `use_cases/solicitud_ciclo.py`, `procesos_actualizacion.py`, `decision_bienestar.py`, `obtener_mi_expediente.py`, `consultar_censo.py` | `models/actualizacion_models.py`, `proceso_actualizacion_models.py`, `repositories/repo_solicitudes_orm.py`, `aplicador_cambios_orm.py`, `tasks/`, views de solicitante y bienestar | `tests/unit/autogestion/`, `tests/integration/autogestion/` |
| `fe_de_vida` | `domain/entities/solicitud.py`, `proceso.py`, `domain/value_objects/estados.py`, `services/reglas_proceso.py` | Casos de uso de proceso, solicitud, revisión, constancia, verificación, presencial, prórrogas | `models/`, `tasks/`, `pdf/`, repositories, `presentation/views/` | `tests/unit/fe_de_vida/`, `tests/integration/fe_de_vida/` |
| `postulacion` | `domain/services/maquina_estados.py` (17 estados, guardas/actores), `entities/expediente.py`, `periodo.py`, `services/credencial.py`, `datos_ventana.py`, `evaluacion_requisitos.py` | `use_cases/transiciones.py`, `captacion.py`, `presupuesto.py`, `direccion.py`, `promocion.py`, `periodos.py`, `ventana2.py`, `credenciales.py`, `vencimientos.py`, `documentos_expediente.py` | `models/*_models.py`, `tokens/sesion_invitado.py`, `presentation/authentication.py`, `repositories/repo_postulacion_orm.py`, `repo_periodos_orm.py`, `tasks/vencimientos_tasks.py`, `periodos_tasks.py` | `tests/unit/postulacion/`, `tests/integration/postulacion/` |
| `documentos` | Reglas de plantillas/campos/firma | Casos de uso de plantillas, versiones, generación, firma | `models/plantilla_models.py`, repositorios, PDF, views | `tests/unit/documentos/`, `tests/integration/documentos/` |
| `notificaciones` | Entidades de notificación/outbox | Casos de uso de notificar, reintentar, marcar leída | `models/notificacion_model.py`, `outbox_model.py`, `tasks/`, `presentation/views/` | `tests/unit/notificaciones/`, `tests/integration/notificaciones/` |
| `reportes` | `domain/services/filtros_reporte_personal.py`, `domain/entities/consulta_reporte.py` | `use_cases/generar_reportes.py`, `exportar_reportes.py`; catálogo `application/catalogos/columnas_reporte.py` | `infrastructure/exportacion.py`, `repositories/consultas_reporte.py`, `repo_reportes_orm.py`, `presentation/views/reportes_views.py` | `tests/unit/reportes/`, `tests/integration/reportes/` |
| `exportaciones` | Entidades/estados de trabajo de exportación | Casos de uso de solicitar/consultar/purgar | `models/exportacion_models.py`, `tasks/`, `presentation/views/` | `tests/unit/exportaciones/`, `tests/integration/exportaciones/` |
| `configuracion` | `domain/entities/configuracion_visual.py`, `parametro.py`, `version_imagen_cintillo.py`, `parametros.py`, `reglas_catalogos.py`, `correo_acceso.py` | `use_cases/obtener_configuracion_visual.py`, `actualizar_configuracion_visual.py`, `guardar_logo_configuracion.py`, `versiones_imagen_cintillo.py`, `gestionar_parametros.py`, `gestionar_reglas_catalogos.py`, `gestionar_politica_correo_acceso.py` | `models/configuracion_visual_model.py` (constantes `TEXTOS_WEB_DEFECTO`, `LIMITES_TEXTO_WEB`), `repositories/repo_configuracion_visual_orm.py`, `presentation/views/configuracion_visual_views.py` (`_validar_dimensiones`, `_dto_con_urls`, `IdentidadPublicaView`), `tasks/correo_acceso_tasks.py`, `retencion_tasks.py` | `tests/integration/configuracion/test_identidad_visual_sistema.py`, `tests/unit/configuracion/` |
| `auditoria` | Consulta de bitácora | Casos de uso de listado/exportación | Repositorio de `AuditoriaLog`, views | `tests/unit/auditoria/`, `tests/integration/auditoria/` |
| `carga_masiva` | Reglas de análisis/aplicación de cargas | Casos de uso de carga y aprobación | `models/carga_masiva.py`, `repositories/`, views | `tests/unit/carga_masiva/`, `tests/integration/carga_masiva/` |
| `puntocuenta` | Configuración/secuencia de Puntos de Cuenta | Casos de uso de configuración y emisión | `models/`, `pdf`, views | `tests/unit/puntocuenta/`, `tests/integration/puntocuenta/` |
| `registros` | Borradores de alta de trabajador/pasivo | Casos de uso de borrador/limpieza | Modelo `BorradorRegistro`, views, tarea de limpieza | `tests/unit/registros/`, `tests/integration/registros/` |

### 16.4 Frontend: mapa de archivos y responsabilidades

#### 16.4.1 App Router y layouts

| Ruta / archivo | Responsabilidad |
|---|---|
| `src/app/layout.tsx` | Layout raíz: `generateMetadata()` con identidad, orden de providers (`IdentidadProvider` → `TemaProvider` → `SessionProvider` → `AuthController`, `PwaRegister`, `PwaInstallPrompt`), `ScrollArea` |
| `src/app/(auth)/` | Login, recuperación y restablecimiento; layout con fondo de login desde identidad |
| `src/app/(app)/` | Shell autenticado: `layout.tsx` (sesión, `Toaster`, `SkipLink`, limpieza de bloqueos), `app-nav.tsx`, layouts por módulo (`personal`, `pasivos`, `carnetizacion`, `autogestion`, `configuracion`, `reportes`, `usuarios`, etc.) |
| `src/app/(app)/<modulo>/page.tsx` | Envoltura fina que importa la vista del módulo (`@/modules/<modulo>/ui/...`). La lógica vive en el módulo, no en la página |
| `src/app/postulacion/` | Portal del postulante: acceso, activar, cambiar clave, página principal, recibido; route handlers `documento/[codigo]/route.ts` y `foto/route.ts` para servir archivos con token de invitado |
| `src/app/carnet/[hash]/page.tsx` | Validación pública de carnet por QR |
| `src/app/fe-de-vida/verificar/[codigo]/page.tsx` | Verificación pública de constancia de fe de vida |
| `src/app/api/v1/[...path]/route.ts` | Proxy de lectura autenticada con lista blanca `RUTAS_PERMITIDAS`; reenvía `dj_access` como Bearer, renueva token si 401 y sirve assets públicos de identidad sin sesión |
| `src/app/api/reports/pdf/route.ts` | Proxy de generación de reportes PDF con validación de categoría/filtros/columnas y propagación de errores/cabeceras `X-Reporte-*` |
| `src/app/api/movimientos/[formato]/route.ts`, `api/auditoria/[formato]/route.ts`, `api/exportaciones/[id]/route.ts`, `api/carga-masiva/...` | Route handlers específicos para exportaciones, estado de trabajos y cargas |
| `src/app/error.tsx`, `global-error.tsx`, `not-found.tsx`, `offline/page.tsx` | Manejo de errores, 404 y modo offline PWA |
| `next.config.ts` | `output: "standalone"`, cabeceras de seguridad (CSP base, HSTS en producción, `Permissions-Policy`, `X-Frame-Options`, etc.), redirect `/fe-de-vida` y `allowedDevOrigins` |

#### 16.4.2 Capas de un módulo frontend

Ejemplo real `src/modules/configuracion/`:

```
modules/configuracion/
├── domain/
│   ├── entities/configuracion-visual.ts        # tipos/entidades inmutables
│   ├── ports/repo-configuracion-visual.ts      # interfaz de repositorio
│   ├── value-objects/claves-parametros.ts
│   ├── identidad-publica.ts                    # mapeo API→identidad y defaults
│   └── proceso-ingreso.ts
├── application/
│   ├── dtos/configuracion-visual-dto.ts        # DTOs de entrada/salida
│   └── use-cases/gestionar-configuracion-visual.ts, gestionar-parametros.ts, ...
├── infrastructure/
│   ├── http/configuracion-api.ts               # llamadas a apiClient + tipos API
│   ├── mappers/mapper-configuracion-visual.ts  # snake_case API ↔ camelCase dominio
│   ├── repositories/repo-configuracion-visual-api.ts
│   ├── actions/configuracion-actions.ts        # Server Actions ("use server") con Zod + auditoría + sesión
│   └── cache/...
└── ui/
    ├── configuracion-home-page.tsx
    ├── configuracion-visual-page.tsx
    ├── components/campo-logo.tsx, versiones-imagen-dialog.tsx
    └── schema/schema-configuracion-visual.ts   # Zod del formulario
```

Convenciones:

- **`domain/`:** tipos, entidades, value objects, reglas puras y tests unitarios; no importa React ni `infrastructure`.
- **`application/`:** DTOs y casos de uso que reciben el repositorio/puerto por parámetro; no conocen `fetch`.
- **`infrastructure/`:** `http/*-api.ts` (cliente HTTP), `mappers/` (conversión snake_case↔camelCase), `repositories/` (implementación del puerto), `actions/` (Server Actions) y `cache/`.
- **`ui/`:** componentes de servidor/cliente, vistas, esquemas Zod y pruebas colocadas `*.test.ts(x)`. Los componentes de cliente que usan estado/hooks llevan `"use client"`.
- **Server Actions:** toda acción empieza con `"use server"`, revalida la entrada con Zod (zero-trust), envuelve la llamada en auditoría (`generateTraceId`, `logAudit`), captura errores con `errorDeAccion(...)`, llama `handleSessionExpired(...)` y devuelve `{ success, message }` o `{ error, errores }`. Ver `src/modules/configuracion/infrastructure/actions/configuracion-actions.ts` y `src/modules/auth/infrastructure/actions/auth-actions.ts`.
- **Cliente HTTP:** `src/shared/infrastructure/http/fetcher-api.ts` (`apiClient`) inyecta `X-Trace-Id`, `X-Forwarded-For`, `User-Agent`, adjunta `Authorization: Bearer` desde cookie, arma query params, soporta `FormData`, reintenta una vez tras refresh y convierte errores en `ApiHttpError`/`SessionExpiredError`. `src/lib/api-client.ts` mantiene `refreshTokens()` y `ensureValidAccessToken()` (rotación de cookies httpOnly con deduplicación de refrescos concurrentes).
- **Formularios:** React Hook Form + `zodResolver`; los esquemas viven en `ui/schema/` o `shared/schemas/`; los errores del backend se mapean con `aplicarErroresServidor`/`errorDeAccion`.
- **Datos y estado:** SWR para lecturas/revalidación (p. ej. `useSWR` con claves por módulo), `useTransition` para mutaciones, `useState`/`useMemo` para estado local. Evitar `setState` síncrono dentro de `useEffect` (regla de lint React Compiler); derivar o inicializar por props/`key`.
- **Permisos en UI:** `src/shared/lib/evaluador-iam.ts` (`puede`, `tienePermiso`, `cumpleCondicion`, `puedeVerRuta`, `modulosAccesibles`, `REGLAS_RUTA`), `src/shared/lib/permiso-menu.ts` (`filtrarMenuPorPermisos`) y `roles-rutas.ts`; los sidebars filtran por código de permiso, nunca por nombre de rol en lógica nueva.
- **Identidad visual:** `src/modules/configuracion/infrastructure/http/identidad-publica.ts` (`getIdentidadPublica` con `cache()` de React y fallback a `IDENTIDAD_PUBLICA_DEFECTO`), `src/shared/ui/components/identidad-provider.tsx` (`useIdentidad`) y `logo-institucional.tsx`. Las páginas SSR usan `urlVersionada(url, identifier.version)`.

#### 16.4.3 Mapa de módulos frontend

| Módulo | Rutas principales | Archivos/entradas clave |
|---|---|---|
| `auth` | `(auth)/login`, recuperar/restablecer | `ui/login-form.tsx`, `ui/schema/schema-login.ts`, `infrastructure/actions/auth-actions.ts`, `ui/cambiar-password-dialog.tsx` |
| `identidad` | `/usuarios`, `/usuarios/roles`, `/usuarios/matriz`, `/usuarios/registrar`, `/usuarios/[id]` | `ui/` vistas de usuarios/roles/matriz, sidebars (`app-sidebar-security.tsx`), `modulos-permisos.ts` |
| `configuracion` | `/configuracion/*` (parametros, visual, correo-acceso, reglas-catalogos, proceso-ingreso, autogestion, punto-cuenta, documentos) | `ui/configuracion-*-page.tsx`, `infrastructure/actions/*`, `domain/value-objects/claves-parametros.ts` |
| `personal` | `/personal`, `/personal/registrar`, `/personal/consultar`, `/personal/carga-masiva`, `/personal/bienestar/*`, `/personal/censo/*`, `/personal/documentos/*` | `ui/personal-page.tsx`, `ui/personal-registrar-page.tsx`, `ui/registrar/*`, `ui/bienestar/jubilaciones-page.tsx`, `infrastructure/http/personal-api.ts` |
| `pasivos` | `/pasivos/*` | `ui/` vistas de registro/consulta/egreso/fe de vida/reportes, `ui/components/app-sidebar-pasivos.tsx` |
| `cargos` | `/cargos`, `/cargos/crear-codigo` | Vistas de catálogo/alta y API correspondiente |
| `familiares` | `/familiares/*` | Vistas de registro/consulta y adjuntos |
| `organizacion` | `/organizacion/*` | Vistas CRUD de estructura organizativa |
| `movimientos` | `/movimientos/*` | Vistas de asignación/cambios/egreso/puntos de cuenta y servicios de exportación |
| `captacion` | `/captacion/*`, `/captacion/periodos/[id]`, `/captacion/expedientes/[id]` | `ui/views/periodos-view.tsx`, `periodo-detalle-view.tsx`, `bandeja-expedientes-view.tsx`, `detalle-expediente-view.tsx`, `domain/expediente.ts` |
| `presupuesto` | `/presupuesto/*` | `ui/views/bandeja-solicitudes-view.tsx`, `detalle-solicitud-view.tsx` |
| `direccion` | `/direccion/ingresos/*` | `ui/views/bandeja-ingresos-view.tsx`, `detalle-ingreso-view.tsx`, `panel-decision.tsx` |
| `ingreso` | `/ingreso`, resumen de ingreso | `ui/resumen-ingreso-view.tsx` |
| `postulacion` | `/postulacion/*`, portal público/autenticado | `domain/expediente.ts`, `domain/ventana1.ts`, `domain/ventana2*.ts`, `ui/inicio-postulacion.tsx`, `ui/formulario-ventana1.tsx`, `ui/ventana2/*`, `ui/seleccion-cargos.tsx` |
| `carnetizacion` | `/carnetizacion/*` | `ui/` emisión, solicitudes, plantillas/diseñador, eventos, control QR, credenciales externas; `ui/carnetizacion-columnas.tsx` |
| `autogestion` | `/autogestion/*` | `ui/shell/nav-autogestion.ts`, `ui/shell/control-tamano-texto.tsx`, vistas de ficha/solicitudes/fe de vida/censo/mi carnet, `ui/estado-solicitud-ui.ts` |
| `fe-de-vida` | `/fe-de-vida/verificar/[codigo]`, vistas de pasivos/personal/autogestión | `ui/verificacion/ficha-verificacion.tsx`, vistas de procesos/bandeja/cobertura/estadísticas/presencial |
| `documentos` | `/documentos/plantillas/*`, `/configuracion/documentos` | Vistas de plantillas, diseñador, campos propios |
| `reportes` | `/reportes/*`, `/pasivos/reportes/*` | `ui/reportes-page.tsx`, `report-employees.tsx`, `report-family.tsx`, `report-leaving.tsx`, `report-code.tsx`, `ui/graficos/panel-graficos-page.tsx`, `application/catalogos/columnas-reportes.ts`, `ui/components/selector-columnas-reporte.tsx` |
| `notificaciones` | campana/contador y páginas de notificaciones | `ui/contador-menu-notificaciones.tsx`, API/acciones de notificaciones |
| `auditoria` | `/auditoria` | Vista de bitácora y exportación |
| `catalogos` | `/catalogos` | Vista de catálogos maestros y diálogos de ítem |
| `puntocuenta` | `/movimientos/puntos-cuenta`, `/configuracion/punto-cuenta` | Configuración y consulta/PDF |
| `carga-masiva` | `/personal/carga-masiva`, `/pasivos/carga-masiva` | Vistas/acciones de carga y plantilla Excel |
| `retroalimentacion` | `/retroalimentacion` | Formulario/consulta de retroalimentación |
| `compartido` (`src/shared/`) | Todas | `components/` (barra-filtros, data-table, dialogo-confirmacion, campo-telefono, file-upload, captura-foto, selector-persona-cedula...), `ui/components/` (shadcn), `domain/validation/`, `hooks/`, `lib/`, `infrastructure/` |

### 16.5 Recorridos de código de referencia

#### 16.5.1 Login y sesión

1. `NextJS/src/modules/auth/ui/login-form.tsx` valida con `zodResolver(loginFormSchema)` y llama `loginAction` (`infrastructure/actions/auth-actions.ts`).
2. `loginAction` revalida con Zod, llama `signIn("credentials")` (`NextAuth`) y registra auditoría frontend (`logAudit`).
3. `NextJS/auth.config.ts` (`Credentials.authorize`) hace `POST /api/v1/identidad/auth/login/` al backend, guarda cookies `dj_access` (15 min) y `dj_refresh` (8 h) y consulta `/auth/me/` y roles para construir la sesión.
4. Backend: `apps/identidad/presentation/views/auth_views.py` (`LoginView`) → caso de uso de login/emisión de tokens → valida hash Argon2, bloqueos/intentos (`repo_bloqueos_*`), genera tokens con `permisos_version` y devuelve `{usuario, tokens}`.
5. `NextJS/auth.ts` personaliza `callbacks.jwt`/`session`: añade `role`, `permisos`, `condicionTrabajador`, datos organizativos y bandera `debeCambiarPassword`; en sesión de postulante guarda `token.postulante` (sin exponer token Django).
6. Cada petición posterior de servidor usa `apiClient` (`shared/infrastructure/http/fetcher-api.ts`): lee cookie `dj_access`, llama a Django con Bearer, y si recibe 401 renueva con `refreshTokens()` (`src/lib/api-client.ts`) o redirige con `handleSessionExpired` si el refresh fue rechazado.

#### 16.5.2 Identidad visual configurable (extremo a extremo)

1. `BACKEND/apps/configuracion/infrastructure/models/configuracion_visual_model.py` define campos (`textos_web`, claves de imágenes) y defaults `TEXTOS_WEB_DEFECTO`/`LIMITES_TEXTO_WEB`.
2. `application/use_cases/obtener_configuracion_visual.py` mapea entidad→DTO; `actualizar_configuracion_visual.py` aplica regla de cintillo genérico; `guardar_logo_configuracion.py` y `versiones_imagen_cintillo.py` gestionan logo/versiones.
3. `infrastructure/serializers/configuracion_visual_escritura_serializers.py` valida textos (longitud, sin HTML, claves permitidas); `presentation/views/configuracion_visual_views.py` valida imágenes con `_validar_dimensiones` (Pillow) y tamaño/mime con `validar_archivo`, sube a SeaweedFS con `clave_segura`, registra versión y audita. Expone `GET /visual/`, `PUT /visual/`, `POST /visual/logo/<slug>/`, `POST .../restablecer/` y público `GET /identidad-publica/` + `GET /identidad/archivo/<slug>/`.
4. Frontend: `configuracion-visual-page.tsx` (pestañas Sistema/PDF y pasos General/Inicio/Módulos/Imágenes) usa `configuracion-actions.ts` → `gestionar-configuracion-visual.ts` → `repo-configuracion-visual-api.ts` → `configuracion-api.ts` → `apiClient`.
5. Servidor Next.js: `infrastructure/http/identidad-publica.ts::getIdentidadPublica()` consulta `GET /api/v1/configuracion/identidad-publica/` y `identidadDesdeApi()` normaliza a `IdentidadPublica`; `root layout`, layouts de auth/dashboard y metadatos la consumen; `IdentidadProvider` la distribuye a componentes cliente (`useIdentidad`, `LogoInstitucional`, `urlVersionada`).

#### 16.5.3 Transición de expediente de postulación

1. Vista DRF en `apps/postulacion/presentation/views/captacion_views.py` (`TransicionView`) o `presupuesto_views.py`/`direccion_views.py` valida permisos (`postulacion.*`) y datos.
2. Caso de uso `apps/postulacion/application/use_cases/transiciones.py` construye `Actor`/`Hechos`, busca la transición en `domain/services/maquina_estados.py` (`TRANSICIONES`, `buscar_transicion`, guardas) y persiste el nuevo estado + `TransicionExpediente` mediante `repo_postulacion_orm.py`.
3. Si la transición genera efectos (reserva, Punto de Cuenta, notificación, promoción), se ejecutan casos de uso/adaptadores (`promocion.py`, `reservas.py`, `punto_cuenta_ingreso.py`, `avisos.py`); la promoción a `Employee` ocurre en `infrastructure/promotor_empleado_orm.py` dentro de transacción atómica.
4. Frontend: `modules/captacion`/`presupuesto`/`direccion` muestran solo `acciones[]`/`acciones_disponibles` calculadas por backend y llaman Server Actions/API; el postulante ve su estado en `modules/postulacion/ui/inicio-postulacion.tsx`.

#### 16.5.4 Fe de vida: evidencia y aprobación

1. Vistas del pasivo en `apps/fe_de_vida/presentation/views/` (permisos `fe_de_vida.*` + `RequiereCondicion('PASIVO')` + `Sesion` de cuenta) delegan en casos de uso (`solicitud`, `revision`, `constancia`, `presencial`, `procesos`).
2. `domain/entities/solicitud.py` y `domain/value_objects/estados.py` definen estados/máquina y `acciones_disponibles(usuario)`; `domain/services/reglas_proceso.py` valida plazos/prórrogas.
3. La evidencia se sube con `validar_archivo`/Pillow y `SeaweedFSStorage`; al consultarla se responde por streaming con permisos y auditoría (`EVIDENCIA_CONSULTADA`).
4. Al validarse se genera `ConstanciaFeDeVida` (PDF con QR) y se expone verificación pública en `/api/v1/fe-de-vida/constancias/publica/<codigo>/` (sin sesión, throttle por IP, cédula enmascarada). Frontend público: `modules/fe-de-vida/ui/verificacion/ficha-verificacion.tsx`.

#### 16.5.5 Reporte PDF/Excel y exportación asíncrona

1. Formulario en `modules/reportes/ui/components/report-*.tsx` arma filtros y `columnas` (catálogo frontend `application/catalogos/columnas-reportes.ts`), envía a `POST /api/reports/pdf` (`src/app/api/reports/pdf/route.ts`).
2. El route handler valida categoría, aplana filtros/fechas, valida `columnas` (lista de strings, no vacía), añade `agrupar_por`/`tipo_reporte` cuando aplica y llama `apiClient` hacia `/api/v1/reportes/.../pdf/` o `/excel/`.
3. Backend: `apps/reportes/presentation/views/reportes_views.py` valida permisos `reportes.generar_pdf`/`excel`, consulta datos con filtros (`domain/services/filtros_reporte_personal.py`, `infrastructure/repositories/consultas_reporte.py`), resuelve columnas (`application/catalogos/columnas_reporte.py`) y genera con `core/infrastructure/pdf/report_pdf.py::generar_reporte_pdf` o `report_excel.py::generar_reporte_excel`.
4. Si el reporte es grande, `apps/exportaciones` encola una tarea Celery (`exportaciones.generar`); la UI sigue el estado con `shared/lib/exportaciones-asincronas.ts::esperarYDescargarExportacion` y descarga por `/api/v1/exportaciones/<id>/`.
5. Las cabeceras `X-Reporte-Total-Registros`, `X-Reporte-Limite` y `X-Reporte-Truncado` se propagan desde Django hasta la UI (`shared/lib/encabezados-reporte.ts`).

### 16.6 Plantillas de implementación

#### 16.6.1 Backend: nueva regla/entidad y caso de uso

```python
# apps/<modulo>/domain/entities/mi_entidad.py (sin Django)
from dataclasses import dataclass
from core.domain.exceptions import ValidationError

@dataclass(frozen=True)
class MiEntidad:
    nombre: str
    activo: bool = True

    def __post_init__(self) -> None:
        if not self.nombre.strip():
            raise ValidationError("El nombre es obligatorio.")
```

```python
# apps/<modulo>/domain/ports/repo_mi_entidad.py
from typing import Protocol
from ..entities.mi_entidad import MiEntidad

class RepoMiEntidad(Protocol):
    def obtener(self, id_: int) -> MiEntidad: ...
    def guardar(self, entidad: MiEntidad, usuario_id: int | None = None) -> MiEntidad: ...
```

```python
# apps/<modulo>/application/use_cases/registrar_mi_entidad.py
from apps.<modulo>.domain.entities.mi_entidad import MiEntidad
from apps.<modulo>.domain.ports.repo_mi_entidad import RepoMiEntidad

def registrar_mi_entidad(repo: RepoMiEntidad, *, nombre: str, usuario_id: int | None = None) -> MiEntidad:
    entidad = MiEntidad(nombre=nombre.strip())
    return repo.guardar(entidad, usuario_id=usuario_id)
```

```python
# apps/<modulo>/infrastructure/repositories/repo_mi_entidad_orm.py
from django.db import transaction
from apps.<modulo>.domain.entities.mi_entidad import MiEntidad
from apps.<modulo>.infrastructure.models.mi_entidad_model import MiEntidadModel

class RepoMiEntidadORM:
    def obtener(self, id_: int) -> MiEntidad:
        fila = MiEntidadModel.objects.get(pk=id_)
        return MiEntidad(nombre=fila.nombre, activo=fila.activo)

    @transaction.atomic
    def guardar(self, entidad: MiEntidad, usuario_id: int | None = None) -> MiEntidad:
        fila = MiEntidadModel.objects.create(nombre=entidad.nombre, activo=entidad.activo)
        return MiEntidad(nombre=fila.nombre, activo=fila.activo)
```

```python
# apps/<modulo>/presentation/views/mi_entidad_views.py
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from core.presentation.envelope import ok
from core.presentation.permissions import HasPermission
from apps.<modulo>.application.use_cases.registrar_mi_entidad import registrar_mi_entidad
from apps.<modulo>.infrastructure.repositories.repo_mi_entidad_orm import RepoMiEntidadORM

class RegistrarMiEntidadView(APIView):
    permission_classes = [IsAuthenticated, HasPermission('modulo.crear')]

    def post(self, request):
        # Validar con serializer; nunca confiar en el cuerpo sin validar.
        entidad = registrar_mi_entidad(RepoMiEntidadORM(), nombre=request.data.get('nombre', ''), usuario_id=request.user.pk)
        return ok({'nombre': entidad.nombre}, 'Registro creado correctamente.', status=201)
```

Reglas aplicables: registrar la URL en `presentation/urls.py`, agregar permiso `('modulo.crear', '...')` en `seed_permisos.py`, agregar auditoría si corresponde, y escribir pruebas unitarias (dominio/caso de uso con repo falso) e integración (endpoint + permisos).

#### 16.6.2 Frontend: nuevo módulo/recurso

```ts
// domain/entities/mi-entidad.ts
export interface MiEntidad { id: number; nombre: string; activo: boolean; }
```

```ts
// domain/ports/repo-mi-entidad.ts
import type { MiEntidad } from "../entities/mi-entidad";
export interface RepoMiEntidad {
  obtener(id: number): Promise<MiEntidad>;
  crear(datos: { nombre: string }): Promise<MiEntidad>;
}
```

```ts
// application/dtos/mi-entidad-dto.ts
export interface MiEntidadDTO { id: number; nombre: string; activo: boolean; }
```

```ts
// infrastructure/mappers/mapper-mi-entidad.ts
import type { MiEntidad } from "../../domain/entities/mi-entidad";
import type { MiEntidadApiItem } from "../http/mi-entidad-api";
export function apiAEntidad(raw: MiEntidadApiItem): MiEntidad {
  return { id: raw.id, nombre: raw.nombre, activo: raw.activo };
}
```

```ts
// infrastructure/actions/mi-entidad-actions.ts
"use server";
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import { z } from "zod";
import { repoMiEntidadApi } from "../repositories/repo-mi-entidad-api";

const esquema = z.object({ nombre: z.string().trim().min(2, "Indique el nombre.") });

export async function crearMiEntidadAction(input: { nombre: string }) {
  const validacion = esquema.safeParse(input);
  if (!validacion.success) return { error: validacion.error.issues[0].message };
  const traceId = generateTraceId();
  const startedAt = Date.now();
  try {
    const resultado = await repoMiEntidadApi.crear(validacion.data);
    await logAudit({ traceId, action: "crearMiEntidadAction", status: "SUCCESS", durationMs: Date.now() - startedAt });
    return resultado;
  } catch (error) {
    await logAudit({ traceId, action: "crearMiEntidadAction", status: "FAILED", durationMs: Date.now() - startedAt });
    handleSessionExpired(error);
    return errorDeAccion(error, "No fue posible crear el registro.");
  }
}
```

Pruebas: colocar `mi-entidad.test.ts(x)` junto al archivo (dominio/use case/mapper/componente) usando Vitest + Testing Library; para flujos completos, agregar spec Playwright en `NextJS/e2e/`.

### 16.7 Convenciones de código y estilo

**Backend (Python/Django):**

- Funciones y variables `snake_case`; clases `PascalCase`; constantes `MAYUSCULAS`; módulos en minúsculas.
- Preferir `dataclass(frozen=True)` para entidades/value objects; validar invariantes al construir; evitar setters/estado mutable innecesario.
- Los casos de uso reciben dependencias por argumento; no instanciar repositorios dentro de la lógica de dominio/aplicación.
- No importar Django/DRF/ORM/Celery en `domain/` ni Django en `application/` (lo verifica `lint-imports`).
- Las vistas no contienen reglas de negocio extensas: serializan, delegan, auditan y responden con `ok()`/`fail()`.
- Todo endpoint de escritura valida entrada y permisos; toda consulta de datos propios usa la cédula de la sesión; toda descarga de archivo autoriza y audita.
- Errores de negocio en español, claros para el usuario; detalles técnicos solo en logs con `trace_id`.
- Docstrings breves en módulos/clases/funciones relevantes explicando el contrato y las reglas de negocio.
- No usar `print`; usar `logging.getLogger(...)`; no dejar `TODO` sin contexto.
- Orden de imports: stdlib, terceros, locales (`apps`, `core`); `ruff`/isort pueden ordenarlos en archivos nuevos.

**Frontend (TypeScript/React):**

- Componentes y tipos `PascalCase`; hooks `useDominio`; funciones/variables `camelCase`; archivos `kebab-case` (`configuracion-visual-page.tsx`, `gestionar-configuracion-visual.ts`).
- TypeScript estricto: evitar `any` (existe `pnpm lint:any`); tipar respuestas de API (`*ApiItem`) y DTOs; validar entradas externas con Zod.
- Separar componentes de servidor (sin `"use client"`) de componentes interactivos; las páginas de `src/app` son envolturas finas que importan vistas de `modules/`.
- No importar `infrastructure` desde `domain`/`application`; la UI no llama `fetch` directo: usa Server Actions o repositorios/API del módulo.
- Mantener el patrón de errores: `ApiHttpError`/`SessionExpiredError` → `handleSessionExpired` → `errorDeAccion`; nunca mostrar stacks ni mensajes técnicos al usuario.
- Accesibilidad: etiquetas asociadas (`<label htmlFor>`/`FormLabel`), `aria-*` cuando corresponda, foco visible, contraste, navegación por teclado, `SkipLink`, textos alternativos; probar en móvil 390×844 y escritorio.
- Evitar `setState` dentro de `useEffect`; derivar estado o inicializar en `useState(() => ...)`/usar `key` para reiniciar formularios cuando cambia la entidad.
- Comentarios solo cuando expliquen una decisión o restricción no obvia (no repetir lo que dice el código).

### 16.8 Pruebas y depuración a nivel de código

- **Backend:** pruebas unitarias de dominio/casos de uso con dobles/fakes (sin BD) en `BACKEND/tests/unit/<app>/`; integración con `pytest.mark.django_db` y `APIClient` en `BACKEND/tests/integration/<app>/`. Para permisos, probar siempre el caso 403; para datos propios, el caso de cédula ajena (Zero-IDOR); para escrituras sensibles, verificar `AuditoriaLog`.
- **Frontend:** pruebas colocadas `*.test.ts(x)` con Vitest + Testing Library; mockear Server Actions/HTTP en la capa correspondiente; probar schemas Zod, mappers, permisos de menú/ruta y componentes accesibles. Playwright en `NextJS/e2e/` cubre flujos de punta a punta (requiere backend/frontend levantados y `.env.test.local`).
- **Comandos de depuración:**
  - `cd BACKEND && python -m pytest tests/integration/<app>/test_x.py -q -s`
  - `cd BACKEND && python -m pytest -k "texto" -q`
  - `cd NextJS && pnpm test:unit --run src/modules/<modulo>/...`
  - `cd NextJS && pnpm lint && pnpm exec tsc --noEmit`
  - `cd BACKEND && /ruta/venv/bin/lint-imports` (debe ejecutarse desde `BACKEND/`)
  - `python manage.py shell` para inspeccionar modelos/consultas; `dbshell` si se requiere SQL.
- **Trazas:** en un error, correlacionar `trace_id` en respuesta/headers con `BACKEND/logs/backend/errors_backend.txt`, `audit_backend.txt` y `NextJS/logs/frontend/audit_frontend.txt`. Revisar también `auditoria_log` en BD.

### 16.9 Checklist de revisión de código (Definition of Done)

- [ ] La regla de negocio está en `domain`/`application` (backend) o `domain`/`application` del módulo (frontend), no en la vista ni en la página.
- [ ] No se rompen los contratos de `import-linter` (backend) ni las fronteras de capas (frontend).
- [ ] Endpoints protegidos con permiso explícito y, si aplica, condición/ownership; UI oculta acciones sin permiso.
- [ ] Validación de entrada en servidor (serializer/Zod) y mensajes de error claros en español.
- [ ] Escrituras sensibles auditadas (backend) y acciones de servidor con traza/auditoría (frontend).
- [ ] Sin `any` injustificado, sin `setState` en `useEffect`, sin imports relativos profundos.
- [ ] Pruebas unitarias/integración actualizadas y pasando; E2E si cambia un flujo crítico.
- [ ] Migración incluida y reversible si cambia el esquema; sin secretos ni datos personales en el diff.
- [ ] Accesibilidad y responsive revisados en los componentes tocados.
- [ ] Documentación/manual actualizado si cambia el uso, la arquitectura o los permisos.
- [ ] `pytest`, `lint-imports`, `makemigrations --check`, `vitest`, `tsc`, `lint` y `build` en verde antes de publicar.

---

## 17. Anexos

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

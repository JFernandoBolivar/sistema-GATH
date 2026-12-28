<p align="center">
  <img src="docs/assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

<p align="center">
  <img src="docs/assets/logo-conatel.png" alt="Ministerio del Poder Popular para la Comunicación e Información — CONATEL" width="620">
</p>

# GATH — Sistema de Gestión Administrativa de Talento Humano

**Comisión Nacional de Telecomunicaciones (CONATEL)**  
Aplicación web integral para la gestión del personal activo y pasivo, captación e ingreso, carnetización, autogestión, fe de vida, reportes y administración del sistema.

---

## Autoría y titularidad

GATH fue concebido, diseñado y desarrollado de forma **independiente con anterioridad** a su incorporación a CONATEL. El sistema ya existía como desarrollo propio de sus autores; su llegada a la institución se realizó como una iniciativa de apoyo para fortalecer la gestión de talento humano y, una vez puesto en operación, se le hicieron mejoras, adaptaciones e integraciones propias del entorno institucional.

La autoría intelectual y la titularidad del sistema corresponden a:

| Autor | Cédula de identidad |
|---|---:|
| **José Bolívar** | **30.799.436** |
| **Danjovit Villalba** | **30.540.704** |
| **Hitler Machado** | **30.540.767** |

El uso institucional en CONATEL, así como las mejoras y adaptaciones realizadas en sus instalaciones durante la puesta en operación, **no modifican la autoría ni la titularidad originaria** del sistema. Esta nota se incluye con el ánimo de dejar constancia clara, transparente y respetuosa para el equipo de tecnología y para quienes den continuidad al proyecto. Se agradece conservar esta atribución en el código, la documentación y las futuras versiones.

---

## Estado actual

El sistema se encuentra operativo e integra los siguientes módulos:

- **Administración del sistema:** usuarios, roles y permisos granulares, parámetros, identidad visual, correo de acceso, reglas de catálogos, proceso de ingreso, plantillas documentales y auditoría.
- **Gestión de Trabajadores (personal activo):** registro y consulta de trabajadores, carga masiva, familiares, organización administrativa, cargos y códigos, movimientos e historial, egresos, jubilaciones, censo de vivienda, reportes y documentos.
- **Ingreso de personal:** períodos de captación, postulantes, portal del postulante, evaluación y verificación documental, Presupuesto, Dirección General, ventana de datos complementarios, contratación e incorporación.
- **Gestión de Personal Pasivo:** registro y consulta de pasivos, familiares, carga masiva, egresos, **fe de vida** (procesos, revisión, registro presencial, cobertura, estadísticas y verificación pública) y reportes.
- **Carnetización:** emisión individual y por lote, solicitudes, credenciales temporales y de visitantes, diseñador de plantillas, biblioteca de medios, eventos y control de acceso por QR, estadísticas y carnet en autogestión.
- **Autogestión:** ficha propia, mi carnet, solicitudes de actualización de datos, fe de vida para pasivos, censo de vivienda para activos y notificaciones.
- **Reportes:** tableros gráficos dinámicos y reportes de trabajadores, familiares, egresados y cargos en PDF/Excel, con filtros y selección de columnas.
- **Notificaciones y auditoría:** avisos en el sistema, correo saliente con reintentos, bitácora de auditoría y trazabilidad de acciones sensibles.

> Las guías de uso están en el [Manual de Usuario](docs/MANUAL_USUARIO.md) y la documentación técnica en el [Manual de Desarrollo](docs/MANUAL_DESARROLLO.md).

---

## Arquitectura resumida

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | **Next.js 16** (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, NextAuth, SWR, React Hook Form + Zod | Interfaz, sesión, Server Actions, proxy de archivos y renderizado del servidor |
| Backend | **Django 5.2**, Django REST Framework, drf-spectacular, JWT en cookies httpOnly | API REST `/api/v1/`, reglas de negocio, permisos PBAC, auditoría, generación de PDF/Excel |
| Base de datos | **PostgreSQL 18** | Datos maestros, expedientes, auditoría, parámetros y configuración |
| Almacenamiento | **SeaweedFS** (gateway S3 autenticado) | Fotos, documentos, soportes, plantillas y medios del sistema |
| Mensajería y tareas | **RabbitMQ + Redis + Celery** | Correo saliente, exportaciones, vencimientos, recordatorios y tareas periódicas |
| Infraestructura | **Docker Compose** | Orquestación de servicios, redes internas, volúmenes y healthchecks |

La documentación detallada de arquitectura, capas, flujos, modelo entidad-relación, seguridad, despliegue y pruebas está en [`docs/MANUAL_DESARROLLO.md`](docs/MANUAL_DESARROLLO.md).

```
gath-nueva-arquitectura/
├── BACKEND/                 # Django + DRF (arquitectura Onion por módulos)
│   ├── apps/                # Módulos de dominio (personal, pasivos, carnetizacion, ...)
│   ├── core/                # Kernel compartido (dominio, infraestructura, presentación)
│   ├── GATH/                # Configuración Django y Celery
│   ├── tests/               # Pruebas unitarias y de integración (pytest)
│   └── scripts/             # Utilidades de migración, verificación y operación
├── NextJS/                  # Frontend Next.js (Feature-Scream / Onion)
│   ├── src/app/             # Rutas App Router (públicas, auth y aplicación)
│   ├── src/modules/         # Módulos por dominio (domain/application/infrastructure/ui)
│   ├── src/shared/          # Componentes, librerías y utilidades compartidas
│   ├── e2e/                 # Pruebas de extremo a extremo (Playwright)
│   └── public/              # Recursos estáticos e identidad institucional
├── docs/                    # Manuales, diagramas, anexos técnicos y activos gráficos
├── infra-fase2/             # Configuración de apoyo para SeaweedFS S3
├── compose.yml              # Despliegue completo con Docker Compose
├── compose.example.yml      # Variante de referencia
└── .env.example             # Plantilla de variables de entorno raíz
```

---

## Inicio rápido (Docker Compose)

### Requisitos

- Docker Engine 24+ y Docker Compose v2.
- Red externa `portainer_network` y volumen externo `portainer_data` (o ajustar `compose.yml` al entorno).
- Acceso a una instancia de PostgreSQL (puede ser contenedor o servidor externo).
- Archivos de entorno configurados: `.env` (raíz), `BACKEND/.env` y `NextJS/.env`.

### Pasos

```bash
# 1. Crear los archivos de entorno a partir de las plantillas
cp .env.example .env
cp BACKEND/.env.example BACKEND/.env
cp NextJS/.env.example NextJS/.env

# 2. Generar secretos propios y completar valores (nunca versionar los .env reales)
#    - DJANGO_SECRET_KEY, credenciales de BD, correo, RabbitMQ, Redis
#    - SEAWEEDFS_S3_ACCESS_KEY / SEAWEEDFS_S3_SECRET_KEY (sin __GENERAR__)

# 3. Levantar el sistema (incluye bootstrap, migraciones, seed de permisos y workers)
docker compose up -d --build

# 4. Verificar estado y salud
docker compose ps
curl http://localhost:8001/api/v1/health/
```

Servicios publicados por defecto:

| Servicio | URL / puerto |
|---|---|
| Frontend Next.js | `http://localhost:3001` |
| Backend Django | `http://localhost:8001` |
| Documentación OpenAPI | `http://localhost:8001/api/docs/` (requiere sesión) |
| PostgreSQL | No se publica al host por defecto |
| SeaweedFS, RabbitMQ, Redis | Redes internas; no publicados al host |

> En el primer arranque, el servicio `bootstrap` ejecuta migraciones, `seed_permisos` y `preparar_produccion --automatico`. El superadministrador se define con `SUPERADMIN_CEDULA` en `BACKEND/.env`.

### Desarrollo local sin contenedores (resumen)

```bash
# Backend
cd BACKEND
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Configurar BACKEND/.env apuntando a PostgreSQL local
python manage.py migrate
python manage.py seed_permisos
python manage.py createcachetable   # solo si no se usa Redis
python manage.py runserver 8000

# Frontend (otra terminal)
cd NextJS
pnpm install
# Configurar NextJS/.env (DJANGO_API_SERVER=http://127.0.0.1:8000, AUTH_COOKIE_SECURE=false en HTTP local)
pnpm dev
```

El procedimiento completo, variables de entorno, workers de Celery, almacenamiento S3, pruebas y solución de problemas está en el [Manual de Desarrollo](docs/MANUAL_DESARROLLO.md).

---

## Verificación y calidad

Comandos principales:

```bash
# Backend (desde BACKEND/ con el entorno virtual activo)
python -m pytest -q
python manage.py makemigrations --check --dry-run
lint-imports

# Frontend (desde NextJS/)
pnpm test:unit --run
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Estado verificado de la entrega: **4050 pruebas de backend aprobadas (1 omitida)**, **1966 pruebas unitarias de frontend aprobadas**, **115 contratos de arquitectura Onion aprobados**, **`tsc --noEmit` y `pnpm build` sin errores** y **ESLint sin errores** (quedan advertencias no bloqueantes). El detalle de la estrategia de pruebas y de la deuda técnica conocida está en el manual de desarrollo.

---

## Documentación

| Documento | Contenido | Formatos |
|---|---|---|
| [Manual de Usuario](docs/MANUAL_USUARIO.md) | Guía paso a paso para trabajadores, personal administrativo, administradores, postulantes y pasivos | [PDF](docs/MANUAL_USUARIO.pdf) · [Word](docs/MANUAL_USUARIO.docx) |
| [Manual de Desarrollo](docs/MANUAL_DESARROLLO.md) | Arquitectura, diagramas de flujo, diagrama entidad-relación, documentación del código fuente, entorno, API, seguridad, pruebas, despliegue y mantenimiento | [PDF](docs/MANUAL_DESARROLLO.pdf) · [Word](docs/MANUAL_DESARROLLO.docx) |
| [Índice de documentación](docs/README.md) | Organización de manuales, anexos y activos institucionales |
| [Matriz de permisos](docs/anexos/MATRIZ_PERMISOS.md) | Catálogo de permisos y matriz de roles del sistema |
| [Anexos de API](docs/anexos/) | Contratos específicos de fe de vida, censo de vivienda y códigos postales |

---

## Alcance y pendientes conocidos

Para la continuidad del desarrollo se dejan identificados los siguientes puntos, alineados con el código actual:

- **Documentos digitales del ingreso (plantillas):** el mecanismo está implementado; falta la revisión legal y publicación definitiva de las plantillas oficiales (HCM, Caja de Ahorro, Oferta de Servicios, contrato y declaraciones) por parte del área usuaria.
- **Sincronización con nómina:** el sistema de nómina destino no está definido; el outbox y mapeo de catálogos quedan como diseño futuro.
- **Multi-organización:** el proceso de ingreso configurable está orientado a CONATEL; la extensión multi-organización queda como evolución pendiente.
- **Purga de expedientes rechazados:** existe el parámetro de retención, pero la tarea programada de purga aún no está implementada.
- **Verificación en producción:** confirmar el funcionamiento de SeaweedFS con autenticación S3 real y ejecutar `verificar_plantilla_legacy` antes de desplegar cambios de carnetización.
- **Asignación de roles operativos:** asignar los roles `CAPTACION`, `PRESUPUESTO` y `DIRECCION_GENERAL` a las personas responsables y validar la matriz de permisos con el área usuaria.
- **Deuda técnica:** evitar duplicar el cálculo de años de servicio (Python vs. posible trigger en base de datos) y mantener la limpieza gradual de advertencias de estilo; el backend no cuenta aún con configuración de `ruff` como puerta de calidad.

---

## Notas de uso institucional

- Este repositorio contiene la versión de trabajo del sistema y su documentación técnica. No incluir archivos `.env`, respaldos, paquetes de datos personales ni credenciales en commits.
- Los datos personales y documentos del personal deben tratarse conforme a la normativa institucional y de protección de datos aplicable.
- Para reportar incidencias o realizar cambios, utilice las ramas de trabajo y los controles descritos en el manual de desarrollo; evite publicar directamente en `main`, `dev` o `qa`.

<p align="center">
  <img src="docs/assets/cintillo-conatel.png" alt="Cintillo institucional de la República Bolivariana de Venezuela" width="100%">
</p>

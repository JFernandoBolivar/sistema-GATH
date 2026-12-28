# GATH — Backend (Django + DRF)

Backend del sistema **GATH — Gestión Administrativa de Talento Humano** de CONATEL.
Implementa la API REST `/api/v1/`, la arquitectura Onion por módulos (`apps/`),
el kernel compartido (`core/`) y las tareas Celery.

## Documentación

- [Manual de Desarrollo](../docs/MANUAL_DESARROLLO.md): arquitectura, diagramas, entorno, API, seguridad, pruebas y despliegue.
- [Manual de Usuario](../docs/MANUAL_USUARIO.md): guía funcional por rol y módulo.
- [Matriz de permisos](../docs/anexos/MATRIZ_PERMISOS.md).
- [API de fe de vida](../docs/anexos/API_FE_DE_VIDA.md).
- [API de censo de vivienda](../docs/anexos/API_ENCUESTAS_AUTOGESTION.md).
- [API de códigos postales](../docs/anexos/API_CODIGOS_POSTALES.md).

## Comandos rápidos

```bash
python -m pytest -q
python manage.py makemigrations --check --dry-run
lint-imports
python manage.py migrate && python manage.py seed_permisos
```

La configuración del entorno está descrita en `BACKEND/.env.example` y en el manual de desarrollo.

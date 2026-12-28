# `infra-fase2/` — Soporte de almacenamiento SeaweedFS

Esta carpeta contiene los archivos de apoyo que **usa el `compose.yml` actual**
para el almacenamiento de archivos del sistema GATH:

| Archivo | Qué es |
|---|---|
| `seaweedfs/s3-entrypoint.sh` | Arranque del gateway `sw_s3`: genera `identities.json` en `/tmp` a partir de `SEAWEEDFS_S3_ACCESS_KEY`, `SEAWEEDFS_S3_SECRET_KEY` y `SEAWEEDFS_S3_BUCKET` de `BACKEND/.env` y falla cerrado si faltan |
| `seaweedfs/identities.app.example.json` | Plantilla de identidad S3 acotada al bucket de la aplicación |
| `.gitignore` | Ignora secretos y archivos generados (`identities.json`, `.env.fase2*`) |

## Reglas de seguridad

- **Ningún servicio de almacenamiento ni el broker publica puertos al host.**
  `sw_volume`, `sw_filer` y RabbitMQ solo son alcanzables por las redes internas
  `storage` y `broker`. El volumen server y el filer no autentican por sí mismos.
- Solo `sw_s3` es alcanzable desde Django, y solo en la red interna `storage`.
- El navegador nunca habla con SeaweedFS: pide los archivos a Django, que
  autoriza y luego hace streaming.
- El archivo `identities.json` se escribe dentro del contenedor al arrancar;
  no se versiona ni queda en el host.

## Puesta en marcha

El compose raíz ya incluye SeaweedFS, RabbitMQ, Redis y Celery. Solo debe
completar las variables S3 en `BACKEND/.env` y levantar el stack:

```bash
# Generar valores aleatorios para las claves si aún no existen
openssl rand -base64 30 | tr -d '/+=\n'

# Completar en BACKEND/.env:
# SEAWEEDFS_S3_ENDPOINT=http://sw-s3:8333
# SEAWEEDFS_S3_ACCESS_KEY=...
# SEAWEEDFS_S3_SECRET_KEY=...
# SEAWEEDFS_S3_BUCKET=gath-storage

docker compose up -d --build
docker compose ps
```

`sw_init` crea los buckets necesarios (`gath-fotos`, `gath-documentos`,
`gath-soportes`, `gath-plantillas`) de forma idempotente. Para una verificación
completa de seguridad, respaldo y operación, consulte el
[Manual de Desarrollo](../docs/MANUAL_DESARROLLO.md).

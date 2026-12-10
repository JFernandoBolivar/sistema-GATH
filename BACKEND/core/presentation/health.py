"""Endpoint de salud para el healthcheck de Docker/compose.

Comprueba dos cosas, sin autenticación y sin exponer versión, entorno ni datos
internos:

1. **Liveness**: el proceso atiende peticiones HTTP.
2. **Readiness**: la caché responde a un `set`/`get` con clave efímera.

La segunda comprobación cierra el punto ciego del incidente del 2026-12-07: con
Redis caído el proceso seguía devolviendo 200, el healthcheck lo daba por sano y
el fallo solo aparecía como HTTP 500 en el login (el throttling de DRF usa la
caché). Si la caché no responde, el endpoint devuelve 503 para que Docker
marque el contenedor como *unhealthy*.
"""
import logging

from django.core.cache import cache
from django.http import JsonResponse

logger = logging.getLogger(__name__)

CLAVE_SONDA = 'health:sonda'


def health(request):
    try:
        cache.set(CLAVE_SONDA, '1', 5)
        if cache.get(CLAVE_SONDA) != '1':
            raise RuntimeError('la caché no devolvió el valor escrito')
    except Exception as exc:  # noqa: BLE001 - cualquier fallo de caché es "no listo"
        # El motivo queda en el log interno; la respuesta no revela infraestructura.
        logger.warning('health.cache_no_disponible: %s', exc)
        return JsonResponse({'status': 'error'}, status=503)

    return JsonResponse({'status': 'ok'})

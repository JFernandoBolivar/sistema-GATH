"""El endpoint de salud exige autenticación, no toca la base de datos y
verifica la caché (readiness) para detectar caídas de Redis."""
from unittest.mock import patch

from django.test import Client


def test_health_responde_200_sin_base_de_datos():
    respuesta = Client().get("/api/v1/health/")

    assert respuesta.status_code == 200
    assert respuesta.json() == {"status": "ok"}


class _CacheCaida:
    """Simula un backend de caché inalcanzable (p. ej. Redis caído)."""

    def set(self, *args, **kwargs):
        raise ConnectionError("no se pudo conectar con redis")

    def get(self, *args, **kwargs):
        raise ConnectionError("no se pudo conectar con redis")


def test_health_responde_503_si_la_cache_no_responde():
    with patch("core.presentation.health.cache", _CacheCaida()):
        respuesta = Client().get("/api/v1/health/")

    assert respuesta.status_code == 503
    assert respuesta.json() == {"status": "error"}

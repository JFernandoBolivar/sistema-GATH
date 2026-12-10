from django.apps import AppConfig


class RegistrosConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.registros'
    verbose_name = 'Borradores de registro de personal'

    def ready(self):
        # Registra la tarea periódica de limpieza en el worker y en beat.
        import apps.registros.infrastructure.tasks  # noqa: F401

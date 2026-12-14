"""Siembra `jubilaciones.avisar_datos_incompletos` (apagado por defecto).

Sin este aviso, la revisión diaria no crea alertas para expedientes sin fecha de
nacimiento, sexo o antecedentes; el panel de Bienestar los sigue mostrando para
que se corrijan. Idempotente y reversible.
"""
from django.db import migrations

CLAVE = 'jubilaciones.avisar_datos_incompletos'


def sembrar(apps, schema_editor):
    ParametroSistema = apps.get_model('configuracion', 'ParametroSistemaModel')
    ParametroSistema.objects.get_or_create(
        clave=CLAVE,
        defaults={
            'etiqueta': 'Avisar también cuando faltan datos',
            'descripcion': (
                'Genera una alerta para los activos sin fecha de nacimiento, sexo o antecedentes '
                'de servicio que impiden evaluar la jubilación. Apagado por defecto para no llenar '
                'la bandeja de Bienestar con expedientes incompletos; el panel los muestra igual.'
            ),
            'grupo': 'jubilaciones',
            'tipo': 'booleano',
            'valor': 'false',
            'valor_min': None,
            'valor_max': None,
        },
    )


def retirar(apps, schema_editor):
    ParametroSistema = apps.get_model('configuracion', 'ParametroSistemaModel')
    ParametroSistema.objects.filter(clave=CLAVE).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('configuracion', '0021_sembrar_parametros_jubilacion'),
    ]

    operations = [
        migrations.RunPython(sembrar, retirar),
    ]

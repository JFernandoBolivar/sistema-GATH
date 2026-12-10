"""Siembra el parámetro de vigencia de los borradores de registro de personal."""
from django.db import migrations


CLAVE = 'plazos.registro_borrador_dias'


def sembrar(apps, schema_editor):
    ParametroSistemaModel = apps.get_model('configuracion', 'ParametroSistemaModel')
    ParametroSistemaModel.objects.get_or_create(
        clave=CLAVE,
        defaults={
            'etiqueta': 'Vigencia del borrador de registro',
            'descripcion': (
                'Días que se conserva un borrador de alta de trabajador activo o pasivo '
                'antes de eliminarse automáticamente. Se borra al finalizar o descartar '
                'el registro.'
            ),
            'grupo': 'plazos',
            'tipo': 'entero',
            'valor': '3',
            'valor_min': 1,
            'valor_max': 30,
        },
    )


def retirar(apps, schema_editor):
    ParametroSistemaModel = apps.get_model('configuracion', 'ParametroSistemaModel')
    ParametroSistemaModel.objects.filter(clave=CLAVE).delete()


class Migration(migrations.Migration):
    dependencies = [
        ('configuracion', '0012_sembrar_vigencia_carnet'),
    ]

    operations = [migrations.RunPython(sembrar, retirar)]

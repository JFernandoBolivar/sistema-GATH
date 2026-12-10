"""Une las dos ramas de migraciones de la bandeja (grupo/atendida).

Ambas ramas ya están aplicadas en la base institucional; esta migración solo
cierra el grafo para que `migrate` no detecte múltiples hojas.
"""

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('notificaciones', '0003_bandeja_compartida'),
        ('notificaciones', '0004_gestion_atendida'),
    ]

    operations = []

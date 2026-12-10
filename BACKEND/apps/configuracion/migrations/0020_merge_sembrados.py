"""Une las dos ramas de siembras de configuración.

`0013_sembrar_borrador_registro` viene de la línea de autogestión y
`0019_sembrar_reingreso_pasivo` de la línea de Captación/Ingreso. Ambas ya
están aplicadas en la base; esta migración solo cierra el grafo.
"""

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('configuracion', '0013_sembrar_borrador_registro'),
        ('configuracion', '0019_sembrar_reingreso_pasivo'),
    ]

    operations = []

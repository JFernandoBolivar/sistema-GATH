# Correos de proceso opt-in: por defecto solo se emite el aviso interno.
# Generado a mano a partir del cambio de defaults en ProcesoActualizacionModel.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('autogestion', '0011_procesoactualizacionmodel_anulado_por_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='procesoactualizacionmodel',
            name='notificar_al_abrir',
            field=models.BooleanField(default=False),
        ),
        migrations.AlterField(
            model_name='procesoactualizacionmodel',
            name='notificar_al_cerrar',
            field=models.BooleanField(default=False),
        ),
        migrations.AlterField(
            model_name='procesoactualizacionmodel',
            name='notificar_prorrogas',
            field=models.BooleanField(default=False),
        ),
        migrations.AlterField(
            model_name='procesoactualizacionmodel',
            name='notificar_recordatorios',
            field=models.BooleanField(default=False),
        ),
    ]

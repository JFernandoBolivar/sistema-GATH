from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('notificaciones', '0003_grupo_bandeja'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.AddField(
                    model_name='notificacionmodel',
                    name='atendida',
                    field=models.BooleanField(default=False),
                ),
                migrations.AddField(
                    model_name='notificacionmodel',
                    name='atendida_por_cedula',
                    field=models.CharField(blank=True, default='', max_length=20),
                ),
                migrations.AddField(
                    model_name='notificacionmodel',
                    name='atendida_por_nombre',
                    field=models.CharField(blank=True, default='', max_length=200),
                ),
                migrations.AddField(
                    model_name='notificacionmodel',
                    name='fecha_atendida',
                    field=models.DateTimeField(blank=True, null=True),
                ),
            ],
            database_operations=[
                migrations.RunSQL(
                    sql=[
                        "ALTER TABLE notificaciones_notificacion "
                        "ADD COLUMN IF NOT EXISTS atendida boolean NOT NULL DEFAULT false;",
                        "ALTER TABLE notificaciones_notificacion "
                        "ADD COLUMN IF NOT EXISTS atendida_por_cedula varchar(20) NOT NULL DEFAULT '';",
                        "ALTER TABLE notificaciones_notificacion "
                        "ADD COLUMN IF NOT EXISTS atendida_por_nombre varchar(200) NOT NULL DEFAULT '';",
                        "ALTER TABLE notificaciones_notificacion "
                        "ADD COLUMN IF NOT EXISTS fecha_atendida timestamptz NULL;",
                    ],
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
        ),
    ]

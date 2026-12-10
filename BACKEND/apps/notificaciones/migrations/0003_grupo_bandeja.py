from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('notificaciones', '0002_modulo_de_la_bandeja'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.AddField(
                    model_name='notificacionmodel',
                    name='grupo',
                    field=models.CharField(default='general', max_length=32),
                ),
            ],
            database_operations=[
                migrations.RunSQL(
                    sql=[
                        "ALTER TABLE notificaciones_notificacion "
                        "ADD COLUMN IF NOT EXISTS grupo varchar(32) NOT NULL DEFAULT 'general';",
                        "ALTER TABLE notificaciones_notificacion ALTER COLUMN grupo SET DEFAULT 'general';",
                    ],
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
        ),
    ]

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('configuracion', '0023_grupo_jubilaciones'),
    ]

    operations = [
        migrations.AddField(
            model_name='configuracionvisualmodel',
            name='textos_web',
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(model_name='configuracionvisualmodel', name='logo_sistema_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='logo_login_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='fondo_login_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='fondo_dashboard_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='favicon_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='modulo_admin_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='modulo_trabajadores_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='modulo_carnetizacion_clave', field=models.CharField(blank=True, max_length=255, null=True)),
        migrations.AddField(model_name='configuracionvisualmodel', name='modulo_autogestion_clave', field=models.CharField(blank=True, max_length=255, null=True)),
    ]

"""Siembra los parámetros del grupo «Jubilaciones» (alertas de Bienestar Social).

Valores por defecto: edad 55/60 y 25 años de servicio para ambos sexos (Decreto 1.440,
sujeto a validación de Consultoría Jurídica), avisos a 12/6/3 meses, cotizaciones no
exigidas y correo apagado. Idempotente: no pisa un valor ya editado; al retroceder se
borran solo estas claves.
"""
from django.db import migrations

CLAVES = (
    'jubilaciones.alertas_habilitadas',
    'jubilaciones.edad_mujer',
    'jubilaciones.edad_hombre',
    'jubilaciones.anios_servicio_mujer',
    'jubilaciones.anios_servicio_hombre',
    'jubilaciones.meses_aviso',
    'jubilaciones.exigir_cotizaciones',
    'jubilaciones.cotizaciones_minimas',
    'jubilaciones.notificar_correo',
)

DEFECTOS = (
    (
        'jubilaciones.alertas_habilitadas', 'Generar alertas de jubilación',
        'Activa la revisión diaria del personal activo y las notificaciones a Bienestar Social '
        'cuando alguien se acerca a cumplir los requisitos de jubilación. Apagado, el panel '
        'sigue consultable pero no se generan avisos nuevos.',
        'booleano', 'true', None, None,
    ),
    (
        'jubilaciones.edad_mujer', 'Edad de jubilación de las mujeres (años)',
        'Edad que debe cumplir una trabajadora para la jubilación ordinaria. Referencia: '
        'Decreto 1.440 (2014). Confirme el valor con Consultoría Jurídica.',
        'entero', '55', 40, 80,
    ),
    (
        'jubilaciones.edad_hombre', 'Edad de jubilación de los hombres (años)',
        'Edad que debe cumplir un trabajador para la jubilación ordinaria. Referencia: '
        'Decreto 1.440 (2014). Confirme el valor con Consultoría Jurídica.',
        'entero', '60', 40, 80,
    ),
    (
        'jubilaciones.anios_servicio_mujer', 'Años de servicio de las mujeres',
        'Años de servicio en la Administración Pública que debe acumular una trabajadora. '
        'El Decreto 1.440 se resume en 25 años para ambos sexos; la ley de 1986 usaba 25/30. '
        'Confirme el valor con Consultoría Jurídica.',
        'entero', '25', 1, 50,
    ),
    (
        'jubilaciones.anios_servicio_hombre', 'Años de servicio de los hombres',
        'Años de servicio en la Administración Pública que debe acumular un trabajador. '
        'El Decreto 1.440 se resume en 25 años para ambos sexos; la ley de 1986 usaba 25/30. '
        'Confirme el valor con Consultoría Jurídica.',
        'entero', '25', 1, 50,
    ),
    (
        'jubilaciones.meses_aviso', 'Meses de anticipación de los avisos',
        'Meses antes de la fecha de elegibilidad en que se avisa a Bienestar Social. '
        'Sepárelos con coma (por ejemplo 12,6,3).',
        'texto', '12,6,3', None, None,
    ),
    (
        'jubilaciones.exigir_cotizaciones', 'Exigir cotizaciones para dar por elegible',
        'Si se activa, la elegibilidad exige además las cotizaciones mínimas. GATH no recibe '
        'las cotizaciones de la Tesorería de Seguridad Social, así que se muestran como '
        '«por verificar» y no bloquean la alerta.',
        'booleano', 'false', None, None,
    ),
    (
        'jubilaciones.cotizaciones_minimas', 'Cotizaciones mínimas',
        'Número de cotizaciones que exige la norma cuando se decide exigirlas. Referencia: '
        '60 cotizaciones en el resumen de la Tesorería de Seguridad Social.',
        'entero', '60', 1, 2000,
    ),
    (
        'jubilaciones.notificar_correo', 'Avisar a Bienestar también por correo',
        'Además del aviso en el sistema, envía un correo a las cuentas de Bienestar Social '
        'cuando se genera una alerta de jubilación.',
        'booleano', 'false', None, None,
    ),
)


def sembrar(apps, schema_editor):
    ParametroSistema = apps.get_model('configuracion', 'ParametroSistemaModel')
    for clave, etiqueta, descripcion, tipo, valor, minimo, maximo in DEFECTOS:
        ParametroSistema.objects.get_or_create(
            clave=clave,
            defaults={
                'etiqueta': etiqueta,
                'descripcion': descripcion,
                'grupo': 'jubilaciones',
                'tipo': tipo,
                'valor': valor,
                'valor_min': minimo,
                'valor_max': maximo,
            },
        )


def retirar(apps, schema_editor):
    ParametroSistema = apps.get_model('configuracion', 'ParametroSistemaModel')
    ParametroSistema.objects.filter(clave__in=CLAVES).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('configuracion', '0020_merge_sembrados'),
    ]

    operations = [
        migrations.RunPython(sembrar, retirar),
    ]

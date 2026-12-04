from django.db import migrations


METODOS_CONTADO = {"efectivo", "transferencia", "qr", "tarjeta"}


def clasificar_ventas_previas(apps, schema_editor):
    Venta = apps.get_model("avicontrol", "Venta")
    PagoVenta = apps.get_model("avicontrol", "PagoVenta")

    for venta in Venta.objects.filter(estado="pendiente").exclude(forma_pago="credito"):
        if PagoVenta.objects.filter(venta=venta).exists():
            continue
        metodo = venta.forma_pago if venta.forma_pago in METODOS_CONTADO else "efectivo"
        PagoVenta.objects.create(
            venta=venta,
            fecha=venta.fecha,
            monto=venta.monto_total,
            metodo=metodo,
        )
        venta.estado = "pagada"
        venta.save(update_fields=["estado"])


class Migration(migrations.Migration):

    dependencies = [
        ("avicontrol", "0027_venta_estado_pagos"),
    ]

    operations = [
        migrations.RunPython(clasificar_ventas_previas, migrations.RunPython.noop),
    ]

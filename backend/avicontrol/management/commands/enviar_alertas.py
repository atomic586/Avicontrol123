from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.utils import timezone
from django.db.models import Sum
from datetime import timedelta

from avicontrol.models import (
    Granja, ReglaNotificacion, Notificacion,
    Produccion, MovimientoAve, Lote,
)

class Command(BaseCommand):
    help = "Envía alertas diarias por email según las reglas configuradas."

    def handle(self, *args, **options):
        hoy = timezone.now().date()
        ayer = hoy - timedelta(days=1)
        granjas = Granja.objects.filter(activo=True)
        total_enviados = 0

        for granja in granjas:
            reglas = ReglaNotificacion.objects.filter(granja=granja, activo=True)
            alertas = []

            for regla in reglas:
                if regla.tipo == "mortalidad_alta":
                    muertes = MovimientoAve.objects.filter(
                        lote__granja=granja, tipo="muerte", fecha=ayer
                    ).aggregate(t=Sum("cantidad"))["t"] or 0
                    total_aves = sum(
                        lote.aves_actuales or 0
                        for lote in Lote.objects.filter(granja=granja)
                    ) or 1
                    porcentaje = (muertes / total_aves) * 100
                    if porcentaje > float(regla.umbral):
                        alertas.append(
                            f"Mortalidad diaria: {porcentaje:.2f}% "
                            f"(umbral: {regla.umbral}%)"
                        )

                elif regla.tipo == "postura_baja":
                    produccion = Produccion.objects.filter(
                        granja=granja, fecha=ayer
                    ).aggregate(t=Sum("total"))["t"] or 0
                    # Lógica simplificada: compara con el promedio de la semana
                    promedio = Produccion.objects.filter(
                        granja=granja, fecha__gte=hoy - timedelta(days=7),
                        fecha__lt=hoy
                    ).aggregate(t=Sum("total"))["t"] or 1
                    promedio = promedio / 7
                    if promedio > 0 and produccion < promedio * (1 - float(regla.umbral) / 100):
                        alertas.append(
                            f"Postura bajó a {produccion} huevos "
                            f"(promedio semanal: {promedio:.0f})"
                        )

            if alertas:
                mensaje = "\n".join(f"- {a}" for a in alertas)
                if "email" in [r.canal for r in reglas]:
                    destinatarios = list(
                        set(d for r in reglas if r.canal == "email" for d in r.destinatarios)
                    )
                    if destinatarios:
                        send_mail(
                            subject=f"[AVICONTROL] Alertas {granja.nombre} - {hoy}",
                            message=f"Alertas detectadas:\n\n{mensaje}",
                            from_email=None,
                            recipient_list=destinatarios,
                            fail_silently=True,
                        )
                        total_enviados += 1

                Notificacion.objects.create(
                    granja=granja, mensaje=mensaje,
                )

        self.stdout.write(
            self.style.SUCCESS(f"Alertas enviadas a {total_enviados} granjas.")
        )
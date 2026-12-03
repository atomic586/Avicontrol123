from django.core.management.base import BaseCommand
from avicontrol.models import PlanSanitario, Insumo

class Command(BaseCommand):
    help = "Migra los planes sanitarios de vacuna a insumo"

    def handle(self, *args, **options):
        planes = PlanSanitario.objects.filter(vacuna__isnull=False, insumo__isnull=True)
        total = 0
        for plan in planes:
            insumo = Insumo.objects.filter(
                granja=plan.lote.granja,
                nombre=plan.vacuna.nombre,
                tipo="vacuna",
            ).first()
            if insumo:
                plan.insumo = insumo
                plan.save(update_fields=["insumo"])
                total += 1
        self.stdout.write(self.style.SUCCESS(f"{total} planes migrados."))
from django.core.management.base import BaseCommand
from avicontrol.models import Vacuna, Insumo, Granja

class Command(BaseCommand):
    help = "Migra las vacunas existentes a Insumos (tipo vacuna)"

    def handle(self, *args, **options):
        granjas = Granja.objects.all()
        if not granjas.exists():
            self.stdout.write(self.style.WARNING("No hay granjas registradas."))
            return

        vacunas = Vacuna.objects.all()
        if not vacunas.exists():
            self.stdout.write(self.style.WARNING("No hay vacunas para migrar."))
            return

        total_creados = 0
        for granja in granjas:
            for vacuna in vacunas:
                insumo, created = Insumo.objects.get_or_create(
                    granja=granja,
                    nombre=vacuna.nombre,
                    tipo="vacuna",
                    defaults={
                        "presentacion": vacuna.dosis_recomendada or "",
                        "precio_unitario": 0,
                        "stock": 0,
                        "stock_minimo": 0,
                    }
                )
                if created:
                    total_creados += 1
                    self.stdout.write(f"Creado: {insumo.nombre} en granja {granja.codigo}")

        self.stdout.write(self.style.SUCCESS(f"Migración completada. {total_creados} insumos creados."))
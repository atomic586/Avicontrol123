"""
Comando de gestión para evaluar reglas de notificación y crear notificaciones.

Uso:
    python manage.py evaluar_notificaciones
    python manage.py evaluar_notificaciones --granja GLP-001
    python manage.py evaluar_notificaciones --dry-run
"""

from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db.models import Sum, Q
from django.utils import timezone

from avicontrol.models import (
    Granja, ReglaNotificacion, Notificacion,
    MovimientoAve, Lote, Produccion,
    Insumo, PlanSanitario, Tratamiento,
)


class Command(BaseCommand):
    help = "Evalúa las reglas de notificación y genera notificaciones."

    def add_arguments(self, parser):
        parser.add_argument(
            "--granja",
            type=str,
            help="Código de granja específico (ej: GLP-001). Si no se indica, evalúa todas.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Solo muestra qué notificaciones se generarían, sin guardarlas.",
        )

    def handle(self, *args, **options):
        granja_codigo = options.get("granja")
        dry_run = options.get("dry_run", False)

        if granja_codigo:
            granjas = Granja.objects.filter(codigo=granja_codigo, activo=True)
        else:
            granjas = Granja.objects.filter(activo=True)

        if not granjas.exists():
            self.stdout.write(self.style.WARNING("No hay granjas activas para evaluar."))
            return

        hoy = timezone.now().date()
        total_generadas = 0

        for granja in granjas:
            self.stdout.write(self.style.MIGRATE_HEADING(f"\n🏢 Evaluando granja: {granja.codigo} - {granja.nombre}"))

            reglas = ReglaNotificacion.objects.filter(granja=granja, activo=True)
            if not reglas.exists():
                self.stdout.write("   (sin reglas activas)")
                continue

            for regla in reglas:
                try:
                    notif = self.evaluar_regla(regla, granja, hoy)
                except Exception as e:
                    self.stdout.write(self.style.ERROR(f"   ❌ Error en regla '{regla.tipo}': {e}"))
                    continue

                if notif:
                    if dry_run:
                        self.stdout.write(
                            self.style.WARNING(f"   🔍 [DRY-RUN] Se generaría: {notif}")
                        )
                    else:
                        # Evitar duplicados del mismo día para la misma regla
                        existe = Notificacion.objects.filter(
                            granja=granja,
                            regla=regla,
                            mensaje=notif,
                            creada_en__date=hoy,
                        ).exists()
                        if existe:
                            self.stdout.write(f"   ⏭️  Ya existía: {regla.tipo}")
                            continue
                        Notificacion.objects.create(
                            granja=granja, regla=regla, mensaje=notif,
                        )
                        self.stdout.write(self.style.SUCCESS(f"   ✅ {regla.tipo}: {notif}"))
                        total_generadas += 1
                else:
                    self.stdout.write(f"   ⚪ {regla.tipo}: sin novedades")

        self.stdout.write("")
        if dry_run:
            self.stdout.write(self.style.WARNING(f"🔍 Modo DRY-RUN. No se guardó nada."))
        else:
            self.stdout.write(self.style.SUCCESS(f"✅ Total de notificaciones generadas: {total_generadas}"))

    def evaluar_regla(self, regla, granja, hoy):
        """Evalúa una regla y devuelve el mensaje de la notificación (o None)."""
        tipo = regla.tipo
        umbral = Decimal(regla.umbral)

        if tipo == "mortalidad_alta":
            return self._evaluar_mortalidad(granja, hoy, umbral)
        elif tipo == "postura_baja":
            return self._evaluar_postura(granja, hoy, umbral)
        elif tipo == "stock_bajo":
            return self._evaluar_stock_bajo(granja, umbral)
        elif tipo == "vacuna_proxima":
            return self._evaluar_vacuna_proxima(granja, hoy, umbral)
        elif tipo == "tratamiento_activo":
            return self._evaluar_tratamiento_activo(granja, hoy)
        return None

    # ------------------------------------------------------------
    # EVALUADORES POR TIPO
    # ------------------------------------------------------------
    def _evaluar_mortalidad(self, granja, hoy, umbral):
        """Mortalidad % diaria sobre las aves actuales."""
        muertes_hoy = MovimientoAve.objects.filter(
            lote__granja=granja, tipo="muerte", fecha=hoy
        ).aggregate(t=Sum("cantidad"))["t"] or 0
        if muertes_hoy == 0:
            return None

        total_aves = sum(
            lote.aves_actuales for lote in Lote.objects.filter(granja=granja).exclude(estado="baja")
        )
        if total_aves == 0:
            return None

        porcentaje = (Decimal(muertes_hoy) / Decimal(total_aves)) * 100
        if porcentaje >= umbral:
            return (
                f"⚠️ Mortalidad alta: {muertes_hoy} muertes hoy "
                f"({porcentaje:.2f}% del total de aves). Umbral: {umbral}%."
            )
        return None

    def _evaluar_postura(self, granja, hoy, umbral):
        """Tasa de postura (Hen-Day) del día."""
        huevos = Produccion.objects.filter(
            granja=granja, fecha=hoy
        ).aggregate(t=Sum("total"))["t"] or 0
        if huevos == 0:
            return None

        total_aves = sum(
            lote.aves_actuales for lote in Lote.objects.filter(granja=granja).exclude(estado="baja")
        )
        if total_aves == 0:
            return None

        tasa = (Decimal(huevos) / Decimal(total_aves)) * 100
        if tasa <= umbral:
            return (
                f"📉 Tasa de postura baja: {tasa:.2f}% "
                f"({huevos} huevos / {total_aves} aves). Umbral: {umbral}%."
            )
        return None

    def _evaluar_stock_bajo(self, granja, umbral):
        """Insumos con stock por debajo del mínimo (el umbral se ignora aquí)."""
        insumos_bajos = [
            i for i in Insumo.objects.filter(granja=granja)
            if i.stock <= i.stock_minimo
        ]
        if not insumos_bajos:
            return None

        nombres = ", ".join(i.nombre for i in insumos_bajos[:3])
        extra = f" y {len(insumos_bajos) - 3} más" if len(insumos_bajos) > 3 else ""
        return f"📦 Stock bajo en {len(insumos_bajos)} insumos: {nombres}{extra}."

    def _evaluar_vacuna_proxima(self, granja, hoy, umbral):
        """Vacunas programadas en los próximos N días (umbral = días)."""
        dias = int(umbral) if umbral > 0 else 3
        limite = hoy + timedelta(days=dias)
        proximas = PlanSanitario.objects.filter(
            lote__granja=granja, aplicada=False,
            fecha_programada__gte=hoy,
            fecha_programada__lte=limite,
        ).select_related("lote", "vacuna")
        if not proximas.exists():
            return None

        primera = proximas.first()
        return (
            f"💉 {proximas.count()} vacuna(s) programada(s) en los próximos {dias} días. "
            f"Próxima: {primera.vacuna.nombre} en lote {primera.lote.codigo} "
            f"({primera.fecha_programada})."
        )

    def _evaluar_tratamiento_activo(self, granja, hoy):
        """Tratamientos con período de retiro activo."""
        activos = Tratamiento.objects.filter(
            lote__granja=granja, completado=False,
        ).select_related("lote", "medicamento")
        bloqueados = []
        for t in activos:
            if t.periodo_retiro_dias > 0 and t.fecha_inicio:
                fecha_limite = t.fecha_inicio + timedelta(days=t.periodo_retiro_dias)
                if hoy <= fecha_limite:
                    bloqueados.append((t, fecha_limite))
        if not bloqueados:
            return None

        t, limite = bloqueados[0]
        return (
            f"🚫 BLOQUEO SANITARIO: {t.medicamento.nombre} en lote {t.lote.codigo}. "
            f"Retiro activo hasta {limite.strftime('%d/%m/%Y')}. "
            f"{len(bloqueados)} lote(s) afectado(s)."
        )
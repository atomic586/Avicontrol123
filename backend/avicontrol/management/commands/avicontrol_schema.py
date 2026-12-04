from pathlib import Path

from django.core.management.base import BaseCommand

from avicontrol.graphql.schema import schema


class Command(BaseCommand):
    help = "Exporta el schema GraphQL a un archivo"

    def add_arguments(self, parser):
        parser.add_argument(
            "--output", default="schema.graphql",
            help="Ruta del archivo de salida",
        )

    def handle(self, *args, **options):
        output = Path(options["output"])
        contenido = str(schema)
        output.write_text(contenido, encoding="utf-8")
        self.stdout.write(self.style.SUCCESS(
            f"Schema exportado a {output} ({len(contenido)} caracteres)"
        ))
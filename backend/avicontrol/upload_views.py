import os
import re
import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .graphql.auth_jwt import usuario_desde_request
from .models import Auditoria, Rol


MAX_IMAGE_SIZE = 5 * 1024 * 1024
IMAGE_FORMATS = {
    ".jpg": ("image/jpeg", "jpeg"),
    ".jpeg": ("image/jpeg", "jpeg"),
    ".png": ("image/png", "png"),
    ".webp": ("image/webp", "webp"),
}
ALLOWED_UPLOAD_ROLES = {
    Rol.SUPERADMIN, Rol.ADMIN_GRANJA, Rol.ENCARGADO_VENTAS,
    Rol.ENCARGADO_PRODUCCION,
}


def _detect_image_format(data: bytes):
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


@csrf_exempt
@require_POST
def subir_imagen(request):
    """Sube imágenes de logo/hero a una ruta limitada a la granja del staff."""
    user = usuario_desde_request(request)
    if not user:
        return JsonResponse({"ok": False, "error": "Autenticación requerida."}, status=401)
    user_roles = set(user.roles.filter(activo=True).values_list("codigo", flat=True))
    if not user_roles.intersection(ALLOWED_UPLOAD_ROLES):
        return JsonResponse({"ok": False, "error": "No tienes permiso para subir imágenes."}, status=403)
    es_superadmin = Rol.SUPERADMIN in user_roles
    if not es_superadmin and not user.granja_id:
        return JsonResponse({"ok": False, "error": "El usuario no tiene una granja asignada."}, status=403)

    archivo = request.FILES.get("archivo")
    if archivo is None:
        return JsonResponse({"ok": False, "error": "No se recibió ningún archivo."}, status=400)
    if archivo.size <= 0 or archivo.size > MAX_IMAGE_SIZE:
        return JsonResponse({"ok": False, "error": "El archivo debe tener entre 1 byte y 5MB."}, status=400)

    extension = Path(os.path.basename(archivo.name or "")).suffix.lower()
    expected = IMAGE_FORMATS.get(extension)
    if not expected:
        return JsonResponse({"ok": False, "error": "Extensión de imagen no permitida."}, status=400)
    tipo_mime, tipo_firma = expected
    if archivo.content_type != tipo_mime:
        return JsonResponse({"ok": False, "error": "El tipo MIME no coincide con la extensión."}, status=400)

    tipo = request.POST.get("tipo", "logo")
    if tipo not in {"logo", "hero"}:
        return JsonResponse({"ok": False, "error": "Tipo de imagen inválido."}, status=400)

    contenido = archivo.read(MAX_IMAGE_SIZE + 1)
    if len(contenido) != archivo.size or len(contenido) > MAX_IMAGE_SIZE:
        return JsonResponse({"ok": False, "error": "Tamaño de archivo inválido."}, status=400)
    if _detect_image_format(contenido) != tipo_firma:
        return JsonResponse({"ok": False, "error": "La firma del archivo no coincide con la imagen declarada."}, status=400)

    granja_dir = "superadmin" if es_superadmin else str(user.granja_id)
    subdir = "logos" if tipo == "logo" else "hero"
    extension_segura = ".jpg" if tipo_firma == "jpeg" else f".{tipo_firma}"
    nombre = f"{uuid.uuid4().hex}{extension_segura}"
    media_root = Path(settings.MEDIA_ROOT).resolve()
    destino = (media_root / "granjas" / granja_dir / subdir / nombre).resolve()
    if not destino.is_relative_to(media_root):
        return JsonResponse({"ok": False, "error": "Ruta de almacenamiento inválida."}, status=400)
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(contenido)

    Auditoria.objects.create(
        granja_id=user.granja_id if user.granja_id else None,
        usuario=user, accion="crear", modelo="ImagenSubida",
        objeto_id=nombre,
        detalle={"tipo": tipo, "formato": tipo_firma, "tamano": len(contenido)},
    )
    ruta_relativa = destino.relative_to(media_root).as_posix()
    return JsonResponse({"ok": True, "url": f"{settings.MEDIA_URL.rstrip('/')}/{ruta_relativa}"})

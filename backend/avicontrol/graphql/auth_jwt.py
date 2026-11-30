"""
Autenticación JWT para GraphQL (Strawberry) en AVICONTROL.
Expone helpers para leer el token del header Authorization.
"""

from typing import Optional, TYPE_CHECKING

from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken
from rest_framework_simplejwt.exceptions import TokenError


if TYPE_CHECKING:
    # Solo para el IDE / mypy, no se ejecuta en runtime
    from avicontrol.models import Usuario
else:
    Usuario = get_user_model()


def generar_tokens(usuario) -> dict:
    """Genera un par (access, refresh) para el usuario dado."""
    refresh = RefreshToken.for_user(usuario)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def usuario_desde_token(token: str) -> Optional["Usuario"]:
    """
    Devuelve el Usuario si el access token es válido; None si no.
    Valida:
      - Token no expirado ni inválido.
      - Usuario activo (is_active + activo custom).
      - Granja asociada activa (si tiene granja).
    """
    UsuarioModel = get_user_model()

    try:
        access = AccessToken(token)
        user_id = access.get("user_id")
    except TokenError:
        return None

    if not user_id:
        return None

    user = (
        UsuarioModel.objects
        .select_related("granja")
        .filter(pk=user_id, is_active=True, activo=True)
        .first()
    )
    if not user:
        return None

    if getattr(user, "granja_id", None) and getattr(user, "granja", None):
        if not user.granja.activo:
            return None

    return user


def usuario_desde_request(request) -> Optional["Usuario"]:
    """Extrae el usuario a partir del header Authorization: Bearer <token>."""
    if request is None:
        return None
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if not header.startswith("Bearer "):
        return None
    token = header.replace("Bearer ", "", 1).strip()
    return usuario_desde_token(token)
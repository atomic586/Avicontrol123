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
    except TokenError as e:
        print(f"[auth_jwt] TokenError: {e}")
        return None

    if not user_id:
        print("[auth_jwt] token sin user_id")
        return None

    user = (
        UsuarioModel.objects
        .select_related("granja")
        .filter(pk=user_id, is_active=True, activo=True)
        .first()
    )
    if not user:
        print(f"[auth_jwt] usuario {user_id} no encontrado/inactivo")
        return None

    if getattr(user, "granja_id", None) and getattr(user, "granja", None):
        if not user.granja.activo:
            print(f"[auth_jwt] granja {user.granja_id} inactiva")
            return None

    return user


def usuario_desde_request(request) -> Optional["Usuario"]:
    """Extrae el usuario a partir del header Authorization: Bearer <token>."""
    if request is None:
        print("[auth_jwt] request=None")
        return None

    header = request.META.get("HTTP_AUTHORIZATION", "")
    cliente_header = request.META.get("HTTP_X_CLIENTE_TOKEN", "")

    # Debug: ver qué headers llegan
    print(f"[auth_jwt] HTTP_AUTHORIZATION='{header[:40]}{'...' if len(header) > 40 else ''}'")
    print(f"[auth_jwt] HTTP_X_CLIENTE_TOKEN='{cliente_header[:40]}{'...' if len(cliente_header) > 40 else ''}'")

    if not header.startswith("Bearer "):
        print("[auth_jwt] → NO hay Bearer en Authorization")
        return None

    token = header.replace("Bearer ", "", 1).strip()
    user = usuario_desde_token(token)
    print(f"[auth_jwt] → usuario={getattr(user, 'username', None)}")
    return user
"""
Helpers para verificar si un módulo está activo en la granja del usuario.
Uso típico en queries/mutations:

    from avicontrol.modulos_helpers import requerir_modulo
    requerir_modulo(info, "sanidad")
"""

import os
from typing import Optional

from strawberry.types import Info

from avicontrol.graphql.auth_jwt import usuario_desde_request

DEBUG_MODULOS = os.getenv("AVICONTROL_DEBUG_MODULOS", "0") == "1"


def _config_de_granja(granja):
    """Devuelve la ConfiguracionGranja de una granja, o None."""
    if not granja:
        return None
    try:
        return granja.configuracion_modulos
    except Exception:
        return None


def _granja_efectiva(usuario):
    """
    Devuelve la granja sobre la que se evalúan los módulos.

    - Usuario con granja → su granja.
    - Usuario sin granja (superadmin u operativo) → primera granja activa.
    - Sin usuario → None.
    """
    if not usuario:
        return None
    if usuario.granja_id:
        return usuario.granja
    # Fallback: primera granja activa del sistema
    from avicontrol.models import Granja
    return Granja.objects.filter(activo=True).order_by("id").first()


def tiene_modulo(info: Info, codigo: str) -> bool:
    """
    True si la granja efectiva del usuario tiene el módulo activo.

    Reglas:
    - Sin autenticación → False.
    - Superadmin → True (acceso total).
    - Usuario con o sin granja → consulta la config de la granja efectiva.
    """
    request = getattr(info.context, "request", None)
    usuario = usuario_desde_request(request) if request else None

    if DEBUG_MODULOS:
        print(f"[modulos] codigo={codigo}")
        print(f"[modulos] usuario={usuario}")
        print(f"[modulos] es_superadmin={getattr(usuario, 'es_superadmin', None)}")
        print(f"[modulos] granja_id={getattr(usuario, 'granja_id', None)}")
        if request:
            auth = request.META.get("HTTP_AUTHORIZATION", "")
            print(f"[modulos] Authorization={auth[:40]}{'...' if len(auth) > 40 else ''}")

    if not usuario:
        return False

    # Superadmin: acceso total
    if usuario.es_superadmin:
        return True

    granja = _granja_efectiva(usuario)
    config = _config_de_granja(granja)
    return bool(config and config.tiene_modulo(codigo))


def requerir_modulo(info: Info, codigo: str) -> None:
    """Lanza ValueError si el módulo no está activo para la granja efectiva."""
    if not tiene_modulo(info, codigo):
        raise ValueError(
            f"El módulo '{codigo}' no está activo para esta granja. "
            f"Actívalo en Configuración → Módulos."
        )
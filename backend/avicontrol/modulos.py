"""
Catálogo central de módulos activables de AVICONTROL.
El backend es la fuente de verdad; el frontend tiene un espejo en config/modulos.js.
"""

MODULOS_DISPONIBLES = {
    # ============================================
    # MÓDULOS SIEMPRE ACTIVOS (obligatorios)
    # ============================================
    "granjas": {
        "nombre": "Granjas",
        "descripcion": "Gestión de granjas, galpones y lotes.",
        "obligatorio": True,
        "default": True,
    },
    "comercializacion": {
        "nombre": "Comercialización",
        "descripcion": "Productos, clientes, pedidos y ventas.",
        "obligatorio": True,
        "default": True,
    },
    "administracion": {
        "nombre": "Administración",
        "descripcion": "Usuarios, reportes y configuración.",
        "obligatorio": True,
        "default": True,
    },

    # ============================================
    # MÓDULOS ACTIVABLES
    # ============================================
    "sanidad": {
        "nombre": "Sanidad + Bioseguridad",
        "descripcion": "Vacunas, tratamientos, limpieza, control de roedores.",
        "obligatorio": True,   # forzado por superadmin (SENASAG)
        "default": True,
    },
    "aves": {
        "nombre": "Aves + Trazabilidad",
        "descripcion": "Peso, incubación, venta de aves, costo por lote.",
        "obligatorio": False,
        "default": True,
    },
    "abono": {
        "nombre": "Abono (Gallinaza)",
        "descripcion": "Gestión de gallinaza.",
        "obligatorio": False,
        "default": True,
    },
    "ambiente": {
        "nombre": "Bioseguridad y Ambiente",
        "descripcion": "Temperatura, humedad y consumo de agua por galpón.",
        "obligatorio": False,
        "default": False,  # Desactivado por defecto (granjas pequeñas no lo usan)
    },
    "reportes_avanzados": {
        "nombre": "Reportes Avanzados",
        "descripcion": "Filtros, exportación PDF/Excel, KPIs.",
        "obligatorio": False,
        "default": True,
    },
    "notificaciones": {
        "nombre": "Notificaciones",
        "descripcion": "Email/WhatsApp automáticos.",
        "obligatorio": False,
        "default": True,
    },
    "precios_dinamicos": {
        "nombre": "Precios Dinámicos",
        "descripcion": "Tarifas por cliente, temporada, volumen.",
        "obligatorio": False,
        "default": False,
    },
    "portal_publico": {
        "nombre": "Portal Público",
        "descripcion": "Tienda en línea para clientes.",
        "obligatorio": False,
        "default": False,
    },
    "fabricacion_alimento": {
        "nombre": "Fabricación de Alimento",
        "descripcion": "Fórmulas y materias primas para alimento propio.",
        "obligatorio": False,
        "default": False,  # Desactivado por defecto (solo granjas que fabrican)
    },
    "faenado": {
        "nombre": "Faenado",
        "descripcion": "Registro de faena y peso de canal.",
        "obligatorio": False,
        "default": False,
    },
    "pos": {
        "nombre": "Tienda Física (POS)",
        "descripcion": "Punto de venta rápido.",
        "obligatorio": False,
        "default": False,
    },
    "reparto": {
        "nombre": "Reparto a Domicilio",
        "descripcion": "Rutas y seguimiento de entregas.",
        "obligatorio": False,
        "default": False,
    },
    "pwa_offline": {
        "nombre": "PWA Offline",
        "descripcion": "App instalable que funciona sin internet.",
        "obligatorio": False,
        "default": False,
    },
}

# Estos módulos se activan automáticamente en cualquier granja
MODULOS_SIEMPRE_ACTIVOS = {"granjas", "comercializacion", "administracion"}

MODULOS_DEFAULT = [
    codigo for codigo, meta in MODULOS_DISPONIBLES.items() if meta["default"]
]

MODULOS_OBLIGATORIOS = {
    codigo for codigo, meta in MODULOS_DISPONIBLES.items() if meta["obligatorio"]
}


def normalizar_modulos(codigos):
    """Valida, deduplica y fuerza los módulos obligatorios y siempre activos."""
    if codigos is None:
        return list(MODULOS_DEFAULT)
    
    # Filtrar solo los que existen en el catálogo
    codigos = [c for c in codigos if c in MODULOS_DISPONIBLES]
    
    # Forzar obligatorios
    for obligatorio in MODULOS_OBLIGATORIOS:
        if obligatorio not in codigos:
            codigos.append(obligatorio)
    
    # Forzar siempre activos
    for siempre in MODULOS_SIEMPRE_ACTIVOS:
        if siempre not in codigos:
            codigos.append(siempre)
    
    # Orden estable según catálogo
    return [c for c in MODULOS_DISPONIBLES if c in codigos]
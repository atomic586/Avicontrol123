"""
Django settings for AVICONTROL project.
Sistema de Gestión Avícola - configuración principal.
"""

from pathlib import Path
from datetime import timedelta
import os
from dotenv import load_dotenv
from corsheaders.defaults import default_headers

# Cargar variables del archivo .env sin reemplazar valores del entorno del proceso.
load_dotenv(override=False)

# Ruta base del proyecto
BASE_DIR = Path(__file__).resolve().parent.parent


# ============================================
# SEGURIDAD
# ============================================
def _env_bool(nombre: str, default: str = "False") -> bool:
    return os.getenv(nombre, default).strip().lower() in {"1", "true", "yes", "on"}


DEBUG = _env_bool("DEBUG", "False")
SECRET_KEY = os.getenv("SECRET_KEY", "").strip()
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError("SECRET_KEY es obligatorio cuando DEBUG=False.")
    SECRET_KEY = "dev-only-avicontrol-insecure-key-change-me"

ALLOWED_HOSTS = [host.strip() for host in os.getenv(
    "ALLOWED_HOSTS", "127.0.0.1,localhost"
).split(",") if host.strip()]
if not DEBUG and "*" in ALLOWED_HOSTS:
    raise RuntimeError("ALLOWED_HOSTS no puede contener '*' cuando DEBUG=False.")

# Permite servir la app en HTTP durante desarrollo local; en producción sigue
# forzando HTTPS salvo que el despliegue lo configure explícitamente.
SECURE_SSL_REDIRECT = _env_bool("SECURE_SSL_REDIRECT", "False" if DEBUG else "True")
SESSION_COOKIE_SECURE = not DEBUG and _env_bool("SESSION_COOKIE_SECURE", "True")
CSRF_COOKIE_SECURE = not DEBUG and _env_bool("CSRF_COOKIE_SECURE", "True")
SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "31536000")) if not DEBUG else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG and _env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", "True")
X_FRAME_OPTIONS = "DENY"
_proxy_ssl_header = os.getenv("SECURE_PROXY_SSL_HEADER", "").strip()
if not DEBUG and _proxy_ssl_header:
    header, separator, value = _proxy_ssl_header.partition(",")
    if not separator or not header.strip() or not value.strip():
        raise RuntimeError("SECURE_PROXY_SSL_HEADER debe tener formato 'HTTP_HEADER,valor'.")
    SECURE_PROXY_SSL_HEADER = (header.strip(), value.strip())


# ============================================
# APLICACIONES
# ============================================
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    # Terceros
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "strawberry_django",

    # Propias
    "avicontrol",
]


# ============================================
# MIDDLEWARE
# ============================================
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# ============================================
# BASE DE DATOS (PostgreSQL)
# ============================================
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("DB_NAME", "avicontrol_db"),
        "USER": os.getenv("DB_USER", "avicontrol_user"),
        "PASSWORD": os.getenv("DB_PASSWORD", ""),
        "HOST": os.getenv("DB_HOST", "127.0.0.1"),
        "PORT": os.getenv("DB_PORT", "5432"),
        "OPTIONS": {
            "options": "-c client_encoding=utf8",
        },
    }
}


# ============================================
# VALIDACIÓN DE CONTRASEÑAS
# ============================================
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# ============================================
# INTERNACIONALIZACIÓN
# ============================================
LANGUAGE_CODE = "es-bo"
TIME_ZONE = "America/La_Paz"
USE_I18N = True
USE_TZ = True


# ============================================
# ARCHIVOS ESTÁTICOS Y MEDIA
# ============================================
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# --- LÍMITE DE SUBIDA DE ARCHIVOS (5MB) ---
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # 5 MB
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # 5 MB


# ============================================
# CLAVE PRIMARIA POR DEFECTO
# ============================================
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ============================================
# MODELO DE USUARIO PERSONALIZADO
# ============================================
AUTH_USER_MODEL = "avicontrol.Usuario"


# ============================================
# PERSONALIZACIÓN DEL ADMIN (AVICONTROL)
# ============================================
ADMIN_SITE_HEADER = "AVICONTROL - Administración"
ADMIN_SITE_TITLE = "AVICONTROL Admin"
ADMIN_INDEX_TITLE = "Panel de Gestión Avícola"


# ============================================
# CORS (para el frontend en :5173)
# ============================================
_origenes = {
    origen.strip()
    for origen in os.getenv(
        "FRONTEND_URLS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origen.strip()
}
_frontend_unico = os.getenv("FRONTEND_URL")
if _frontend_unico:
    _origenes.add(_frontend_unico.strip())

CORS_ALLOWED_ORIGINS = sorted(_origenes)
CORS_ALLOW_CREDENTIALS = _env_bool("CORS_ALLOW_CREDENTIALS", "True")
if "*" in CORS_ALLOWED_ORIGINS and CORS_ALLOW_CREDENTIALS:
    raise RuntimeError("CORS_ALLOWED_ORIGINS no admite '*' con credenciales.")
CORS_ALLOW_HEADERS = [*default_headers, "x-cliente-token"]

CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS


# ============================================
# DJANGO REST FRAMEWORK + JWT
# ============================================
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
}

JWT_ACCESS_MIN = int(os.getenv("JWT_ACCESS_LIFETIME_MINUTES", "60"))
JWT_REFRESH_DAYS = int(os.getenv("JWT_REFRESH_LIFETIME_DAYS", "7"))

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=JWT_ACCESS_MIN),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=JWT_REFRESH_DAYS),
    "SIGNING_KEY": os.getenv("JWT_SECRET", SECRET_KEY),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# En desarrollo el código de activación aparece en la consola de Django.
# En producción se puede configurar SMTP mediante variables de entorno.
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend" if DEBUG
    else "django.core.mail.backends.smtp.EmailBackend",
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = _env_bool("EMAIL_USE_TLS", "True")
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "AVICONTROL <no-reply@avicontrol.local>")


# ============================================
# TESTING: usar SQLite si DJANGO_TESTING=1
# ============================================
if os.environ.get("DJANGO_TESTING") == "1":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }
    print("[DEBUG settings] >>> Usando SQLite en memoria para tests <<<")
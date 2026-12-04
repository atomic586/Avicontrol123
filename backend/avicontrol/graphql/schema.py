"""
Schema GraphQL de AVICONTROL.
FASE 0: módulos activables. FASE 1: sanidad. FASE 2: aves/trazabilidad.
FASE 4: recibos. FASE 5: notificaciones. FASE 8: ambiente.
"""

import re
import secrets
from typing import Optional, List
from datetime import date, timedelta, time
from decimal import Decimal
from uuid import uuid4

import strawberry
import strawberry_django
from strawberry.types import Info
from strawberry.file_uploads.scalars import Upload
from strawberry.scalars import JSON

from django.contrib.auth.hashers import check_password, make_password
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.mail import send_mail
from django.core.validators import URLValidator, validate_email
from django.db import transaction
from django.db.models import Sum, Count, Q, F, ProtectedError
from django.utils import timezone


from rest_framework_simplejwt.tokens import AccessToken, RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from avicontrol.models import (
    Usuario, Cliente, ClienteActivacion, Granja, Galpon, Lote,
    Produccion, Producto, Insumo, Pedido, DetallePedido, Venta,
    GeneracionAbono, ConfiguracionTienda,
    Proveedor, Compra, DetalleCompra, Almacen, MovimientoStock,
    Rol, Auditoria, MovimientoAve,
    ConsumoInsumo, MedicamentoEnAlimento, TarifaProducto,
    ConfiguracionGranja, DetalleCompra,
    Vacuna, PlanSanitario, Tratamiento, LimpiezaGalpon, ControlRoedores,
    RegistroPeso, Incubacion, VentaAve, CostoLote,
    Recibo, PagoVenta, ReglaNotificacion, Notificacion, RegistroAmbiente, RegistroFaena, MateriaPrima, FormulaAlimento, IngredienteFormula, ProduccionAlimento, RutaReparto, ParadaRuta,
)
from avicontrol.gallinaza_models import (
    ProductoGallinaza, EntradaGallinaza, VentaGallinaza,
    DetalleVentaGallinaza, PagoGallinaza, MovimientoGallinaza,
)
from avicontrol.gallinaza_services import registrar_entrada, registrar_venta, registrar_pago
from avicontrol.modulos import MODULOS_DEFAULT
from avicontrol.modulos_helpers import requerir_modulo

from .types import (
    UsuarioType, ClienteType, GranjaType, GalponType, LoteType,
    ProduccionType, ProductoType, InsumoType, PedidoType,
    DetallePedidoType, VentaType, GeneracionAbonoType,
    ClienteBasicoType, ProductoBasicoType,
    DetallePedidoCompletoType, PedidoCompletoType, VentaCompletaType,
    ConfiguracionTiendaType, RolType,
    ProveedorType, CompraCompletaType, DetalleCompraType,
    MovimientoAveType, MovimientoStockType, ConsumoInsumoType, MedicamentoEnAlimentoType,
    TarifaProductoType, ConfiguracionGranjaType,
    ProductoGallinazaType, EntradaGallinazaType, VentaGallinazaType,
    DetalleVentaGallinazaType, PagoGallinazaType, MovimientoGallinazaType,
    VacunaType, PlanSanitarioType, TratamientoType,
    LimpiezaGalponType, ControlRoedoresType, AlertaSanitariaType,
    RegistroPesoType, IncubacionType, VentaAveType, CostoLoteType,
    ReciboType, ReglaNotificacionType, NotificacionType, RegistroAmbienteType,
    RegistroFaenaType, MateriaPrimaType, IngredienteFormulaType,
    RutaRepartoType, ParadaRutaType,
    FormulaAlimentoType, ProduccionAlimentoType, AuditoriaType,
    CompraResumenType, DetalleCompraProveedorType, ProveedorDetalleType,
    InventarioItemType, InsumoStockBajoType, InsumoPorVencerType,
    SaldoVentaType, ConteoNotificacionesType,
    ProduccionDiariaType, MortalidadDiariaType,
    ResumenInventarioType,
    # Reportes avanzados
    ReporteVentasType, ReporteComprasType, ReporteInventarioType,
    TopProductoType, TopClienteType, FormaPagoResumenType,
    VentaDiaType, VentaGranjaType,
    TopInsumoCompraType, TopProductoCompraType, TopProveedorType, CompraDiaType,
    InventarioPorTipoType, ItemBajoStockType, ItemPorVencerType,
    PagoVentaType,
)
from .types import PagoVentaType
from .auth_jwt import generar_tokens, usuario_desde_request


# ============================================================
# AUXILIARES
# ============================================================

@strawberry.type
class ConteoNotificacionesType:
    granja_id: Optional[strawberry.ID]
    granja_nombre: Optional[str]
    total: int
    no_leidas: int


@strawberry.type
class AuditoriaResultadoType:
    total: int
    items: List[AuditoriaType]


@strawberry.type
class EventoSanitarioType:
    id: str
    fecha: date
    tipo: str
    descripcion: str
    lote_codigo: str


@strawberry.type
class InsumoStockType:
    id: strawberry.ID
    nombre: str
    tipo: str
    stock: float
    stock_minimo: float
    stock_bajo: bool
    precio_unitario: float

@strawberry.input
class DetalleInput:
    producto_id: strawberry.ID
    cantidad: int


@strawberry.input
class PagoVentaInput:
    monto: Decimal
    metodo: str


@strawberry.type
class SaldoVentaType:
    venta_id: strawberry.ID
    monto_total: Decimal
    monto_pagado: Decimal
    saldo: Decimal


@strawberry.input
class LineaAbonoPedidoInput:
    producto_id: strawberry.ID
    unidad_vendida: str
    cantidad: Decimal


@strawberry.input
class DetalleCompraInput:
    insumo_id: Optional[strawberry.ID] = None
    producto_id: Optional[strawberry.ID] = None
    cantidad: Decimal
    precio_unitario: Decimal

@strawberry.input
class IngredienteFormulaInput:
    materia_prima_id: strawberry.ID
    porcentaje: Decimal

@strawberry.input
class ParadaRutaInput:
    pedido_id: strawberry.ID
    orden: int = 0
    hora_estimada: Optional[time] = None


@strawberry.type
class LoginPayload:
    access: str
    refresh: str
    usuario: UsuarioType


@strawberry.type
class LoginClientePayload:
    access: str
    refresh: str
    cliente: ClienteType


@strawberry.type
class PedidoClientePayload:
    pedido_huevos: Optional[PedidoCompletoType]
    pedido_abono: Optional[VentaGallinazaType]
    total: Decimal


@strawberry.type
class ResumenTrazabilidadLoteType:
    lote_id: strawberry.ID
    lote_codigo: str
    aves_actuales: int
    peso_promedio_g: Decimal
    total_consumo_kg: Decimal
    conversion_alimenticia: Decimal
    costo_total_lote: Decimal
    costo_por_ave: Decimal
    ventas_aves_total: int
    ingresos_aves: Decimal
    margen_lote: Decimal


@strawberry.type
class EstadisticasGranjaType:
    total_galpones: int
    total_lotes: int
    total_usuarios: int
    total_clientes: int
    produccion_mes_huevos: int
    ingresos_mes: Decimal


@strawberry.type
class DashboardType:
    total_clientes: int
    pedidos_hoy: int
    pedidos_semana: int
    pedidos_mes: int
    ingresos_totales: Decimal
    producto_mas_vendido: str
    # DetallePedido.cantidad admite fracciones (DecimalField), así que GraphQL
    # debe exponer este agregado como Decimal y no como Int.
    producto_mas_vendido_cantidad: Decimal
    abono_generado_mes_kg: Decimal
    abono_vendido_mes_kg: Decimal
    insumos_stock_bajo: List[InsumoType]
    insumos_por_vencer: List[InsumoType]


# ============================================================
# HELPERS
# ============================================================
def _granja_por_defecto(info: Optional[Info] = None) -> Granja:
    """
    Devuelve la granja del usuario autenticado.

    - Usuario con granja asignada → su granja.
    - Superadmin SIN granja → primera granja activa del sistema (fallback).
    - Sin autenticación o sin granja → error.

    El superadmin es global y opera sobre la primera granja activa por
    defecto. Para operar sobre otra granja, debe enviar `granja_id`
    explícito en las mutaciones/consultas que lo soportan.
    """
    request = getattr(info.context, "request", None) if info else None
    usuario = usuario_desde_request(request) if request else None

    if usuario and usuario.granja_id:
        return usuario.granja

    if usuario and usuario.es_superadmin:
        granja = Granja.objects.filter(activo=True).order_by("id").first()
        if not granja:
            raise ValueError(
                "No hay granjas activas en el sistema. "
                "Crea una granja antes de operar."
            )
        return granja

    raise ValueError(
        "No autenticado o sin granja asignada. "
        "Inicia sesión con un usuario asociado a una granja."
    )

def _granja_para_escritura(
    info: Info, granja_id: Optional[strawberry.ID] = None
) -> Granja:
    """
    Resuelve la granja para operaciones de ESCRITURA.

    - Si `granja_id` viene explícito → validar acceso y devolver.
    - Si no viene → granja del usuario (o error si es superadmin sin granja).
    """
    if granja_id:
        requerir_acceso_granja(info, granja_id)
        granja = Granja.objects.filter(pk=granja_id).first()
        if not granja:
            raise ValueError("Granja no encontrada.")
        return granja
    return _granja_por_defecto(info)


def _granja_de_galpon(galpon_id) -> tuple:
    galpon = Galpon.objects.select_related("granja").filter(pk=galpon_id).first()
    if not galpon:
        raise ValueError("Galpón no encontrado.")
    return galpon.granja, galpon


def _tokens_cliente(cliente) -> dict:
    refresh = RefreshToken()
    refresh["cliente_id"] = cliente.id
    refresh["tipo"] = "cliente"
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def _token_de_request(request) -> str:
    if request is None:
        return ""
    propio = request.META.get("HTTP_X_CLIENTE_TOKEN", "")
    if propio.startswith("Bearer "):
        return propio.replace("Bearer ", "", 1).strip()
    general = request.META.get("HTTP_AUTHORIZATION", "")
    if general.startswith("Bearer "):
        return general.replace("Bearer ", "", 1).strip()
    return ""


def _cliente_desde_request(request) -> Optional[Cliente]:
    try:
        access = AccessToken(_token_de_request(request))
    except TokenError:
        return None
    cliente_id = access.get("cliente_id")
    if not cliente_id:
        return None
    return Cliente.objects.filter(
        pk=cliente_id, activo=True, puede_loguearse=True
    ).first()


def requerir_superadmin(info: Info) -> Usuario:
    user = usuario_desde_request(info.context.request)
    if not user or not user.es_superadmin:
        raise ValueError("Solo el superadministrador puede realizar esta acción.")
    return user


def requerir_rol(info: Info, roles_permitidos: list) -> Usuario:
    user = usuario_desde_request(info.context.request)
    if not user:
        raise ValueError("No autenticado.")
    roles_usuario = [r.codigo for r in user.roles.all()]
    if not any(rol in roles_usuario for rol in roles_permitidos):
        raise ValueError(
            f"No tienes permiso para esta acción. "
            f"Roles permitidos: {', '.join(roles_permitidos)}."
        )
    return user


def requerir_acceso_granja(info: Info, granja_id) -> Usuario:
    user = usuario_desde_request(info.context.request)
    if not user:
        raise ValueError("No autenticado.")
    if user.es_superadmin:
        return user
    if user.granja_id and str(user.granja_id) == str(granja_id):
        return user
    raise ValueError("No tienes permiso para ver esta granja.")


def _verificar_modulo(info: Info, codigo: str) -> None:
    try:
        usuario = usuario_desde_request(info.context.request)
    except Exception:
        usuario = None

    if usuario and usuario.es_superadmin:
        return

    if usuario is None:
        return  # falla abierta

    requerir_modulo(info, codigo)

def _precio_producto_vigente(producto: Producto, fecha: date) -> Decimal:
    tarifa = TarifaProducto.objects.filter(
        producto=producto, granja=producto.granja, activo=True, fecha_inicio__lte=fecha,
    ).filter(
        Q(fecha_fin__isnull=True) | Q(fecha_fin__gte=fecha)
    ).order_by("-fecha_inicio").first()
    return tarifa.precio if tarifa else producto.precio_unitario


def _descontar_stock_pedido(pedido: Pedido, detalles=None) -> None:
    """Descuenta stock bajo lock y registra salida para cada producto vendido."""
    detalles = list(detalles if detalles is not None else pedido.detalles.all())
    almacen = Almacen.objects.select_for_update().filter(
        granja=pedido.granja, activo=True
    ).order_by("id").first()
    if almacen is None:
        almacen = Almacen.objects.create(granja=pedido.granja, nombre="Principal")

    for detalle in detalles:
        producto = Producto.objects.select_for_update().get(
            pk=detalle.producto_id, granja=pedido.granja
        )
        if detalle.cantidad <= 0:
            raise ValueError("La cantidad de cada producto debe ser mayor que cero.")
        if producto.stock < detalle.cantidad:
            raise ValueError(
                f"Stock insuficiente para '{producto.nombre}'. "
                f"Disponible: {producto.stock}, solicitado: {detalle.cantidad}."
            )
        Producto.objects.filter(pk=producto.pk).update(stock=F("stock") - detalle.cantidad)
        MovimientoStock.objects.create(
            granja=pedido.granja, almacen=almacen, producto=producto,
            tipo="salida", motivo="venta", cantidad=detalle.cantidad,
            referencia=f"Pedido #{pedido.pk}",
        )


def _almacen_para(granja) -> Almacen:
    almacen = Almacen.objects.filter(granja=granja, activo=True).order_by("id").first()
    if almacen is None:
        almacen = Almacen.objects.create(granja=granja, nombre="Principal")
    return almacen


def _registrar_movimiento_stock(
    granja, tipo: str, motivo: str, cantidad, *,
    producto=None, insumo=None, referencia: str = "",
) -> MovimientoStock:
    return MovimientoStock.objects.create(
        granja=granja, almacen=_almacen_para(granja),
        producto=producto, insumo=insumo,
        tipo=tipo, motivo=motivo, cantidad=cantidad,
        referencia=(referencia or "")[:100],
    )

def _registrar_consumo_insumo(
    *, granja, lote, insumo, fecha, cantidad,
    observaciones: str = "", referencia: str = "",
    recalcular_costo: bool = True,
) -> ConsumoInsumo:
    """
    Registra un ConsumoInsumo y descuenta stock del insumo.

    - Valida stock suficiente.
    - Crea MovimientoStock (salida / consumo).
    - Recalcula CostoLote del lote (si recalcular_costo=True).

    Uso: desde crear_consumo_insumo, crear_tratamiento, aplicar_plan_sanitario.
    """
    from decimal import Decimal as D

    cantidad = D(str(cantidad))
    if cantidad <= 0:
        raise ValueError("La cantidad consumida debe ser mayor que cero.")

    # Lock del insumo para evitar sobreventa
    insumo_locked = Insumo.objects.select_for_update().get(pk=insumo.pk)
    if insumo_locked.stock < cantidad:
        raise ValueError(
            f"Stock insuficiente de '{insumo_locked.nombre}'. "
            f"Disponible: {insumo_locked.stock}, solicitado: {cantidad}."
        )

    # 1) Crear ConsumoInsumo
    consumo = ConsumoInsumo.objects.create(
        granja=granja, lote=lote, insumo=insumo_locked,
        fecha=fecha, cantidad=cantidad,
        observaciones=(observaciones or "").strip(),
    )

    # 2) Descontar stock
    Insumo.objects.filter(pk=insumo_locked.pk).update(
        stock=F("stock") - cantidad
    )

    # 3) Movimiento de stock
    _registrar_movimiento_stock(
        granja=granja, tipo="salida", motivo="consumo",
        cantidad=cantidad, insumo=insumo_locked,
        referencia=(referencia or f"Consumo #{consumo.pk}")[:100],
    )

    # 4) Recalcular costo del lote
    if recalcular_costo:
        try:
            CostoLote.recalcular_para_lote(lote)
        except Exception:
            pass  # no romper la operación principal

    return consumo


def _auditar(
    info: Optional[Info] = None, *, accion: str, modelo: str,
    objeto_id="", detalle=None, granja=None, usuario=None, usuario_texto=None,
) -> None:
    """Registra una acción en la auditoría sin romper la operación principal."""
    if usuario is None and info is not None:
        try:
            usuario = usuario_desde_request(info.context.request)
        except Exception:
            usuario = None
    if granja is None and usuario is not None:
        granja = getattr(usuario, "granja", None)
    texto = usuario_texto or getattr(usuario, "username", "") or "sistema"
    try:
        Auditoria.objects.create(
            granja=granja, usuario=usuario, usuario_texto=str(texto)[:100],
            accion=accion, modelo=str(modelo)[:60],
            objeto_id=str(objeto_id or "")[:40], detalle=detalle or {},
        )
    except Exception:
        pass


def _nombre_vacuna(plan) -> str:
    """
    Devuelve el nombre de la vacuna de un PlanSanitario.
    Prioriza `insumo` (modelo nuevo), luego `vacuna` (legacy), luego genérico.
    """
    if plan.insumo:
        return plan.insumo.nombre
    if plan.vacuna:
        return plan.vacuna.nombre
    return "Vacuna sin nombre"


def _digitos(valor: str) -> str:
    return re.sub(r"\D", "", valor or "")

def _verificar_bloqueo_sanitario(pedido: Pedido, fecha: date) -> None:
    """
    Lanza ValueError si algún producto tipo 'huevo' del pedido está en
    periodo de retiro sanitario.
    """
    detalles = list(pedido.detalles.select_related("producto"))
    if not any(d.producto.tipo == "huevo" for d in detalles):
        return

    hace_30_dias = fecha - timedelta(days=30)
    consumos = ConsumoInsumo.objects.filter(
        granja=pedido.granja, fecha__gte=hace_30_dias,
    ).select_related("insumo", "lote")

    for consumo in consumos:
        meds = MedicamentoEnAlimento.objects.filter(
            alimento=consumo.insumo, fecha_inicio__lte=fecha,
        ).filter(
            Q(fecha_fin__isnull=True) | Q(fecha_fin__gte=consumo.fecha)
        ).select_related("medicamento")

        for med in meds:
            if med.periodo_retiro_dias > 0:
                fecha_limite = consumo.fecha + timedelta(days=med.periodo_retiro_dias)
                if fecha <= fecha_limite:
                    dias_restantes = (fecha_limite - fecha).days
                    raise ValueError(
                        f"BLOQUEO SANITARIO: El lote '{consumo.lote.codigo}' consumió "
                        f"alimento con '{med.medicamento.nombre}'. Faltan "
                        f"{dias_restantes} días de retiro. No puedes vender hasta "
                        f"{fecha_limite.strftime('%d/%m/%Y')}."
                    )


MAX_IMAGEN_HERO_BYTES = 5 * 1024 * 1024
FORMATOS_IMAGEN_HERO = (
    ("image/jpeg", b"\xff\xd8\xff", "jpg"),
    ("image/png", b"\x89PNG\r\n\x1a\n", "png"),
    ("image/webp", b"RIFF", "webp"),
)


def _preparar_imagen(archivo, prefijo: str) -> ContentFile:
    if not hasattr(archivo, "read"):
        raise ValueError("El archivo enviado no es una imagen válida.")
    try:
        archivo.seek(0)
    except Exception:
        pass
    contenido = archivo.read(MAX_IMAGEN_HERO_BYTES + 1)
    if not contenido:
        raise ValueError("El archivo de imagen está vacío.")
    if len(contenido) > MAX_IMAGEN_HERO_BYTES:
        raise ValueError("La imagen no debe superar los 5 MB.")
    tipo = getattr(archivo, "content_type", "") or ""
    cabecera = contenido[:16]
    formato = None
    for mime, firma, extension in FORMATOS_IMAGEN_HERO:
        if not cabecera.startswith(firma):
            continue
        if extension == "webp" and cabecera[8:12] != b"WEBP":
            continue
        tipos_aceptados = {mime, "image/jpg"} if extension == "jpg" else {mime}
        if not tipo or tipo in tipos_aceptados:
            formato = extension
            break
    if formato is None:
        raise ValueError("Formato no admitido. Usa una imagen JPG, PNG o WebP.")
    return ContentFile(contenido, name=f"{prefijo}-{uuid4().hex}.{formato}")


def _preparar_imagen_hero(archivo) -> ContentFile:
    return _preparar_imagen(archivo, "hero")


def _validar_url_imagen_hero(valor: str) -> Optional[str]:
    valor = (valor or "").strip()
    if not valor:
        return None
    try:
        URLValidator(schemes=["http", "https"])(valor)
    except ValidationError:
        raise ValueError("La URL de la imagen debe comenzar con http:// o https://.")
    if len(valor) > 200:
        raise ValueError("La URL de la imagen no puede superar los 200 caracteres.")
    return valor


# ============================================================
# QUERY
# ============================================================
@strawberry.type
class Query:

    # ---- STOCK / KARDEX ----
    @strawberry.field
    def movimientos_stock(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        tipo: Optional[str] = None,
        motivo: Optional[str] = None,
        producto_id: Optional[strawberry.ID] = None,
        insumo_id: Optional[strawberry.ID] = None,
        desde: Optional[date] = None,
        hasta: Optional[date] = None,
    ) -> List[MovimientoStockType]:
        requerir_rol(
            info,
            ["superadmin", "admin_granja", "encargado_almacen", "encargado_produccion"],
        )
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        qs = MovimientoStock.objects.filter(granja=granja).select_related(
            "producto", "insumo", "almacen"
        )
        if tipo:
            qs = qs.filter(tipo=tipo)
        if motivo:
            qs = qs.filter(motivo=motivo)
        if producto_id:
            qs = qs.filter(producto_id=producto_id)
        if insumo_id:
            qs = qs.filter(insumo_id=insumo_id)
        if desde:
            qs = qs.filter(creado_en__date__gte=desde)
        if hasta:
            qs = qs.filter(creado_en__date__lte=hasta)
        return list(qs[:500])

    # ---- AUDITORÍA ----
    @strawberry.field
    def auditoria(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        usuario_id: Optional[strawberry.ID] = None,
        modelo: Optional[str] = None,
        accion: Optional[str] = None,
        busqueda: Optional[str] = None,
        desde: Optional[date] = None,
        hasta: Optional[date] = None,
        limite: int = 50,
        offset: int = 0,
    ) -> AuditoriaResultadoType:
        user = requerir_rol(info, ["superadmin", "admin_granja"])
        qs = Auditoria.objects.select_related("granja", "usuario").all()
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            qs = qs.filter(granja_id=granja_id)
        elif not user.es_superadmin:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            qs = qs.filter(granja_id=user.granja_id)
        if usuario_id:
            qs = qs.filter(usuario_id=usuario_id)
        if modelo:
            qs = qs.filter(modelo__iexact=modelo.strip())
        if accion:
            qs = qs.filter(accion=accion.strip())
        if busqueda:
            termino = busqueda.strip()
            qs = qs.filter(
                Q(usuario_texto__icontains=termino)
                | Q(modelo__icontains=termino)
                | Q(objeto_id__icontains=termino)
            )
        if desde:
            qs = qs.filter(creado_en__date__gte=desde)
        if hasta:
            qs = qs.filter(creado_en__date__lte=hasta)
        limite = max(1, min(int(limite or 50), 200))
        offset = max(0, int(offset or 0))
        total = qs.count()
        items = list(qs.order_by("-creado_en", "-id")[offset:offset + limite])
        return AuditoriaResultadoType(total=total, items=items)

    # ---- MÓDULOS ----
    @strawberry.field
    def modulos_activos(self, info: Info) -> List[str]:
        granja = _granja_por_defecto(info)
        config = getattr(granja, "configuracion_modulos", None)
        return list(config.modulos_activos) if config else []

    @strawberry.field
    def configuracion_granja(self, info: Info) -> ConfiguracionGranjaType:
        granja = _granja_por_defecto(info)
        config, _ = ConfiguracionGranja.objects.get_or_create(
            granja=granja, defaults={"modulos_activos": list(MODULOS_DEFAULT)},
        )
        return config

    # ---- ROLES ----
    @strawberry.field
    def roles(self, info: Info) -> List[RolType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        return list(Rol.objects.filter(activo=True))

        # ---- SESIÓN ACTUAL ----
    @strawberry.field
    def me(self, info: Info) -> Optional[UsuarioType]:
        """Devuelve el usuario autenticado (o null si no hay sesión)."""
        return usuario_desde_request(info.context.request)

    # ---- USUARIOS ----
    @strawberry.field
    def usuarios(self, info: Info) -> List[UsuarioType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        if user.es_superadmin:
            return list(Usuario.objects.all())
        if user.es_admin_granja and user.granja_id:
            return list(Usuario.objects.filter(granja_id=user.granja_id))
        raise ValueError("No tienes permiso para ver usuarios.")

    @strawberry.field
    def usuario(self, info: Info, id: strawberry.ID) -> Optional[UsuarioType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        if user.es_superadmin:
            return Usuario.objects.filter(pk=id).first()
        if user.es_admin_granja and user.granja_id:
            return Usuario.objects.filter(pk=id, granja_id=user.granja_id).first()
        raise ValueError("No tienes permiso para ver usuarios.")

   # ---- CLIENTES ----
    @strawberry.field
    def clientes(
        self, info: Info,
        busqueda: Optional[str] = None,
        granja_id: Optional[strawberry.ID] = None,  # 👈 NUEVO ARGUMENTO
        incluir_inactivos: bool = False,
    ) -> List[ClienteType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        
        qs = Cliente.objects.filter(granja=granja)
        if not incluir_inactivos:
            qs = qs.filter(activo=True)
        if busqueda:
            qs = qs.filter(
                Q(nombres__icontains=busqueda) |
                Q(apellidos__icontains=busqueda) |
                Q(dni__icontains=busqueda) |
                Q(telefono__icontains=busqueda)
            )
        return list(qs)


    @strawberry.field
    def cliente(self, info: Info, id: strawberry.ID) -> Optional[ClienteType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        return Cliente.objects.filter(pk=id, granja=granja).first()
    # ---- GRANJAS ----
    @strawberry.field
    def granjas(self, info: Info) -> List[GranjaType]:
        requerir_superadmin(info)
        return list(Granja.objects.all())

    @strawberry.field
    def granjas_publicas(self, info: Info) -> List[GranjaType]:
        """Listado público de granjas activas (para el portal del cliente)."""
        return list(Granja.objects.filter(activo=True).order_by("id"))

    @strawberry.field
    def granja_actual(self, info: Info) -> GranjaType:
        return _granja_por_defecto(info)

    @strawberry.field
    def granja(self, info: Info, id: strawberry.ID) -> Optional[GranjaType]:
        requerir_acceso_granja(info, id)
        return Granja.objects.filter(pk=id).first()

    @strawberry.field
    def estadisticas_granja(self, info: Info, id: strawberry.ID) -> EstadisticasGranjaType:
        requerir_acceso_granja(info, id)
        granja = Granja.objects.filter(pk=id).first()
        if not granja:
            raise ValueError("Granja no encontrada.")
        hoy = timezone.now().date()
        inicio_mes = hoy.replace(day=1)
        return EstadisticasGranjaType(
            total_galpones=Galpon.objects.filter(granja=granja, activo=True).count(),
            total_lotes=Lote.objects.filter(granja=granja).exclude(estado="baja").count(),
            total_usuarios=Usuario.objects.filter(granja=granja).count(),
            total_clientes=Cliente.objects.filter(granja=granja).count(),
            produccion_mes_huevos=Produccion.objects.filter(
                granja=granja, fecha__gte=inicio_mes, fecha__lte=hoy
            ).aggregate(t=Sum("total"))["t"] or 0,
            ingresos_mes=Venta.objects.filter(
                granja=granja, fecha__gte=inicio_mes, fecha__lte=hoy
            ).aggregate(t=Sum("monto_total"))["t"] or Decimal("0"),
        )

    @strawberry.field
    def galpones_granja(self, info: Info, id: strawberry.ID) -> List[GalponType]:
        requerir_acceso_granja(info, id)
        return list(Galpon.objects.filter(granja_id=id))

    @strawberry.field
    def usuarios_granja(self, info: Info, id: strawberry.ID) -> List[UsuarioType]:
        requerir_acceso_granja(info, id)
        return list(Usuario.objects.filter(granja_id=id))

    # ---- DASHBOARD SUPERADMIN ----
    @strawberry.field
    def lotes_granja(
        self, info: Info, granja_id: strawberry.ID,
        busqueda: Optional[str] = None,
        galpon_id: Optional[strawberry.ID] = None,
        etapa: Optional[str] = None,
    ) -> List[LoteType]:
        requerir_superadmin(info)
        qs = Lote.objects.filter(granja_id=granja_id).exclude(estado="baja")
        if busqueda:
            qs = qs.filter(Q(codigo__icontains=busqueda) | Q(raza__icontains=busqueda))
        if galpon_id:
            qs = qs.filter(galpon_id=galpon_id)
        if etapa:
            qs = qs.filter(etapa=etapa)
        return list(qs.select_related("galpon").order_by("-fecha_ingreso"))

    @strawberry.field
    def lotes_galpon(
        self, info: Info, galpon_id: strawberry.ID,
        estado: Optional[str] = None,
    ) -> List[LoteType]:
        """Lotes de un galpón específico (pertenece a la granja del usuario)."""
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_sanidad"])
        user = usuario_desde_request(info.context.request)
        galpon = Galpon.objects.filter(pk=galpon_id).first()
        if not galpon or (not user.es_superadmin and user.granja_id != galpon.granja_id):
            raise ValueError("Galpón no encontrado en tu granja.")

        qs = Lote.objects.filter(galpon=galpon).select_related("galpon")
        if estado:
            qs = qs.filter(estado=estado)
        return list(qs.order_by("-fecha_ingreso"))

    @strawberry.field
    def ventas_recientes_granja(
        self, info: Info, granja_id: strawberry.ID, limit: int = 20
    ) -> List[VentaCompletaType]:
        requerir_superadmin(info)
        return list(
            Venta.objects.filter(granja_id=granja_id)
            .select_related("pedido__cliente")
            .prefetch_related("pedido__detalles__producto")
            .order_by("-fecha")[:limit]
        )

    @strawberry.field
    def produccion_diaria_granja(
        self, info: Info, granja_id: Optional[strawberry.ID] = None,
        dias: int = 30, todas_granjas: bool = False,
    ) -> List[ProduccionDiariaType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        qs = Produccion.objects.all()
        if user.es_superadmin:
            if granja_id:
                granja = Granja.objects.filter(pk=granja_id).first()
                if not granja:
                    raise ValueError("Granja no encontrada.")
                qs = qs.filter(granja=granja)
            elif not todas_granjas:
                granja = _granja_por_defecto(info)
                qs = qs.filter(granja=granja)
        else:
            if not user.granja_id:
                raise ValueError("El usuario no tiene una granja asignada.")
            if granja_id and str(user.granja_id) != str(granja_id):
                raise ValueError("No tienes acceso a esa granja.")
            qs = qs.filter(granja_id=user.granja_id)
        hoy = timezone.now().date()
        desde = hoy - timedelta(days=dias)
        resultado = (
            qs.filter(fecha__gte=desde, fecha__lte=hoy)
            .values("fecha")
            .annotate(
                total=Sum("total"),
                primera=Sum("huevos_primera"),
                segunda=Sum("huevos_segunda"),
                tercera=Sum("huevos_tercera"),
                descartados=Sum("huevos_descartados"),
            )
            .order_by("fecha")
        )
        return [
            ProduccionDiariaType(
                fecha=r["fecha"], total=r["total"] or 0,
                primera=r["primera"] or 0, segunda=r["segunda"] or 0,
                tercera=r["tercera"] or 0, descartados=r["descartados"] or 0,
            )
            for r in resultado
        ]

   
    @strawberry.field
    def galpones(
        self, info: Info, granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> List[GalponType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # 1) Filtro explícito por granja: validar acceso y devolver
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            return list(Galpon.objects.filter(granja_id=granja_id))

        # 2) Superadmin pidiendo "todas las granjas"
        if user.es_superadmin and todas_granjas:
            return list(Galpon.objects.all())

        # 3) Caso por defecto: granja del usuario
        granja = _granja_por_defecto(info)
        return list(Galpon.objects.filter(granja=granja))
    
    @strawberry.field
    def galpon(self, info: Info, id: strawberry.ID) -> Optional[GalponType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        galpon = Galpon.objects.filter(pk=id).first()
        if not galpon:
            return None
        if not user.es_superadmin and user.granja_id != galpon.granja_id:
            return None
        return galpon

    # ---- LOTES ----
    @strawberry.field
    def lotes(
        self, info: Info, estado: Optional[str] = None,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> List[LoteType]:
        user = usuario_desde_request(info.context.request)
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            qs = Lote.objects.filter(granja_id=granja_id)
        elif user and user.es_superadmin and todas_granjas:
            qs = Lote.objects.all()
        else:
            granja = _granja_por_defecto(info)
            qs = Lote.objects.filter(granja=granja)
        if estado:
            qs = qs.filter(estado=estado)
        return list(qs)

    @strawberry.field
    def lote(self, info: Info, id: strawberry.ID) -> Optional[LoteType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        lote = Lote.objects.select_related("granja", "galpon").filter(pk=id).first()
        if lote:
            requerir_acceso_granja(info, lote.granja_id)
        return lote

    @strawberry.field
    def movimientos_aves_lote(
        self, info: Info, lote_id: strawberry.ID
    ) -> List[MovimientoAveType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        lote = Lote.objects.select_related("granja").filter(pk=lote_id).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        requerir_acceso_granja(info, lote.granja_id)
        return list(MovimientoAve.objects.filter(lote=lote).order_by("-fecha", "-id"))

    @strawberry.field
    def lotes_con_aves(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        galpon_id: Optional[strawberry.ID] = None,
        etapa: Optional[str] = None,
        todas_granjas: bool = False,
    ) -> List[LoteType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        
        # Si viene granja_id, usarla; si no, la del usuario
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
            requerir_acceso_granja(info, granja_id)
        elif todas_granjas and usuario_desde_request(info.context.request).es_superadmin:
            granja = None
        else:
            granja = _granja_por_defecto(info)
        
        qs = Lote.objects.all() if granja is None else Lote.objects.filter(granja=granja)
        qs = qs.exclude(estado="baja").select_related("galpon")
        
        if galpon_id:
            qs = qs.filter(galpon_id=galpon_id)
        if etapa:
            qs = qs.filter(etapa=etapa)
        
        return list(qs)

    # ---- CONSUMOS ----
    @strawberry.field
    def consumos_lote(self, info: Info, lote_id: strawberry.ID) -> List[ConsumoInsumoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        lote = Lote.objects.select_related("granja").filter(pk=lote_id).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        requerir_acceso_granja(info, lote.granja_id)
        return list(ConsumoInsumo.objects.filter(lote=lote).order_by("-fecha"))

    @strawberry.field
    def consumos_granja(
        self, info: Info, lote_id: Optional[strawberry.ID] = None
    ) -> List[ConsumoInsumoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        qs = ConsumoInsumo.objects.filter(granja=granja)
        if lote_id:
            qs = qs.filter(lote_id=lote_id)
        return list(qs.order_by("-fecha"))

    @strawberry.field
    def medicamentos_alimento(
        self, info: Info, alimento_id: Optional[strawberry.ID] = None
    ) -> List[MedicamentoEnAlimentoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        qs = MedicamentoEnAlimento.objects.filter(granja=granja)
        if alimento_id:
            qs = qs.filter(alimento_id=alimento_id)
        return list(qs.order_by("-fecha_inicio"))

    # ---- PRODUCCIONES ----
    @strawberry.field
    def producciones(
        self, info: Info,
        lote_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        granja_id: Optional[strawberry.ID] = None,
    ) -> List[ProduccionType]:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if granja_id:
            requerir_acceso_granja(info, granja_id)
            qs = Produccion.objects.filter(granja_id=granja_id)
        elif user.es_superadmin:
            qs = Produccion.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            qs = Produccion.objects.filter(granja_id=user.granja_id)

        if lote_id:
            qs = qs.filter(lote_id=lote_id)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs)

    # ---- PRODUCTOS ----
    @strawberry.field
    def productos(
        self, info: Info,
        solo_activos: bool = False,
        granja_id: Optional[strawberry.ID] = None,
    ) -> List[ProductoType]:
        user = usuario_desde_request(info.context.request)
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id, activo=True).first()
            if not granja:
                raise ValueError("Granja no encontrada o inactiva.")
            if user:
                requerir_acceso_granja(info, granja.pk)
        else:
            granja = _granja_por_defecto(info)
        qs = Producto.objects.filter(granja=granja)
        # Sin acceso a la granja (p. ej. portal público) solo se exponen activos.
        tiene_acceso = bool(
            user and (user.es_superadmin or str(user.granja_id) == str(granja.pk))
        )
        if solo_activos or not tiene_acceso:
            qs = qs.filter(activo=True)
        return list(qs)

    @strawberry.field
    def producto(self, info: Info, id: strawberry.ID) -> Optional[ProductoType]:
        user = usuario_desde_request(info.context.request)
        producto = Producto.objects.select_related("granja").filter(pk=id).first()
        if not producto:
            return None
        if user and (user.es_superadmin or str(user.granja_id) == str(producto.granja_id)):
            return producto
        if user:
            # Un staff autenticado no debe utilizar el acceso público para cruzar granjas.
            return None
        # Visitantes: solo producto activo de una granja activa (catálogo público).
        if producto.activo and producto.granja.activo:
            return producto
        return None

    # ---- TARIFAS ----
    @strawberry.field
    def tarifas_producto(
        self, info: Info, producto_id: strawberry.ID
    ) -> List[TarifaProductoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        return list(
            TarifaProducto.objects.filter(producto_id=producto_id, granja=granja)
            .order_by("-fecha_inicio")
        )

    # ---- INSUMOS ----
    @strawberry.field
    def insumos(self, info: Info, tipo: Optional[str] = None) -> List[InsumoType]:
        granja = _granja_por_defecto(info)
        qs = Insumo.objects.filter(granja=granja)
        if tipo:
            qs = qs.filter(tipo=tipo)
        return list(qs)

    @strawberry.field
    def insumos_stock_bajo(self, info: Info) -> List[InsumoType]:
        granja = _granja_por_defecto(info)
        return [i for i in Insumo.objects.filter(granja=granja) if i.stock_bajo]

    @strawberry.field
    def insumos_por_vencer(self, info: Info, dias: int = 30) -> List[InsumoType]:
        granja = _granja_por_defecto(info)
        hoy = timezone.now().date()
        limite = hoy + timedelta(days=dias)
        return list(
            Insumo.objects.filter(
                granja=granja,
                fecha_vencimiento__isnull=False,
                fecha_vencimiento__gte=hoy,
                fecha_vencimiento__lte=limite,
            )
        )

    # ---- ABONO ----
    @strawberry.field
    def generaciones_abono(
        self, info: Info,
        estado: Optional[str] = None,
        granja_id: Optional[strawberry.ID] = None,
        galpon_id: Optional[strawberry.ID] = None,
    ) -> List[GeneracionAbonoType]:
        # Si viene granja_id, usarla; si no, la del usuario
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
            requerir_acceso_granja(info, granja_id)
        else:
            granja = _granja_por_defecto(info)

        qs = GeneracionAbono.objects.filter(granja=granja)

        if estado:
            qs = qs.filter(estado=estado)
        if galpon_id:
            qs = qs.filter(galpon_id=galpon_id)

        return list(qs.select_related("galpon").order_by("-fecha", "-id"))

    # ---- PROVEEDORES / COMPRAS ----
        # ---- PROVEEDORES / COMPRAS ----
    @strawberry.field
    def proveedores(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        busqueda: Optional[str] = None,
        solo_activos: bool = False,
        incluir_inactivos: bool = True,
        todas_granjas: bool = False,
        limite: int = 200,
    ) -> List[ProveedorType]:
        """
        Lista de proveedores con filtros.

        - `granja_id`: filtra por granja (solo superadmin)
        - `busqueda`: busca por nombre, contacto, teléfono, email (contains)
        - `solo_activos`: si True, solo activos
        - `incluir_inactivos`: si False, excluye inactivos
        - `todas_granjas`: solo superadmin
        - `limite`: máximo resultados (default 200)
        """
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_almacen", "encargado_ventas",
        ])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # ---- Resolver granjas ----
        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            if granja_id and str(granja_id) != str(user.granja_id):
                raise ValueError("No tienes acceso a esa granja.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        # ---- Query base ----
        qs = (
            Proveedor.objects
            .filter(granja__in=granjas)
            .select_related("granja")
            .prefetch_related("insumos_que_provee", "productos_que_provee")
        )

        # ---- Filtros ----
        if solo_activos:
            qs = qs.filter(activo=True)
        elif not incluir_inactivos:
            qs = qs.filter(activo=True)

        if busqueda:
            t = busqueda.strip()
            qs = qs.filter(
                Q(nombre__icontains=t)
                | Q(contacto__icontains=t)
                | Q(telefono__icontains=t)
                | Q(email__icontains=t)
            )

        return list(qs.order_by("nombre")[:limite])
    @strawberry.field
    def proveedor_detalle(
        self, info: Info, id: strawberry.ID
    ) -> Optional[ProveedorDetalleType]:
        """
        Detalle completo de un proveedor:
        - Datos del proveedor
        - Historial de compras (con items)
        - Artículos comprados (agrupados por insumo/producto)
        - Totales y saldos
        """
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_almacen", "encargado_ventas",
        ])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # ---- Resolver proveedor ----
        if user.es_superadmin:
            proveedor = Proveedor.objects.select_related("granja").filter(pk=id).first()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            proveedor = Proveedor.objects.select_related("granja").filter(
                pk=id, granja_id=user.granja_id
            ).first()

        if not proveedor:
            return None

        from django.db.models import Sum, Count, F, DecimalField
        from django.db.models.functions import Coalesce

        # ---- Historial de compras (resumen) ----
        compras_qs = proveedor.compras.order_by("-fecha", "-id")
        compras = [
            CompraResumenType(
                id=str(c.pk),
                fecha=c.fecha,
                numero_factura=c.numero_factura or "",
                estado=c.estado,
                total=c.total,
                items=c.detalles.count(),
            )
            for c in compras_qs[:100]
        ]

        # ---- Artículos comprados (agrupados) ----
        # Agrupa por insumo y por producto por separado.
        articulos: List[DetalleCompraProveedorType] = []

        # Insumos
        insumos_agg = (
            DetalleCompra.objects
            .filter(compra__proveedor=proveedor, insumo__isnull=False)
            .values("insumo_id", "insumo__nombre", "insumo__tipo")
            .annotate(
                cantidad_total=Coalesce(
                    Sum("cantidad"), Decimal("0"), output_field=DecimalField()
                ),
                total_gastado=Coalesce(
                    Sum(F("cantidad") * F("precio_unitario")),
                    Decimal("0"),
                    output_field=DecimalField(),
                ),
                cantidad_compras=Count("id"),
                ultima_fecha=Sum("compra__fecha"),  # placeholder, se reemplaza abajo
            )
            .order_by("-total_gastado")
        )

        for row in insumos_agg:
            # Calcular precio promedio y última fecha
            total_gastado = row["total_gastado"] or Decimal("0")
            cantidad_total = row["cantidad_total"] or Decimal("0")
            precio_promedio = (
                (total_gastado / cantidad_total).quantize(Decimal("0.01"))
                if cantidad_total > 0 else Decimal("0")
            )
            ultima = (
                DetalleCompra.objects
                .filter(
                    compra__proveedor=proveedor,
                    insumo_id=row["insumo_id"],
                )
                .order_by("-compra__fecha")
                .values_list("compra__fecha", flat=True)
                .first()
            )
            articulos.append(DetalleCompraProveedorType(
                insumo_id=str(row["insumo_id"]),
                producto_id=None,
                nombre=row["insumo__nombre"],
                tipo="insumo",
                cantidad_total=cantidad_total,
                total_gastado=total_gastado,
                precio_promedio=precio_promedio,
                ultima_compra_fecha=ultima,
                cantidad_compras=row["cantidad_compras"],
            ))

        # Productos
        productos_agg = (
            DetalleCompra.objects
            .filter(compra__proveedor=proveedor, producto__isnull=False)
            .values("producto_id", "producto__nombre", "producto__tipo")
            .annotate(
                cantidad_total=Coalesce(
                    Sum("cantidad"), Decimal("0"), output_field=DecimalField()
                ),
                total_gastado=Coalesce(
                    Sum(F("cantidad") * F("precio_unitario")),
                    Decimal("0"),
                    output_field=DecimalField(),
                ),
                cantidad_compras=Count("id"),
            )
            .order_by("-total_gastado")
        )

        for row in productos_agg:
            total_gastado = row["total_gastado"] or Decimal("0")
            cantidad_total = row["cantidad_total"] or Decimal("0")
            precio_promedio = (
                (total_gastado / cantidad_total).quantize(Decimal("0.01"))
                if cantidad_total > 0 else Decimal("0")
            )
            ultima = (
                DetalleCompra.objects
                .filter(
                    compra__proveedor=proveedor,
                    producto_id=row["producto_id"],
                )
                .order_by("-compra__fecha")
                .values_list("compra__fecha", flat=True)
                .first()
            )
            articulos.append(DetalleCompraProveedorType(
                insumo_id=None,
                producto_id=str(row["producto_id"]),
                nombre=row["producto__nombre"],
                tipo="producto",
                cantidad_total=cantidad_total,
                total_gastado=total_gastado,
                precio_promedio=precio_promedio,
                ultima_compra_fecha=ultima,
                cantidad_compras=row["cantidad_compras"],
            ))

        # ---- Totales ----
        total_compras = (
            proveedor.compras.aggregate(
                t=Coalesce(Sum("total"), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
        )
        saldo_pendiente = (
            proveedor.compras.filter(estado="pendiente").aggregate(
                t=Coalesce(Sum("total"), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
        )
        cantidad_compras = proveedor.compras.count()
        ultima_fecha = compras_qs.values_list("fecha", flat=True).first()
        primera_fecha = compras_qs.order_by("fecha").values_list("fecha", flat=True).first()

        return ProveedorDetalleType(
            proveedor=proveedor,
            compras=compras,
            articulos=articulos,
            total_compras=total_compras,
            cantidad_compras=cantidad_compras,
            saldo_pendiente=saldo_pendiente,
            ultima_compra_fecha=ultima_fecha,
            primera_compra_fecha=primera_fecha,
        )

    @strawberry.field
    def compras(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        proveedor_id: Optional[strawberry.ID] = None,
        estado: Optional[str] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        busqueda: Optional[str] = None,
        todas_granjas: bool = False,
        limite: int = 200,
    ) -> List[CompraCompletaType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        qs = (
            Compra.objects
            .filter(granja__in=granjas)
            .select_related("granja", "proveedor")
            .prefetch_related("detalles__insumo", "detalles__producto")
        )

        if proveedor_id:
            qs = qs.filter(proveedor_id=proveedor_id)
        if estado:
            qs = qs.filter(estado=estado)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        if busqueda:
            t = busqueda.strip()
            qs = qs.filter(
                Q(numero_factura__icontains=t)
                | Q(proveedor__nombre__icontains=t)
            )

        return list(qs.order_by("-fecha", "-id")[:limite])
    # ---- PEDIDOS ----
    @strawberry.field
    def pedidos(
        self, info: Info,
        estado: Optional[str] = None,
        fecha: Optional[date] = None,
        cliente_id: Optional[strawberry.ID] = None,
        granja_id: Optional[strawberry.ID] = None,  # 👈 NUEVO ARGUMENTO
    ) -> List[PedidoCompletoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        
        # Si viene granja_id, validar acceso y usarla
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        
        qs = Pedido.objects.filter(granja=granja).select_related("cliente").prefetch_related("detalles__producto")
        
        if estado:
            qs = qs.filter(estado=estado)
        if fecha:
            qs = qs.filter(fecha_pedido=fecha)
        if cliente_id:
            qs = qs.filter(cliente_id=cliente_id)
        
        return list(qs)
    # ---- VENTAS ----
    @strawberry.field
    def ventas(
        self, info: Info,
        cliente_id: Optional[strawberry.ID] = None,
        granja_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
    ) -> List[VentaCompletaType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        
        qs = Venta.objects.filter(granja=granja).select_related("pedido__cliente")
        if cliente_id:
            qs = qs.filter(pedido__cliente_id=cliente_id)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs.order_by("-fecha", "-id"))

    @strawberry.field
    def saldo_venta(self, info: Info, venta_id: strawberry.ID) -> SaldoVentaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        venta = Venta.objects.filter(pk=venta_id, granja=granja).first()
        if not venta:
            raise ValueError("Venta no encontrada.")
        if venta.estado == "anulada":
            raise ValueError("La venta está anulada y no tiene saldo cobrable.")
        pagado = PagoVenta.objects.filter(venta=venta).aggregate(total=Sum("monto"))["total"] or Decimal("0")
        return SaldoVentaType(
            venta_id=venta.pk, monto_total=venta.monto_total,
            monto_pagado=pagado, saldo=max(venta.monto_total - pagado, Decimal("0")),
        )

    @strawberry.field
    def pagos_venta(self, info: Info, venta_id: strawberry.ID) -> List["PagoVentaType"]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        if not Venta.objects.filter(pk=venta_id, granja=granja).exists():
            raise ValueError("Venta no encontrada.")
        return [
            PagoVentaType(id=p.pk, fecha=p.fecha, monto=p.monto, metodo=p.metodo)
            for p in PagoVenta.objects.filter(venta_id=venta_id).order_by("fecha", "id")
        ]

    @strawberry.field
    def historial_cliente(
        self, info: Info, cliente_id: strawberry.ID
    ) -> List[PedidoCompletoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        return list(
            Pedido.objects.filter(cliente_id=cliente_id, granja=granja)
            .select_related("cliente")
            .prefetch_related("detalles__producto")
            .order_by("-fecha_pedido")
        )

    @strawberry.field
    def mis_pedidos(self, info: Info) -> List[PedidoCompletoType]:
        cliente = _cliente_desde_request(info.context.request)
        if not cliente:
            raise ValueError("Sesión de cliente no válida o expirada.")
        return list(
            Pedido.objects.filter(cliente=cliente)
            .select_related("cliente")
            .prefetch_related("detalles__producto")
            .order_by("-fecha_pedido", "-id")
        )

    @strawberry.field
    def mis_ventas_abono(self, info: Info) -> List[VentaGallinazaType]:
        cliente = _cliente_desde_request(info.context.request)
        if not cliente:
            raise ValueError("Sesión de cliente no válida o expirada.")
        return list(
            VentaGallinaza.objects.filter(cliente=cliente)
            .select_related("cliente")
            .prefetch_related("detalles__producto", "pagos")
            .order_by("-fecha", "-id")
        )

    @strawberry.field
    def recibos(
        self, info: Info,
        tipo: Optional[str] = None,
        forma_pago: Optional[str] = None,
        granja_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        cliente_o_proveedor: Optional[str] = None,
        nit: Optional[str] = None,
        producto: Optional[str] = None,
        lote_codigo: Optional[str] = None,
        todas_granjas: bool = False,
        limite: int = 200,
    ) -> List[ReciboType]:
        """
        Lista de recibos con filtros globales.

        - `tipo`: "venta" | "compra"
        - `forma_pago`: "efectivo" | "transferencia" | "qr" | "tarjeta" | "credito"
        - `granja_id`: filtra por granja (solo superadmin)
        - `fecha_desde` / `fecha_hasta`: rango de fechas
        - `cliente_o_proveedor`: búsqueda por nombre (contains)
        - `nit`: búsqueda por NIT (contains)
        - `producto`: busca en el JSON `detalle` por nombre de producto
        - `lote_codigo`: busca en el JSON `detalle` por código de lote
        - `todas_granjas`: solo superadmin; ignora `granja_id` y devuelve todo
        - `limite`: máximo de resultados (default 200)
        """
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_ventas", "encargado_almacen",
        ])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # ---- Resolver granjas a consultar ----
        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            if granja_id and str(granja_id) != str(user.granja_id):
                raise ValueError("No tienes acceso a esa granja.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        # ---- Query base ----
        qs = Recibo.objects.filter(granja__in=granjas).select_related("granja")

        # ---- Filtros escalares ----
        if tipo:
            qs = qs.filter(tipo=tipo)
        if forma_pago:
            qs = qs.filter(forma_pago=forma_pago)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        if cliente_o_proveedor:
            qs = qs.filter(cliente_o_proveedor__icontains=cliente_o_proveedor.strip())
        if nit:
            qs = qs.filter(nit__icontains=nit.strip())

        # ---- Filtros sobre el JSON `detalle` (producto / lote) ----
        necesita_filtro_json = bool(producto or lote_codigo)
        if necesita_filtro_json:
            resultados = []
            for recibo in qs.order_by("-fecha", "-id")[:limite * 2]:
                detalle = recibo.detalle or []
                if not isinstance(detalle, list):
                    continue
                match = False
                for d in detalle:
                    if not isinstance(d, dict):
                        continue
                    if producto and producto.lower() in str(d.get("producto", "")).lower():
                        match = True
                        break
                    if lote_codigo and lote_codigo.lower() in str(d.get("lote", "")).lower():
                        match = True
                        break
                if match:
                    resultados.append(recibo)
                    if len(resultados) >= limite:
                        break
            return resultados

        return list(qs.order_by("-fecha", "-id")[:limite])

        return list(qs.order_by("-fecha", "-id")[:limite])
    # ---- DASHBOARD ----
    @strawberry.field
    def dashboard(
        self, info: Info, granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> DashboardType:
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
            requerir_acceso_granja(info, granja_id)
            granjas = Granja.objects.filter(pk=granja.pk)
        elif user.es_superadmin and todas_granjas:
            granjas = Granja.objects.all()
        else:
            granja = _granja_por_defecto(info)
            granjas = Granja.objects.filter(pk=granja.pk)
        hoy = timezone.now().date()
        inicio_semana = hoy - timedelta(days=hoy.weekday())
        inicio_mes = hoy.replace(day=1)

        total_clientes = Cliente.objects.filter(granja__in=granjas).count()
        pedidos_hoy = Pedido.objects.filter(granja__in=granjas, fecha_pedido=hoy).count()
        pedidos_semana = Pedido.objects.filter(
            granja__in=granjas, fecha_pedido__gte=inicio_semana
        ).count()
        pedidos_mes = Pedido.objects.filter(
            granja__in=granjas, fecha_pedido__gte=inicio_mes
        ).count()
        ingresos_totales = Venta.objects.filter(granja__in=granjas).aggregate(
            t=Sum("monto_total")
        )["t"] or Decimal("0")

        top = (
            DetallePedido.objects
            .filter(pedido__granja__in=granjas, pedido__estado="entregado")
            .values("producto__nombre")
            .annotate(total=Sum("cantidad"))
            .order_by("-total")
            .first()
        )
        producto_mas_vendido = top["producto__nombre"] if top else "Sin ventas aún"
        producto_mas_vendido_cantidad = top["total"] if top else 0

        abono_generado_mes_kg = (
            GeneracionAbono.objects.filter(
                granja__in=granjas, fecha__gte=inicio_mes, fecha__lte=hoy
            ).aggregate(total=Sum("cantidad_kg"))["total"] or Decimal("0")
        )

        abono_vendido_mes_kg = Decimal("0")
        detalles_abono = DetallePedido.objects.filter(
            pedido__granja__in=granjas,
            pedido__venta__fecha__gte=inicio_mes,
            pedido__venta__fecha__lte=hoy,
            producto__tipo="abono",
        ).select_related("producto")
        for detalle in detalles_abono:
            unidad = detalle.producto.unidad_medida
            if unidad == "kg":
                kg_por_unidad = Decimal("1")
            elif unidad == "tonelada":
                kg_por_unidad = Decimal("1000")
            elif unidad == "saco":
                peso = re.search(
                    r"(\d+(?:[.,]\d+)?)\s*kg\b", detalle.producto.nombre, re.IGNORECASE
                )
                if not peso:
                    continue
                kg_por_unidad = Decimal(peso.group(1).replace(",", "."))
            else:
                continue
            abono_vendido_mes_kg += detalle.cantidad * kg_por_unidad

        insumos_bajos_list = [
            i for i in Insumo.objects.filter(granja__in=granjas) if i.stock_bajo
        ]
        limite = hoy + timedelta(days=30)
        proximos_vencer = list(
            Insumo.objects.filter(
                granja__in=granjas,
                fecha_vencimiento__isnull=False,
                fecha_vencimiento__gte=hoy,
                fecha_vencimiento__lte=limite,
            )
        )

        return DashboardType(
            total_clientes=total_clientes,
            pedidos_hoy=pedidos_hoy,
            pedidos_semana=pedidos_semana,
            pedidos_mes=pedidos_mes,
            ingresos_totales=ingresos_totales,
            producto_mas_vendido=producto_mas_vendido,
            producto_mas_vendido_cantidad=producto_mas_vendido_cantidad,
            abono_generado_mes_kg=abono_generado_mes_kg,
            abono_vendido_mes_kg=abono_vendido_mes_kg,
            insumos_stock_bajo=insumos_bajos_list,
            insumos_por_vencer=proximos_vencer,
        )

    # ---- CONFIGURACIÓN TIENDA ----
    @strawberry.field
    def configuracion_tienda(
        self, info: Info, granja_id: Optional[strawberry.ID] = None
    ) -> ConfiguracionTiendaType:
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id, activo=True).first()
            if not granja:
                raise ValueError("Granja no encontrada o inactiva.")
            return ConfiguracionTienda.get_solo(granja)
        request = getattr(info.context, "request", None)
        usuario = usuario_desde_request(request) if request else None
        if usuario and usuario.granja_id:
            return ConfiguracionTienda.get_solo(usuario.granja)
        granja = Granja.objects.filter(activo=True).order_by("id").first()
        if granja is None:
            raise ValueError("No hay granjas activas configuradas.")
        return ConfiguracionTienda.get_solo(granja)

    # ============================================================
    # GALLINAZA
    # ============================================================
    @strawberry.field
    def productos_gallinaza(
        self, info: Info, solo_activos: bool = False,
        granja_id: Optional[strawberry.ID] = None,
    ) -> List[ProductoGallinazaType]:
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id, activo=True).first()
            if not granja:
                return []
        else:
            # Fallback público (igual que configuracion_tienda)
            request = getattr(info.context, "request", None)
            usuario = usuario_desde_request(request) if request else None
            if usuario and usuario.granja_id:
                granja = usuario.granja
            else:
                granja = Granja.objects.filter(activo=True).order_by("id").first()
                if granja is None:
                    return []
        qs = ProductoGallinaza.objects.filter(granja=granja)
        if solo_activos:
            qs = qs.filter(activo=True)
        return list(qs.order_by("-created_at"))

    @strawberry.field
    def entradas_gallinaza(
        self, info: Info, producto_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None, fecha_hasta: Optional[date] = None,
    ) -> List[EntradaGallinazaType]:
        granja = _granja_por_defecto(info)
        qs = EntradaGallinaza.objects.filter(producto__granja=granja)
        if producto_id:
            qs = qs.filter(producto_id=producto_id)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs.order_by("-fecha", "-id"))

    @strawberry.field
    def ventas_gallinaza(
        self, info: Info, fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
    ) -> List[VentaGallinazaType]:
        granja = _granja_por_defecto(info)
        qs = VentaGallinaza.objects.filter(granja=granja).select_related("cliente").prefetch_related(
            "detalles__producto", "pagos"
        )
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs.order_by("-fecha", "-id"))

    @strawberry.field
    def movimientos_gallinaza(
        self, info: Info, producto_id: Optional[strawberry.ID] = None
    ) -> List[MovimientoGallinazaType]:
        granja = _granja_por_defecto(info)
        qs = MovimientoGallinaza.objects.filter(producto__granja=granja)
        if producto_id:
            qs = qs.filter(producto_id=producto_id)
        return list(qs.order_by("-created_at", "-id"))
    # ============================================================
    # SANIDAD
    # ============================================================
    @strawberry.field
    def vacunas(self, info: Info, solo_activas: bool = False) -> List[InsumoType]:
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        qs = Insumo.objects.filter(granja=granja, tipo="vacuna")
        # Insumo no tiene campo 'activo'; 'solo_activas' se mantiene por compatibilidad.
        return list(qs)

    @strawberry.field
    def plan_sanitario_lote(
        self, info: Info, lote_id: strawberry.ID, solo_pendientes: bool = False
    ) -> List[PlanSanitarioType]:
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        qs = PlanSanitario.objects.filter(lote=lote).select_related("insumo", "vacuna")
        if solo_pendientes:
            qs = qs.filter(aplicada=False)
        return list(qs)

    @strawberry.field
    def tratamientos_lote(
        self, info: Info, lote_id: strawberry.ID, solo_activos: bool = False
    ) -> List[TratamientoType]:
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        qs = Tratamiento.objects.filter(lote=lote)
        if solo_activos:
            qs = qs.filter(completado=False)
        return list(qs)

    @strawberry.field
    def limpiezas_galpon(
        self, info: Info, galpon_id: strawberry.ID, dias: int = 90
    ) -> List[LimpiezaGalponType]:
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        galpon = Galpon.objects.filter(pk=galpon_id, granja=granja).first()
        if not galpon:
            raise ValueError("Galpón no encontrado.")
        desde = timezone.now().date() - timedelta(days=dias)
        return list(LimpiezaGalpon.objects.filter(galpon=galpon, fecha__gte=desde))

    @strawberry.field
    def controles_roedores(
        self, info: Info, dias: int = 90
    ) -> List[ControlRoedoresType]:
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        desde = timezone.now().date() - timedelta(days=dias)
        return list(ControlRoedores.objects.filter(granja=granja, fecha__gte=desde))

    @strawberry.field
    def alertas_sanitarias(
        self, info: Info, granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> List[AlertaSanitariaType]:
        _verificar_modulo(info, "sanidad")
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")
        if granja_id:
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
            requerir_acceso_granja(info, granja_id)
            granjas = Granja.objects.filter(pk=granja.pk)
        elif user.es_superadmin and todas_granjas:
            granjas = Granja.objects.all()
        else:
            granja = _granja_por_defecto(info)
            granjas = Granja.objects.filter(pk=granja.pk)
        hoy = timezone.now().date()
        limite_vacunas = hoy + timedelta(days=3)
        alertas: List[AlertaSanitariaType] = []

        pendientes = PlanSanitario.objects.filter(
            lote__granja__in=granjas, aplicada=False,
            fecha_programada__lte=limite_vacunas,
        ).select_related("lote", "vacuna", "insumo")
        for p in pendientes:
            vencida = p.fecha_programada < hoy
            alertas.append(AlertaSanitariaType(
                tipo="vacuna_proxima",
                severidad="alta" if vencida else "media",
                mensaje=(
                    f"Vacuna {'VENCIDA' if vencida else 'próxima'}: "
                    f"{_nombre_vacuna(p)} en lote {p.lote.codigo} ({p.fecha_programada})"
                ),
                referencia_id=str(p.id),
                fecha_referencia=p.fecha_programada,
            ))

        activos = Tratamiento.objects.filter(
            lote__granja__in=granjas, completado=False,
        ).select_related("lote", "medicamento")
        for t in activos:
            if t.periodo_retiro_dias > 0 and t.fecha_inicio:
                fecha_limite = t.fecha_inicio + timedelta(days=t.periodo_retiro_dias)
                if hoy <= fecha_limite:
                    alertas.append(AlertaSanitariaType(
                        tipo="tratamiento_activo",
                        severidad="alta",
                        mensaje=(
                            f"BLOQUEO SANITARIO: {t.medicamento.nombre} en lote "
                            f"{t.lote.codigo}. Retiro hasta {fecha_limite}"
                        ),
                        referencia_id=str(t.id),
                        fecha_referencia=fecha_limite,
                    ))

        galpones = Galpon.objects.filter(granja__in=granjas, activo=True)
        for g in galpones:
            ultima = LimpiezaGalpon.objects.filter(galpon=g).order_by("-fecha").first()
            if not ultima or (hoy - ultima.fecha).days > 30:
                alertas.append(AlertaSanitariaType(
                    tipo="limpieza_pendiente",
                    severidad="media",
                    mensaje=f"Galpón {g.codigo} sin limpieza en más de 30 días",
                    referencia_id=str(g.id),
                    fecha_referencia=ultima.fecha if ultima else None,
                ))

        for granja in granjas:
            ultimo_roedores = ControlRoedores.objects.filter(granja=granja).order_by("-fecha").first()
            if not ultimo_roedores or (hoy - ultimo_roedores.fecha).days > 60:
                alertas.append(AlertaSanitariaType(
                    tipo="roedores_vencido",
                    severidad="baja",
                    mensaje=(
                        f"Control de roedores vencido en {granja.nombre} "
                        "(último hace más de 60 días)"
                    ),
                    referencia_id=str(ultimo_roedores.id) if ultimo_roedores else str(granja.id),
                    fecha_referencia=ultimo_roedores.fecha if ultimo_roedores else None,
                ))

        return alertas

    # ============================================================
    # AVES + TRAZABILIDAD
    # ============================================================
    @strawberry.field
    def registros_peso_lote(
        self, info: Info, lote_id: strawberry.ID, dias: int = 90
    ) -> List[RegistroPesoType]:
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        desde = timezone.now().date() - timedelta(days=max(1, dias))
        return list(
            RegistroPeso.objects.filter(lote=lote, fecha__gte=desde)
            .select_related("lote").order_by("-fecha")
        )

    @strawberry.field
    def incubaciones(
        self, info: Info, lote_id: Optional[strawberry.ID] = None
    ) -> List[IncubacionType]:
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        qs = Incubacion.objects.filter(lote_madre__granja=granja)
        if lote_id:
            qs = qs.filter(lote_madre_id=lote_id)
        return list(qs.select_related("lote_madre").order_by("-fecha_puesta"))

    @strawberry.field
    def ventas_aves(
        self, info: Info, lote_id: Optional[strawberry.ID] = None
    ) -> List[VentaAveType]:
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        qs = VentaAve.objects.filter(lote__granja=granja)
        if lote_id:
            qs = qs.filter(lote_id=lote_id)
        return list(qs.select_related("lote", "cliente").order_by("-fecha"))

    @strawberry.field
    def registros_faena(
        self, info: Info,
        lote_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
    ) -> List[RegistroFaenaType]:
        _verificar_modulo(info, "faenado")
        granja = _granja_por_defecto(info)
        qs = RegistroFaena.objects.filter(granja=granja).select_related("lote")
        if lote_id:
            qs = qs.filter(lote_id=lote_id)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs.order_by("-fecha", "-id"))

    @strawberry.field
    def costos_lote(self, info: Info, lote_id: strawberry.ID) -> List[CostoLoteType]:
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        costo = CostoLote.objects.filter(lote=lote).select_related("lote").first()
        return [costo] if costo else []

    @strawberry.field
    def resumen_trazabilidad_lote(
        self, info: Info, lote_id: strawberry.ID
    ) -> ResumenTrazabilidadLoteType:
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")

        pesos = list(RegistroPeso.objects.filter(lote=lote).order_by("-fecha")[:10])
        peso_promedio = (
            sum((p.peso_promedio_g for p in pesos), Decimal("0")) / len(pesos)
            if pesos else Decimal("0")
        )
        total_consumo = (
            ConsumoInsumo.objects.filter(lote=lote).aggregate(t=Sum("cantidad"))["t"]
            or Decimal("0")
        )
        costo_obj = CostoLote.objects.filter(lote=lote).first()
        costo_total = costo_obj.costo_total if costo_obj else Decimal("0")
        ventas_qs = VentaAve.objects.filter(lote=lote)
        ventas_total = ventas_qs.aggregate(t=Sum("cantidad"))["t"] or 0
        ingresos = ventas_qs.aggregate(t=Sum("total"))["t"] or Decimal("0")

        aves = lote.aves_actuales or 0
        conversion = (total_consumo / Decimal(aves)) if aves > 0 else Decimal("0")
        costo_por_ave = costo_total / Decimal(aves) if aves > 0 else Decimal("0")

        return ResumenTrazabilidadLoteType(
            lote_id=str(lote.pk),
            lote_codigo=lote.codigo,
            aves_actuales=lote.aves_actuales,
            peso_promedio_g=peso_promedio,
            total_consumo_kg=total_consumo,
            conversion_alimenticia=conversion,
            costo_total_lote=costo_total,
            costo_por_ave=costo_por_ave,
            ventas_aves_total=int(ventas_total),
            ingresos_aves=ingresos,
            margen_lote=ingresos - costo_total,
        )

    # ============================================================
    # NOTIFICACIONES (FASE 5)
    # ============================================================
    @strawberry.field
    def reglas_notificacion(self, info: Info) -> List[ReglaNotificacionType]:
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)
        return list(ReglaNotificacion.objects.filter(granja=granja))

    @strawberry.field
    def notificaciones(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
        solo_no_leidas: bool = False,
        limit: int = 50,
    ) -> List[NotificacionType]:
        """
        Lista de notificaciones.

        - Sin parámetros: notificaciones de la granja del usuario.
        - `granja_id`: filtra por una granja específica (solo superadmin).
        - `todas_granjas: true`: devuelve notificaciones de todas las granjas
        (solo superadmin).
        """
        _verificar_modulo(info, "notificaciones")

        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # ---- Resolver granjas a consultar ----
        if user.es_superadmin:
            if granja_id:
                granja = Granja.objects.filter(pk=granja_id).first()
                if not granja:
                    raise ValueError("Granja no encontrada.")
                granjas = Granja.objects.filter(pk=granja.pk)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                # Superadmin por defecto: solo su granja (si tiene)
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            # Roles normales: solo su granja
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            if granja_id and str(granja_id) != str(user.granja_id):
                raise ValueError("No tienes acceso a esa granja.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        # ---- Query ----
        qs = Notificacion.objects.filter(granja__in=granjas).select_related("granja")
        if solo_no_leidas:
            qs = qs.filter(leida=False)

        limit = max(1, min(int(limit or 50), 500))
        return list(qs.order_by("-creada_en")[:limit])
    
    @strawberry.field
    def notificaciones_por_granja(
        self, info: Info, solo_no_leidas: bool = True
    ) -> List[ConteoNotificacionesType]:
        """
        Devuelve el conteo de notificaciones agrupadas por granja.
        Útil para el badge del menú del superadmin.
        """
        _verificar_modulo(info, "notificaciones")

        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        from django.db.models import Count, Q

        conteos = (
            Notificacion.objects
            .filter(granja__in=granjas)
            .values("granja_id", "granja__nombre")
            .annotate(
                total=Count("id"),
                no_leidas=Count("id", filter=Q(leida=False)),
            )
            .order_by("granja__nombre")
        )

        return [
            ConteoNotificacionesType(
                granja_id=str(c["granja_id"]),
                granja_nombre=c["granja__nombre"],
                total=c["total"],
                no_leidas=c["no_leidas"],
            )
            for c in conteos
        ]
    # ============================================================
    # AMBIENTE (FASE 8)
    # ============================================================
    @strawberry.field
    def registros_ambiente(
        self, info: Info, galpon_id: Optional[strawberry.ID] = None,
        dias: int = 30,
    ) -> List[RegistroAmbienteType]:
        _verificar_modulo(info, "ambiente")
        granja = _granja_por_defecto(info)
        desde = timezone.now().date() - timedelta(days=dias)
        # FIX: RegistroAmbiente no tiene granja_id, se llega por galpon
        qs = RegistroAmbiente.objects.filter(
            galpon__granja=granja, fecha__gte=desde
        )
        if galpon_id:
            qs = qs.filter(galpon_id=galpon_id)
        return list(qs.select_related("galpon").order_by("-fecha", "-id"))
    
    
    
       # ============================================================
    # REPORTES AVANZADOS (PROFESIONAL)
    # ============================================================
    @strawberry.field
    def reporte_mortalidad(
        self, info: Info,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> List[MortalidadDiariaType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        qs = MovimientoAve.objects.filter(tipo="muerte", lote__granja__in=granjas)
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)

        resultado = qs.values("fecha").annotate(muertes=Sum("cantidad")).order_by("fecha")
        return [
            MortalidadDiariaType(fecha=r["fecha"], muertes=r["muertes"] or 0)
            for r in resultado
        ]

    @strawberry.field
    def reporte_sanidad(
        self, info: Info,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> List[EventoSanitarioType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad", "encargado_produccion"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        eventos = []
        planes = PlanSanitario.objects.filter(
            aplicada=True, lote__granja__in=granjas
        ).select_related("lote", "insumo", "vacuna")
        if fecha_desde:
            planes = planes.filter(fecha_aplicacion__gte=fecha_desde)
        if fecha_hasta:
            planes = planes.filter(fecha_aplicacion__lte=fecha_hasta)
        for p in planes:
            if p.fecha_aplicacion:
                eventos.append(EventoSanitarioType(
                    id=f"vac-{p.id}",
                    fecha=p.fecha_aplicacion,
                    tipo="vacuna",
                    descripcion=f"{_nombre_vacuna(p)} aplicada a lote {p.lote.codigo}",
                    lote_codigo=p.lote.codigo,
                ))

        tratamientos = Tratamiento.objects.filter(
            lote__granja__in=granjas
        ).select_related("lote", "medicamento")
        if fecha_desde:
            tratamientos = tratamientos.filter(fecha_inicio__gte=fecha_desde)
        if fecha_hasta:
            tratamientos = tratamientos.filter(fecha_inicio__lte=fecha_hasta)
        for t in tratamientos:
            eventos.append(EventoSanitarioType(
                id=f"tra-{t.id}",
                fecha=t.fecha_inicio,
                tipo="tratamiento",
                descripcion=f"{t.medicamento.nombre} - {t.dosis} (lote {t.lote.codigo})",
                lote_codigo=t.lote.codigo,
            ))

        eventos.sort(key=lambda e: e.fecha, reverse=True)
        return eventos

    @strawberry.field
    def reporte_inventario(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
    ) -> List[InsumoStockBajoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if granja_id:
            requerir_acceso_granja(info, granja_id)
            qs = Insumo.objects.filter(granja_id=granja_id)
        elif user.es_superadmin:
            qs = Insumo.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            qs = Insumo.objects.filter(granja_id=user.granja_id)

        return [
            InsumoStockBajoType(
                id=str(i.id),
                nombre=i.nombre,
                tipo=i.tipo,
                stock=float(i.stock),
                stock_minimo=float(i.stock_minimo),
                stock_bajo=i.stock <= i.stock_minimo,
                precio_unitario=float(i.precio_unitario),
            )
            for i in qs
        ]

    # ============================================================
    # REPORTES DETALLADOS CON GRÁFICOS Y RANKINGS
    # ============================================================
    @strawberry.field
    def reporte_ventas_detallado(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        todas_granjas: bool = False,
    ) -> "ReporteVentasType":
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        hoy = timezone.localdate()
        desde = fecha_desde or (hoy - timedelta(days=30))
        hasta = fecha_hasta or hoy

        ventas_qs = Venta.objects.filter(
            granja__in=granjas, fecha__gte=desde, fecha__lte=hasta,
        ).select_related("pedido__cliente", "granja")

        total_ventas = ventas_qs.count()
        monto_total = ventas_qs.aggregate(t=Sum("monto_total"))["t"] or Decimal("0")
        ticket_promedio = (
            (monto_total / total_ventas).quantize(Decimal("0.01"))
            if total_ventas > 0 else Decimal("0")
        )

        top_productos_qs = (
            DetallePedido.objects
            .filter(pedido__venta__in=ventas_qs)
            .values("producto__id", "producto__nombre", "producto__tipo")
            .annotate(
                cantidad_total=Sum("cantidad"),
                monto_total=Sum(F("cantidad") * F("precio_unitario")),
                num_ventas=Count("pedido", distinct=True),
            )
            .order_by("-cantidad_total")
        )
        top_productos = [
            TopProductoType(
                producto_id=str(p["producto__id"]),
                nombre=p["producto__nombre"],
                tipo=p["producto__tipo"],
                cantidad_total=p["cantidad_total"] or Decimal("0"),
                monto_total=p["monto_total"] or Decimal("0"),
                num_ventas=p["num_ventas"],
            )
            for p in top_productos_qs[:10]
        ]

        menos_vendidos_qs = (
            DetallePedido.objects
            .filter(pedido__venta__in=ventas_qs)
            .values("producto__id", "producto__nombre", "producto__tipo")
            .annotate(
                cantidad_total=Sum("cantidad"),
                monto_total=Sum(F("cantidad") * F("precio_unitario")),
                num_ventas=Count("pedido", distinct=True),
            )
            .order_by("cantidad_total")
        )
        menos_vendidos = [
            TopProductoType(
                producto_id=str(p["producto__id"]),
                nombre=p["producto__nombre"],
                tipo=p["producto__tipo"],
                cantidad_total=p["cantidad_total"] or Decimal("0"),
                monto_total=p["monto_total"] or Decimal("0"),
                num_ventas=p["num_ventas"],
            )
            for p in menos_vendidos_qs[:10]
        ]

        top_clientes_qs = (
            ventas_qs
            .values("pedido__cliente__id", "pedido__cliente__nombres", "pedido__cliente__apellidos")
            .annotate(monto_total=Sum("monto_total"), num_compras=Count("id"))
            .order_by("-monto_total")
        )
        top_clientes = [
            TopClienteType(
                cliente_id=str(c["pedido__cliente__id"]) if c["pedido__cliente__id"] else None,
                nombre=f"{c['pedido__cliente__nombres'] or ''} {c['pedido__cliente__apellidos'] or ''}".strip(),
                monto_total=c["monto_total"] or Decimal("0"),
                num_compras=c["num_compras"],
            )
            for c in top_clientes_qs[:10]
        ]

        por_forma_pago = []
        formas_qs = (
            ventas_qs
            .values("forma_pago")
            .annotate(monto=Sum("monto_total"), cantidad=Count("id"))
            .order_by("-monto")
        )
        for f in formas_qs:
            por_forma_pago.append(FormaPagoResumenType(
                forma_pago=f["forma_pago"],
                monto=f["monto"] or Decimal("0"),
                cantidad=f["cantidad"],
            ))

        por_dia_qs = (
            ventas_qs
            .values("fecha")
            .annotate(monto=Sum("monto_total"), cantidad=Count("id"))
            .order_by("fecha")
        )
        por_dia = [
            VentaDiaType(
                fecha=d["fecha"],
                monto=d["monto"] or Decimal("0"),
                cantidad=d["cantidad"],
            )
            for d in por_dia_qs
        ]

        por_granja = []
        if granjas.count() > 1:
            por_granja_qs = (
                ventas_qs
                .values("granja__id", "granja__nombre")
                .annotate(monto=Sum("monto_total"), cantidad=Count("id"))
                .order_by("-monto")
            )
            for g in por_granja_qs:
                por_granja.append(VentaGranjaType(
                    granja_id=str(g["granja__id"]),
                    granja_nombre=g["granja__nombre"],
                    monto=g["monto"] or Decimal("0"),
                    cantidad=g["cantidad"],
                ))

        return ReporteVentasType(
            fecha_desde=desde, fecha_hasta=hasta,
            total_ventas=total_ventas, monto_total=monto_total,
            ticket_promedio=ticket_promedio,
            top_productos=top_productos, menos_vendidos=menos_vendidos,
            top_clientes=top_clientes, por_forma_pago=por_forma_pago,
            por_dia=por_dia, por_granja=por_granja,
        )

    @strawberry.field
    def reporte_compras_detallado(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        todas_granjas: bool = False,
    ) -> "ReporteComprasType":
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        hoy = timezone.localdate()
        desde = fecha_desde or (hoy - timedelta(days=30))
        hasta = fecha_hasta or hoy

        compras_qs = Compra.objects.filter(
            granja__in=granjas, fecha__gte=desde, fecha__lte=hasta,
            estado__in=["recibida", "pendiente"],
        ).select_related("proveedor", "granja")

        total_compras = compras_qs.count()
        monto_total = compras_qs.aggregate(t=Sum("total"))["t"] or Decimal("0")
        ticket_promedio = (
            (monto_total / total_compras).quantize(Decimal("0.01"))
            if total_compras > 0 else Decimal("0")
        )

        top_insumos_qs = (
            DetalleCompra.objects
            .filter(compra__in=compras_qs, insumo__isnull=False)
            .values("insumo__id", "insumo__nombre", "insumo__tipo")
            .annotate(
                cantidad_total=Sum("cantidad"),
                monto_total=Sum(F("cantidad") * F("precio_unitario")),
                num_compras=Count("compra", distinct=True),
            )
            .order_by("-monto_total")
        )
        top_insumos = [
            TopInsumoCompraType(
                insumo_id=str(p["insumo__id"]),
                nombre=p["insumo__nombre"],
                tipo=p["insumo__tipo"],
                cantidad_total=p["cantidad_total"] or Decimal("0"),
                monto_total=p["monto_total"] or Decimal("0"),
                num_compras=p["num_compras"],
            )
            for p in top_insumos_qs[:10]
        ]

        top_productos_qs = (
            DetalleCompra.objects
            .filter(compra__in=compras_qs, producto__isnull=False)
            .values("producto__id", "producto__nombre", "producto__tipo")
            .annotate(
                cantidad_total=Sum("cantidad"),
                monto_total=Sum(F("cantidad") * F("precio_unitario")),
                num_compras=Count("compra", distinct=True),
            )
            .order_by("-monto_total")
        )
        top_productos = [
            TopProductoCompraType(
                producto_id=str(p["producto__id"]),
                nombre=p["producto__nombre"],
                tipo=p["producto__tipo"],
                cantidad_total=p["cantidad_total"] or Decimal("0"),
                monto_total=p["monto_total"] or Decimal("0"),
                num_compras=p["num_compras"],
            )
            for p in top_productos_qs[:10]
        ]

        top_proveedores_qs = (
            compras_qs
            .values("proveedor__id", "proveedor__nombre")
            .annotate(monto_total=Sum("total"), num_compras=Count("id"))
            .order_by("-monto_total")
        )
        top_proveedores = [
            TopProveedorType(
                proveedor_id=str(p["proveedor__id"]),
                nombre=p["proveedor__nombre"],
                monto_total=p["monto_total"] or Decimal("0"),
                num_compras=p["num_compras"],
            )
            for p in top_proveedores_qs[:10]
        ]

        por_dia_qs = (
            compras_qs
            .values("fecha")
            .annotate(monto=Sum("total"), cantidad=Count("id"))
            .order_by("fecha")
        )
        por_dia = [
            CompraDiaType(
                fecha=d["fecha"],
                monto=d["monto"] or Decimal("0"),
                cantidad=d["cantidad"],
            )
            for d in por_dia_qs
        ]

        return ReporteComprasType(
            fecha_desde=desde, fecha_hasta=hasta,
            total_compras=total_compras, monto_total=monto_total,
            ticket_promedio=ticket_promedio,
            top_insumos=top_insumos, top_productos=top_productos,
            top_proveedores=top_proveedores, por_dia=por_dia,
        )

    @strawberry.field
    def reporte_inventario_detallado(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> "ReporteInventarioType":
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        from django.db.models import Sum, F, DecimalField
        from django.db.models.functions import Coalesce

        insumos_qs = Insumo.objects.filter(granja__in=granjas)
        productos_qs = Producto.objects.filter(granja__in=granjas, activo=True)

        por_tipo = []
        for tipo, label in Insumo.TIPOS:
            qs = insumos_qs.filter(tipo=tipo)
            count = qs.count()
            if count == 0:
                continue
            valor = qs.aggregate(
                t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
            bajo = qs.filter(stock__lte=F("stock_minimo")).count()
            por_tipo.append(InventarioPorTipoType(
                tipo=tipo, label=label, cantidad=count,
                valor_total=valor, bajo_stock=bajo,
            ))

        for tipo, label in Producto.TIPOS:
            qs = productos_qs.filter(tipo=tipo)
            count = qs.count()
            if count == 0:
                continue
            valor = qs.aggregate(
                t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
            bajo = qs.filter(stock__lte=F("stock_minimo")).count()
            por_tipo.append(InventarioPorTipoType(
                tipo=f"producto_{tipo}", label=f"Producto: {label}",
                cantidad=count, valor_total=valor, bajo_stock=bajo,
            ))

        items_bajo = []
        for i in insumos_qs.filter(stock__lte=F("stock_minimo")):
            items_bajo.append(ItemBajoStockType(
                id=f"insumo-{i.pk}", nombre=i.nombre, tipo=i.tipo,
                stock=i.stock, stock_minimo=i.stock_minimo, es_insumo=True,
            ))
        for p in productos_qs.filter(stock__lte=F("stock_minimo")):
            items_bajo.append(ItemBajoStockType(
                id=f"producto-{p.pk}", nombre=p.nombre, tipo="producto",
                stock=p.stock, stock_minimo=p.stock_minimo, es_insumo=False,
            ))

        hoy = timezone.localdate()
        en_30 = hoy + timedelta(days=30)
        items_por_vencer = []
        for i in insumos_qs.filter(
            fecha_vencimiento__isnull=False,
            fecha_vencimiento__gte=hoy,
            fecha_vencimiento__lte=en_30,
        ):
            dias = (i.fecha_vencimiento - hoy).days
            items_por_vencer.append(ItemPorVencerType(
                id=f"insumo-{i.pk}", nombre=i.nombre, tipo=i.tipo,
                stock=i.stock, fecha_vencimiento=i.fecha_vencimiento,
                dias_restantes=dias,
            ))

        valor_total_insumos = insumos_qs.aggregate(
            t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
        )["t"] or Decimal("0")

        valor_total_productos = productos_qs.aggregate(
            t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
        )["t"] or Decimal("0")

        return ReporteInventarioType(
            total_insumos=insumos_qs.count(),
            total_productos=productos_qs.count(),
            valor_total_insumos=valor_total_insumos,
            valor_total_productos=valor_total_productos,
            por_tipo=por_tipo,
            items_bajo_stock=items_bajo,
            items_por_vencer=items_por_vencer,
        )

    # ============================================================
    # FABRICACIÓN DE ALIMENTO (FASE 9.4)
    # ============================================================
    @strawberry.field
    def materias_primas(self, info: Info, solo_activas: bool = False) -> List[MateriaPrimaType]:
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)
        qs = MateriaPrima.objects.filter(granja=granja)
        if solo_activas:
            qs = qs.filter(activo=True)
        return list(qs)

    @strawberry.field
    def formulas_alimento(self, info: Info, solo_activas: bool = False) -> List[FormulaAlimentoType]:
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)
        qs = FormulaAlimento.objects.filter(granja=granja).prefetch_related("ingredientes__materia_prima")
        if solo_activas:
            qs = qs.filter(activo=True)
        return list(qs)

    @strawberry.field
    def producciones_alimento(
        self, info: Info,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
    ) -> List[ProduccionAlimentoType]:
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)
        qs = ProduccionAlimento.objects.filter(granja=granja).select_related(
            "formula", "insumo_generado"
        )
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        return list(qs)

    # ============================================================
    # REPARTO A DOMICILIO (FASE 9.2)
    # ============================================================
        # ============================================================
    # QUERIES: REPARTO
    # ============================================================

    @strawberry.field
    def rutas_reparto(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,  # 👈 NUEVO ARGUMENTO
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        estado: Optional[str] = None,
    ) -> List[RutaRepartoType]:
        _verificar_modulo(info, "reparto")
        
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        
        qs = RutaReparto.objects.filter(granja=granja).select_related("repartidor")
        if fecha_desde:
            qs = qs.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            qs = qs.filter(fecha__lte=fecha_hasta)
        if estado:
            qs = qs.filter(estado=estado)
        return list(qs.order_by("-fecha", "-id"))


    @strawberry.field
    def ruta_reparto(self, info: Info, id: strawberry.ID) -> Optional[RutaRepartoType]:
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)
        return (
            RutaReparto.objects.filter(pk=id, granja=granja)
            .select_related("repartidor")
            .prefetch_related("paradas__pedido__cliente")
            .first()
        )


    @strawberry.field
    def paradas_ruta(self, info: Info, ruta_id: strawberry.ID) -> List[ParadaRutaType]:
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)
        return list(
            ParadaRuta.objects.filter(ruta_id=ruta_id, ruta__granja=granja)
            .select_related("pedido__cliente")
            .prefetch_related("pedido__detalles__producto")
            .order_by("orden")
        )


    @strawberry.field
    def pedidos_sin_ruta(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,  # 👈 NUEVO ARGUMENTO
    ) -> List[PedidoCompletoType]:
        _verificar_modulo(info, "reparto")
        
        if granja_id:
            requerir_acceso_granja(info, granja_id)
            granja = Granja.objects.filter(pk=granja_id).first()
            if not granja:
                raise ValueError("Granja no encontrada.")
        else:
            granja = _granja_por_defecto(info)
        
        return list(
            Pedido.objects.filter(
                granja=granja, estado__in=["pendiente", "confirmado"],
                parada_ruta__isnull=True,
            )
            .select_related("cliente")
            .prefetch_related("detalles__producto")
        )
    # En Query
    @strawberry.field
    def ambiente_api_key(self, info: Info) -> Optional[str]:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        config = getattr(granja, "configuracion_modulos", None)
        return config.ambiente_api_key if config else None

    @strawberry.field
    def inventario(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        tipo: Optional[str] = None,          # "alimento" | "medicamento" | "vacuna" | "vitamina" | "producto" | "todos"
        busqueda: Optional[str] = None,
        solo_bajo_stock: bool = False,
        solo_por_vencer: bool = False,
        todas_granjas: bool = False,
        limite: int = 500,
    ) -> List["InventarioItemType"]:
        """
        Inventario consolidado: insumos + productos.

        - `tipo`: "todos" | "alimento" | "medicamento" | "vacuna" | "vitamina" | "otro" | "producto"
        - `busqueda`: por nombre (contains)
        - `solo_bajo_stock`: solo los que están bajo el mínimo
        - `solo_por_vencer`: solo los que vencen en los próximos 30 días
        - `granja_id`: solo superadmin
        - `todas_granjas`: solo superadmin
        - `limite`: máximo resultados
        """
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_almacen", "encargado_produccion",
        ])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        # ---- Resolver granjas ----
        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            if granja_id and str(granja_id) != str(user.granja_id):
                raise ValueError("No tienes acceso a esa granja.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        items: List[InventarioItemType] = []
        t = busqueda.strip().lower() if busqueda else None
        hoy = timezone.localdate()
        en_30_dias = hoy + timedelta(days=30)

        # ---- Insumos (alimento, medicamento, vacuna, vitamina, otro) ----
        if tipo in (None, "", "todos") or tipo in ("alimento", "medicamento", "vacuna", "vitamina", "otro"):
            qs_insumos = Insumo.objects.filter(granja__in=granjas).select_related("granja")
            if tipo and tipo not in (None, "", "todos"):
                qs_insumos = qs_insumos.filter(tipo=tipo)
            if t:
                qs_insumos = qs_insumos.filter(nombre__icontains=t)
            if solo_bajo_stock:
                qs_insumos = qs_insumos.filter(stock__lte=F("stock_minimo"))
            if solo_por_vencer:
                qs_insumos = qs_insumos.filter(
                    fecha_vencimiento__isnull=False,
                    fecha_vencimiento__gte=hoy,
                    fecha_vencimiento__lte=en_30_dias,
                )
            for i in qs_insumos:
                items.append(InventarioItemType(
                    id=f"insumo-{i.pk}",
                    tipo=i.tipo,
                    nombre=i.nombre,
                    presentacion=i.presentacion or "",
                    stock=i.stock,
                    stock_minimo=i.stock_minimo,
                    precio_unitario=i.precio_unitario,
                    valor_total=(i.stock * i.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=i.stock <= i.stock_minimo,
                    fecha_vencimiento=i.fecha_vencimiento,
                    granja_id=i.granja_id,
                    granja_nombre=i.granja.nombre if i.granja else None,
                    es_insumo=True,
                    insumo_id=i.pk,
                    producto_id=None,
                ))

        # ---- Productos ----
        if tipo in (None, "", "todos", "producto"):
            qs_productos = Producto.objects.filter(granja__in=granjas, activo=True).select_related("granja")
            if t:
                qs_productos = qs_productos.filter(nombre__icontains=t)
            if solo_bajo_stock:
                qs_productos = qs_productos.filter(stock__lte=F("stock_minimo"))
            if solo_por_vencer:
                qs_productos = qs_productos.none()
            for p in qs_productos:
                items.append(InventarioItemType(
                    id=f"producto-{p.pk}",
                    tipo="producto",
                    nombre=p.nombre,
                    presentacion=p.get_presentacion_display() if hasattr(p, "get_presentacion_display") else p.presentacion,
                    stock=p.stock,
                    stock_minimo=p.stock_minimo,
                    precio_unitario=p.precio_unitario,
                    valor_total=(p.stock * p.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=p.stock <= p.stock_minimo,
                    fecha_vencimiento=None,
                    granja_id=p.granja_id,
                    granja_nombre=p.granja.nombre if p.granja else None,
                    es_insumo=False,
                    insumo_id=None,
                    producto_id=p.pk,
                ))

        items.sort(key=lambda x: (not x.stock_bajo, x.nombre.lower()))
        return items[:limite]

    @strawberry.field
    def resumen_inventario(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        todas_granjas: bool = False,
    ) -> "ResumenInventarioType":
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_almacen",
        ])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                requerir_acceso_granja(info, granja_id)
                granjas = Granja.objects.filter(pk=granja_id)
            elif todas_granjas:
                granjas = Granja.objects.all()
            else:
                if user.granja_id:
                    granjas = Granja.objects.filter(pk=user.granja_id)
                else:
                    granjas = Granja.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            granjas = Granja.objects.filter(pk=user.granja_id)

        from django.db.models import Sum, F, DecimalField
        from django.db.models.functions import Coalesce

        insumos_qs = Insumo.objects.filter(granja__in=granjas)
        productos_qs = Producto.objects.filter(granja__in=granjas, activo=True)

        # Desglose por tipo de insumo
        alimentos = insumos_qs.filter(tipo="alimento").count()
        medicamentos = insumos_qs.filter(tipo="medicamento").count()
        vacunas = insumos_qs.filter(tipo="vacuna").count()
        vitaminas = insumos_qs.filter(tipo="vitamina").count()
        otros = insumos_qs.filter(tipo="otro").count()

        insumos_bajo = insumos_qs.filter(stock__lte=F("stock_minimo")).count()
        productos_bajo = productos_qs.filter(stock__lte=F("stock_minimo")).count()

        valor_insumos = (
            insumos_qs.aggregate(
                t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
        )
        valor_productos = (
            productos_qs.aggregate(
                t=Coalesce(Sum(F("stock") * F("precio_unitario")), Decimal("0"), output_field=DecimalField())
            )["t"] or Decimal("0")
        )

        hoy = timezone.localdate()
        en_30 = hoy + timedelta(days=30)
        por_vencer = insumos_qs.filter(
            fecha_vencimiento__isnull=False,
            fecha_vencimiento__gte=hoy,
            fecha_vencimiento__lte=en_30,
        ).count()

        return ResumenInventarioType(
            total_alimentos=alimentos,
            total_medicamentos=medicamentos,
            total_vacunas=vacunas,
            total_vitaminas=vitaminas,
            total_otros=otros,
            total_productos=productos_qs.count(),
            total_insumos=insumos_qs.count(),
            insumos_bajo_stock=insumos_bajo,
            productos_bajo_stock=productos_bajo,
            valor_total_insumos=valor_insumos,
            valor_total_productos=valor_productos,
            insumos_por_vencer=por_vencer,
        )
    @strawberry.mutation
    def registrar_item_inventario(
        self, info: Info,
        nombre: str,
        tipo: str,                            # "alimento" | "medicamento" | "vacuna" | "vitamina" | "otro" | "producto"
        presentacion: str = "",
        stock: Decimal = Decimal("0"),
        stock_minimo: Decimal = Decimal("0"),
        precio_unitario: Decimal = Decimal("0"),
        fecha_vencimiento: Optional[date] = None,
        granja_id: Optional[strawberry.ID] = None,
    ) -> InventarioItemType:
        """Registra un insumo o producto desde el módulo Inventario."""
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_para_escritura(info, granja_id)

        if not nombre.strip():
            raise ValueError("El nombre es obligatorio.")
        if stock < 0 or stock_minimo < 0 or precio_unitario < 0:
            raise ValueError("Los valores numéricos no pueden ser negativos.")

        tipos_insumo = {t[0] for t in Insumo.TIPOS}  # alimento, vacuna, vitamina, medicamento, otro
        es_producto = tipo == "producto"

        with transaction.atomic():
            if es_producto:
                # Producto: presentación y calidad por defecto
                producto = Producto.objects.create(
                    granja=granja, nombre=nombre.strip(),
                    tipo="otro", presentacion="otra", calidad="otra",
                    unidad_medida="unidad",
                    precio_unitario=precio_unitario,
                    stock=stock, stock_minimo=stock_minimo,
                    activo=True,
                )
                return InventarioItemType(
                    id=f"producto-{producto.pk}",
                    tipo="producto",
                    nombre=producto.nombre,
                    presentacion=producto.get_presentacion_display() if hasattr(producto, "get_presentacion_display") else producto.presentacion,
                    stock=producto.stock,
                    stock_minimo=producto.stock_minimo,
                    precio_unitario=producto.precio_unitario,
                    valor_total=(producto.stock * producto.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=producto.stock <= producto.stock_minimo,
                    fecha_vencimiento=None,
                    granja_id=producto.granja_id,
                    granja_nombre=producto.granja.nombre if producto.granja else None,
                    es_insumo=False,
                    insumo_id=None,
                    producto_id=producto.pk,
                )
            else:
                if tipo not in tipos_insumo:
                    raise ValueError(f"Tipo inválido: {tipo}")
                insumo = Insumo.objects.create(
                    granja=granja, nombre=nombre.strip(),
                    tipo=tipo, presentacion=presentacion.strip(),
                    stock=stock, stock_minimo=stock_minimo,
                    precio_unitario=precio_unitario,
                    fecha_vencimiento=fecha_vencimiento,
                )
                return InventarioItemType(
                    id=f"insumo-{insumo.pk}",
                    tipo=insumo.tipo,
                    nombre=insumo.nombre,
                    presentacion=insumo.presentacion or "",
                    stock=insumo.stock,
                    stock_minimo=insumo.stock_minimo,
                    precio_unitario=insumo.precio_unitario,
                    valor_total=(insumo.stock * insumo.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=insumo.stock <= insumo.stock_minimo,
                    fecha_vencimiento=insumo.fecha_vencimiento,
                    granja_id=insumo.granja_id,
                    granja_nombre=insumo.granja.nombre if insumo.granja else None,
                    es_insumo=True,
                    insumo_id=insumo.pk,
                    producto_id=None,
                )

# ============================================================
# MUTATIONS
# ============================================================
@strawberry.type
class Mutation:

    # ---- MÓDULOS ----
    @strawberry.mutation
    def actualizar_modulos(self, info: Info, modulos: List[str]) -> ConfiguracionGranjaType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        config, _ = ConfiguracionGranja.objects.get_or_create(granja=granja)
        config.modulos_activos = modulos
        config.save()
        _auditar(
            info, accion="editar", modelo="ConfiguracionGranja",
            objeto_id=config.pk, detalle={"modulos": config.modulos_activos},
            granja=granja,
        )
        return config

    @strawberry.mutation
    def forzar_modulos_granja(
        self, info: Info, granja_id: strawberry.ID, modulos: List[str]
    ) -> ConfiguracionGranjaType:
        requerir_superadmin(info)
        granja = Granja.objects.filter(pk=granja_id).first()
        if not granja:
            raise ValueError("Granja no encontrada.")
        config, _ = ConfiguracionGranja.objects.get_or_create(granja=granja)
        config.modulos_activos = modulos
        config.save()
        _auditar(
            info, accion="editar", modelo="ConfiguracionGranja",
            objeto_id=config.pk, detalle={"modulos": modulos}, granja=granja,
        )
        return config

    # ---- AUTENTICACIÓN ----
    @strawberry.mutation
    def login(self, info: Info, username: str, password: str) -> LoginPayload:
        from django.contrib.auth import authenticate
        user = authenticate(username=username, password=password)
        if user is None or not user.is_active:
            raise ValueError("Credenciales inválidas o usuario inactivo.")
        if not user.activo:
            raise ValueError("Tu usuario está desactivado. Contacta al administrador.")
        if user.granja_id and user.granja and not user.granja.activo:
            raise ValueError("La granja asociada a tu usuario está suspendida.")
        _auditar(
            info, accion="login", modelo="Usuario", objeto_id=user.pk,
            detalle={"username": user.username}, granja=user.granja, usuario=user,
        )
        tokens = generar_tokens(user)
        return LoginPayload(access=tokens["access"], refresh=tokens["refresh"], usuario=user)

    @strawberry.mutation
    def logout(self, info: Info) -> bool:
        user = usuario_desde_request(info.context.request)
        if not user:
            return False
        _auditar(
            info, accion="logout", modelo="Usuario", objeto_id=user.pk,
            detalle={"username": user.username}, granja=user.granja, usuario=user,
        )
        return True

    @strawberry.mutation
    def refresh_token(self, refresh: str) -> LoginPayload:
        try:
            rt = RefreshToken(refresh)
            user_id = rt.get("user_id")
            # FIX: también validar `activo` (campo custom) además de is_active
            user = Usuario.objects.filter(
                pk=user_id, is_active=True, activo=True
            ).first()
            if not user:
                raise ValueError("Usuario no válido o desactivado.")
            if user.granja_id and user.granja and not user.granja.activo:
                raise ValueError("La granja asociada a tu usuario está suspendida.")
            return LoginPayload(access=str(rt.access_token), refresh=str(rt), usuario=user)
        except TokenError:
            raise ValueError("Refresh token inválido o expirado.")


    # ---- USUARIO (solo superadmin) ----
    @strawberry.mutation
    def crear_usuario(
        self, info: Info, username: str, email: str, password: str,
        rol_codigo: str, granja_id: strawberry.ID,
        nombres: str = "", apellidos: str = "", telefono: str = "",
    ) -> UsuarioType:
        user = requerir_superadmin(info)
        if len(password) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres.")
        granja = Granja.objects.filter(pk=granja_id, activo=True).first()
        if not granja:
            raise ValueError("Granja no encontrada o inactiva.")
        rol = Rol.objects.filter(codigo=rol_codigo, activo=True).first()
        if not rol:
            raise ValueError(f"Rol '{rol_codigo}' no existe.")
        if rol.codigo == Rol.SUPERADMIN:
            raise ValueError("No puedes crear otro superadministrador desde aquí.")
        if Usuario.objects.filter(username=username).exists():
            raise ValueError("El username ya existe.")
        if email and Usuario.objects.filter(email=email).exists():
            raise ValueError("El email ya está registrado.")
        nuevo = Usuario(
            username=username, email=email, granja=granja,
            nombres=nombres, apellidos=apellidos, telefono=telefono,
            activo=True, is_active=True,
        )
        nuevo.set_password(password)
        nuevo.save()
        nuevo.roles.add(rol)
        Auditoria.objects.create(
            granja=granja, usuario=user, usuario_texto=user.username,
            accion="crear", modelo="Usuario", objeto_id=str(nuevo.id),
            detalle={"username": username, "rol": rol_codigo},
        )
        return nuevo

    @strawberry.mutation
    def actualizar_usuario(
        self, info: Info, id: strawberry.ID,
        nombres: Optional[str] = None, apellidos: Optional[str] = None,
        telefono: Optional[str] = None, email: Optional[str] = None,
        activo: Optional[bool] = None, rol_codigo: Optional[str] = None,
    ) -> Optional[UsuarioType]:
        requerir_superadmin(info)
        objetivo = Usuario.objects.filter(pk=id).first()
        if not objetivo:
            return None
        for campo, valor in [
            ("nombres", nombres), ("apellidos", apellidos),
            ("telefono", telefono), ("email", email), ("activo", activo),
        ]:
            if valor is not None:
                setattr(objetivo, campo, valor)
        if rol_codigo:
            rol = Rol.objects.filter(codigo=rol_codigo).first()
            if rol and rol.codigo != Rol.SUPERADMIN:
                objetivo.roles.set([rol])
        objetivo.save()
        _auditar(
            info, accion="editar", modelo="Usuario", objeto_id=objetivo.pk,
            detalle={
                "username": objetivo.username,
                "activo": objetivo.activo,
            },
            granja=objetivo.granja,
        )
        return objetivo

    @strawberry.mutation
    def eliminar_usuario(self, info: Info, id: strawberry.ID) -> bool:
        user = requerir_superadmin(info)
        objetivo = Usuario.objects.filter(pk=id).first()
        if not objetivo:
            return False
        if objetivo.pk == user.pk:
            raise ValueError("No puedes eliminar tu propia cuenta.")
        username = objetivo.username
        granja = objetivo.granja
        objetivo.delete()
        _auditar(
            info, accion="eliminar", modelo="Usuario", objeto_id=id,
            detalle={"username": username}, granja=granja,
        )
        return True

    # ---- AUTENTICACIÓN DE CLIENTES ----
    @strawberry.mutation
    def login_cliente(
        self, info: Info, email: str, password: str,
        granja_id: Optional[strawberry.ID] = None,
    ) -> LoginClientePayload:
        """
        Login de cliente. Si el email existe en varias granjas,
        es obligatorio pasar `granja_id` para desambiguar.
        """
        clientes = (
            Cliente.objects
            .filter(
                email__iexact=email.strip(),
                activo=True,
                puede_loguearse=True,
            )
            .select_related("granja")
            .order_by("id")
        )

        if granja_id:
            clientes = clientes.filter(granja_id=granja_id)
        else:
            count = clientes.count()
            if count > 1:
                raise ValueError(
                    "Este correo está registrado en varias granjas. "
                    "Especifica 'granja_id' para iniciar sesión."
                )

        cliente = next(
            (
                c for c in clientes
                if c.password_hash and check_password(password, c.password_hash)
            ),
            None,
        )
        if not cliente:
            raise ValueError("Correo o contraseña inválidos.")
        if cliente.granja and not cliente.granja.activo:
            raise ValueError(
                "El portal de esta granja está temporalmente suspendido."
            )

        _auditar(
            info, accion="login", modelo="Cliente", objeto_id=cliente.pk,
            detalle={"email": cliente.email}, granja=cliente.granja,
            usuario_texto=cliente.email,
        )
        tokens = _tokens_cliente(cliente)
        return LoginClientePayload(
            access=tokens["access"],
            refresh=tokens["refresh"],
            cliente=cliente,
        )
    @strawberry.mutation
    def solicitar_activacion_cliente(
        self, granja_id: strawberry.ID, email: str, dni: str, telefono: str
    ) -> bool:
        email_limpio = email.strip()
        clientes = Cliente.objects.filter(
            granja_id=granja_id, email__iexact=email_limpio, dni=dni.strip(), activo=True,
        )
        cliente = next(
            (c for c in clientes if _digitos(c.telefono) == _digitos(telefono)),
            None,
        )
        if not cliente:
            return True

        ahora = timezone.now()
        reciente = ClienteActivacion.objects.filter(
            cliente=cliente, usado_en__isnull=True,
            creado_en__gte=ahora - timedelta(seconds=60),
        ).exists()
        if reciente:
            return True

        ClienteActivacion.objects.filter(cliente=cliente).delete()
        codigo = f"{secrets.randbelow(1_000_000):06d}"
        activacion = ClienteActivacion.objects.create(
            cliente=cliente,
            codigo_hash=make_password(codigo),
            expira_en=ahora + timedelta(minutes=10),
        )
        try:
            enviados = send_mail(
                subject="Código para activar tu cuenta de AVICONTROL",
                message=(
                    f"Tu código de activación es: {codigo}\n\n"
                    "Vence en 10 minutos. Si no solicitaste este código, ignora este mensaje."
                ),
                from_email=None,
                recipient_list=[cliente.email],
                fail_silently=False,
            )
            if not enviados:
                raise RuntimeError("El correo no fue aceptado por el backend de email.")
        except Exception:
            # No filtramos al atacante: silenciamos para no revelar existencia
            activacion.delete()
            return True
        return True

    @strawberry.mutation
    def confirmar_activacion_cliente(
        self, email: str, codigo: str, password: str
    ) -> LoginClientePayload:
        if len(password) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres.")
        email_limpio = email.strip()
        ahora = timezone.now()
        payload = None
        with transaction.atomic():
            activaciones = ClienteActivacion.objects.filter(
                cliente__email__iexact=email_limpio, cliente__activo=True,
                usado_en__isnull=True, expira_en__gt=ahora, intentos__lt=5,
            ).select_for_update().select_related("cliente")
            candidatos = list(activaciones)
            activacion = next(
                (a for a in candidatos if check_password(codigo.strip(), a.codigo_hash)),
                None,
            )
            if not activacion:
                # FIX: incrementar intentos en TODAS las candidatas para no dejar
                # ventanas abiertas si hay múltiples granjas con el mismo email.
                for a in candidatos:
                    a.intentos += 1
                    if a.intentos >= 5:
                        a.usado_en = ahora
                    a.save(update_fields=["intentos", "usado_en"])
            else:
                cliente = activacion.cliente
                cliente.password_hash = make_password(password)
                cliente.puede_loguearse = True
                cliente.save(update_fields=["password_hash", "puede_loguearse"])
                activacion.usado_en = ahora
                activacion.save(update_fields=["usado_en"])
                tokens = _tokens_cliente(cliente)
                payload = LoginClientePayload(
                    access=tokens["access"], refresh=tokens["refresh"], cliente=cliente
                )
        if payload is None:
            raise ValueError("El código es inválido o expiró.")
        return payload

    @strawberry.mutation
    def registro_cliente(
        self, granja_id: strawberry.ID, nombres: str, apellidos: str,
        dni: str, telefono: str, email: str, password: str,
    ) -> LoginClientePayload:
        if len(password) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres.")
        if not Granja.objects.filter(pk=granja_id, activo=True).exists():
            raise ValueError("Granja no encontrada o inactiva.")
        email = email.strip().lower()
        dni = dni.strip()
        if Cliente.objects.filter(email__iexact=email).exists():
            raise ValueError("Ese correo ya está asociado a un cliente. Usa «Activar cuenta».")
        if Cliente.objects.filter(granja_id=granja_id, dni=dni).exists():
            raise ValueError("Ya existe un cliente con ese DNI.")
        cliente = Cliente.objects.create(
            granja_id=granja_id, nombres=nombres, apellidos=apellidos,
            dni=dni, telefono=telefono, email=email, direccion="",
            password_hash=make_password(password), puede_loguearse=True, activo=True,
        )
        tokens = _tokens_cliente(cliente)
        return LoginClientePayload(access=tokens["access"], refresh=tokens["refresh"], cliente=cliente)

    # ---- PEDIDO CLIENTE ----
    @strawberry.mutation
    def crear_pedido_cliente(
        self, info: Info,
        granja_id: Optional[strawberry.ID] = None,
        huevos: Optional[List[DetalleInput]] = None,
        abono: Optional[List[LineaAbonoPedidoInput]] = None,
        nombres: Optional[str] = None,
        apellidos: Optional[str] = None,
        dni: Optional[str] = None,
        telefono: Optional[str] = None,
        email: Optional[str] = None,
        direccion: Optional[str] = None,
    ) -> PedidoClientePayload:
        huevos = huevos or []
        abono = abono or []
        if not huevos and not abono:
            raise ValueError("Agrega al menos un producto al pedido.")

        cliente_autenticado = _cliente_desde_request(info.context.request)
        if cliente_autenticado:
            granja = cliente_autenticado.granja
            if granja_id and str(granja.pk) != str(granja_id):
                raise ValueError("Solo puedes pedir productos de tu granja.")
            if not granja.activo:
                raise ValueError("Esta granja no está recibiendo pedidos por el momento.")
        else:
            if not granja_id or not all([nombres, apellidos, dni, telefono]):
                raise ValueError("Inicia sesión o completa tus datos de contacto.")
            granja = Granja.objects.filter(pk=granja_id, activo=True).first()
            if not granja:
                raise ValueError("La granja seleccionada no está disponible.")
            existente = Cliente.objects.filter(granja=granja, dni=dni.strip()).first()
            if existente:
                raise ValueError(
                    "Ya existe una cuenta con ese DNI en esta granja. "
                    "Inicia sesión o activa tu cuenta para pedir a tu nombre."
                )

        fecha_pedido = timezone.localdate()
        pedido = None
        venta_abono = None
        total = Decimal("0")
        with transaction.atomic():
            if cliente_autenticado:
                cliente = cliente_autenticado
            else:
                cliente = Cliente.objects.create(
                    granja=granja, nombres=nombres.strip(), apellidos=apellidos.strip(),
                    dni=dni.strip(), telefono=telefono.strip(),
                    email=(email or "").strip() or None,
                    direccion=(direccion or "").strip(), activo=True,
                )

            if huevos:
                pedido = Pedido.objects.create(
                    granja=granja, cliente=cliente, fecha_pedido=fecha_pedido,
                    estado="pendiente",
                )
                for linea in huevos:
                    producto = Producto.objects.select_for_update().filter(
                        pk=linea.producto_id, granja=granja, activo=True, tipo="huevo",
                    ).first()
                    if not producto:
                        raise ValueError("Uno de los productos de huevo ya no está disponible.")
                    cantidad = Decimal(linea.cantidad)
                    if cantidad <= 0 or producto.stock < cantidad:
                        raise ValueError(f"Stock insuficiente para '{producto.nombre}'.")
                    tarifa = TarifaProducto.objects.filter(
                        producto=producto, activo=True, fecha_inicio__lte=fecha_pedido,
                    ).filter(
                        Q(fecha_fin__isnull=True) | Q(fecha_fin__gte=fecha_pedido)
                    ).order_by("-fecha_inicio").first()
                    DetallePedido.objects.create(
                        pedido=pedido, producto=producto, cantidad=cantidad,
                        precio_unitario=tarifa.precio if tarifa else producto.precio_unitario,
                    )
                pedido.recalcular_total()
                total += pedido.total

            if abono:
                lineas_abono = [{
                    "producto_id": linea.producto_id,
                    "unidad_vendida": linea.unidad_vendida,
                    "cantidad": linea.cantidad,
                } for linea in abono]
                venta_abono = registrar_venta(
                    granja=granja, fecha=fecha_pedido, lineas=lineas_abono,
                    metodo_pago="credito", cliente_id=cliente.pk,
                    monto_recibido=Decimal("0"), usuario=None,
                )
                total += venta_abono.total

        if pedido:
            pedido = Pedido.objects.select_related("cliente").prefetch_related("detalles__producto").get(pk=pedido.pk)
        if venta_abono:
            venta_abono = VentaGallinaza.objects.select_related("cliente").prefetch_related("detalles__producto", "pagos").get(pk=venta_abono.pk)
        return PedidoClientePayload(pedido_huevos=pedido, pedido_abono=venta_abono, total=total)

    # ---- CLIENTES ----
    @strawberry.mutation
    def crear_cliente(
        self, info: Info, nombres: str, apellidos: str, dni: str, telefono: str,
        email: Optional[str] = None, direccion: str = "",
        razon_social: str = "", nit: str = "", tipo_cliente: str = "persona",
    ) -> ClienteType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        if tipo_cliente not in dict(Cliente.TIPOS_CLIENTE):
            raise ValueError("Tipo de cliente inválido.")
        if Cliente.objects.filter(granja=granja, dni=dni).exists():
            raise ValueError("Ya existe un cliente con ese DNI en esta granja.")
        return Cliente.objects.create(
            granja=granja, nombres=nombres, apellidos=apellidos, dni=dni,
            telefono=telefono, email=email, direccion=direccion,
            razon_social=razon_social, nit=nit, tipo_cliente=tipo_cliente,
        )

    @strawberry.mutation
    def crear_cliente_rapido(
        self, info: Info,
        nombres: str,
        apellidos: str,
        dni: str,
        telefono: str = "000000",
        email: Optional[str] = None,
    ) -> ClienteType:
        """Creación rápida de cliente desde el POS (solo datos esenciales)."""
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)

        dni = dni.strip()
        if not dni:
            raise ValueError("El DNI es obligatorio.")
        if Cliente.objects.filter(granja=granja, dni=dni).exists():
            raise ValueError("Ya existe un cliente con ese DNI en esta granja.")

        return Cliente.objects.create(
            granja=granja,
            nombres=nombres.strip(),
            apellidos=apellidos.strip(),
            dni=dni,
            telefono=telefono.strip() or "000000",
            email=(email or "").strip() or None,
            direccion="",
            activo=True,
        )

    @strawberry.mutation
    def actualizar_cliente(
        self, info: Info, id: strawberry.ID,
        nombres: Optional[str] = None, apellidos: Optional[str] = None,
        telefono: Optional[str] = None, email: Optional[str] = None,
        direccion: Optional[str] = None,
        razon_social: Optional[str] = None, nit: Optional[str] = None,
        tipo_cliente: Optional[str] = None,
    ) -> Optional[ClienteType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        cliente = Cliente.objects.filter(pk=id, granja=granja).first()
        if not cliente:
            return None
        if tipo_cliente is not None and tipo_cliente not in dict(Cliente.TIPOS_CLIENTE):
            raise ValueError("Tipo de cliente inválido.")
        for campo, valor in [
            ("nombres", nombres), ("apellidos", apellidos),
            ("telefono", telefono), ("email", email), ("direccion", direccion),
            ("razon_social", razon_social), ("nit", nit), ("tipo_cliente", tipo_cliente),
        ]:
            if valor is not None:
                setattr(cliente, campo, valor)
        cliente.save()
        return cliente

    @strawberry.mutation
    def eliminar_cliente(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        cliente = Cliente.objects.filter(pk=id, granja=granja).first()
        if not cliente:
            return False
        try:
            cliente.delete()
        except ProtectedError:
            cliente.activo = False
            cliente.puede_loguearse = False
            cliente.save(update_fields=["activo", "puede_loguearse"])
        return True

    # ---- GRANJAS ----
    @strawberry.mutation
    def crear_granja(
        self, info: Info, nombre: str, codigo: str, ubicacion: str,
        telefono: str = "", email: str = "",
        razon_social: Optional[str] = None, nit: Optional[str] = None,
        propietario: Optional[str] = None,
        logo_url: Optional[str] = None, imagen_hero_url: Optional[str] = None,
    ) -> GranjaType:
        requerir_superadmin(info)
        if Granja.objects.filter(nombre=nombre).exists():
            raise ValueError("Ya existe una granja con ese nombre.")
        if Granja.objects.filter(codigo=codigo).exists():
            raise ValueError("Ya existe una granja con ese código.")
        return Granja.objects.create(
            nombre=nombre, codigo=codigo, ubicacion=ubicacion,
            telefono=telefono, email=email,
            razon_social=razon_social, nit=nit, propietario=propietario,
            logo_url=logo_url, imagen_hero_url=imagen_hero_url,
        )

    @strawberry.mutation
    def actualizar_granja(
        self, info: Info, id: strawberry.ID, nombre: Optional[str] = None,
        ubicacion: Optional[str] = None, telefono: Optional[str] = None,
        email: Optional[str] = None, activo: Optional[bool] = None,
        razon_social: Optional[str] = None, nit: Optional[str] = None,
        propietario: Optional[str] = None,
        logo_url: Optional[str] = None, imagen_hero_url: Optional[str] = None,
    ) -> Optional[GranjaType]:
        requerir_superadmin(info)
        granja = Granja.objects.filter(pk=id).first()
        if not granja:
            return None
        if nombre and Granja.objects.filter(nombre=nombre).exclude(pk=granja.pk).exists():
            raise ValueError("Ya existe una granja con ese nombre.")
        for campo, valor in [
            ("nombre", nombre), ("ubicacion", ubicacion),
            ("telefono", telefono), ("email", email), ("activo", activo),
            ("razon_social", razon_social), ("nit", nit), ("propietario", propietario),
            ("logo_url", logo_url), ("imagen_hero_url", imagen_hero_url),
        ]:
            if valor is not None:
                setattr(granja, campo, valor)
        granja.save()
        return granja

    @strawberry.mutation
    def cambiar_estado_granja(
        self, info: Info, id: strawberry.ID, activo: bool
    ) -> Optional[GranjaType]:
        user = requerir_superadmin(info)
        granja = Granja.objects.filter(pk=id).first()
        if not granja:
            return None
        if granja.activo == activo:
            return granja
        granja.activo = activo
        granja.save(update_fields=["activo"])
        Auditoria.objects.create(
            granja=granja, usuario=user, usuario_texto=user.username,
            accion="editar", modelo="Granja", objeto_id=str(granja.id),
            detalle={"activo": activo},
        )
        return granja

    # ---- GALPONES ----
    @strawberry.mutation
    def crear_galpon(
        self, info: Info, granja_id: strawberry.ID, codigo: str, capacidad_aves: int
    ) -> GalponType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        requerir_acceso_granja(info, granja_id)
        granja = Granja.objects.filter(pk=granja_id).first()
        if not granja:
            raise ValueError("La granja no existe.")
        if capacidad_aves <= 0:
            raise ValueError("La capacidad del galpón debe ser mayor a cero.")
        if Galpon.objects.filter(granja=granja, codigo=codigo).exists():
            raise ValueError(f"Ya existe un galpón con el código '{codigo}' en esta granja.")
        return Galpon.objects.create(granja=granja, codigo=codigo, capacidad_aves=capacidad_aves)

    # ---- LOTES ----
    @strawberry.mutation
    def crear_lote(
        self, info: Info, galpon_id: strawberry.ID, codigo: str, raza: str,
        fecha_ingreso: date, cantidad_aves: int, estado: str = "activo",
        etapa: str = "cria", fecha_nacimiento: Optional[date] = None,
    ) -> LoteType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        granja, galpon = _granja_de_galpon(galpon_id)
        requerir_acceso_granja(info, granja.pk)
        etapas_validas = {e[0] for e in Lote.ETAPAS}
        if etapa not in etapas_validas:
            raise ValueError(f"Etapa inválida: {etapa}")
        if cantidad_aves <= 0:
            raise ValueError("La cantidad inicial de aves debe ser mayor a cero.")
        aves_ocupadas = galpon.aves_actuales
        capacidad_disponible = max(0, galpon.capacidad_aves - aves_ocupadas)
        if cantidad_aves > capacidad_disponible:
            raise ValueError(
                f"La cantidad ({cantidad_aves}) supera la capacidad disponible del galpón "
                f"'{galpon.codigo}': {capacidad_disponible} aves disponibles "
                f"de {galpon.capacidad_aves}."
            )
        if Lote.objects.filter(granja=granja, codigo=codigo).exists():
            raise ValueError(f"Ya existe un lote con el código '{codigo}' en esta granja.")
        with transaction.atomic():
            lote = Lote.objects.create(
                granja=granja, galpon=galpon, codigo=codigo, raza=raza,
                fecha_ingreso=fecha_ingreso, fecha_nacimiento=fecha_nacimiento,
                cantidad_aves=cantidad_aves, estado=estado, etapa=etapa,
            )
            MovimientoAve.objects.create(
                lote=lote, galpon=galpon, tipo="ingreso",
                cantidad=cantidad_aves, fecha=fecha_ingreso,
                motivo="Ingreso inicial al lote",
            )
        return lote

    @strawberry.mutation
    def registrar_movimiento_ave(
        self, info: Info, lote_id: strawberry.ID, tipo: str,
        cantidad: int, fecha: date, motivo: str = "",
        lote_destino_id: Optional[strawberry.ID] = None,
    ) -> MovimientoAveType:
        usuario = requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        lote = Lote.objects.select_related("granja", "galpon").filter(pk=lote_id).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        if not usuario.es_superadmin and str(usuario.granja_id) != str(lote.granja_id):
            raise ValueError("No tienes permiso para registrar movimientos en este lote.")
        tipos_validos = {t[0] for t in MovimientoAve.TIPOS}
        if tipo not in tipos_validos:
            raise ValueError(f"Tipo inválido: {tipo}")
        if cantidad <= 0:
            raise ValueError("La cantidad debe ser mayor a 0.")
        if tipo in ["muerte", "venta", "traslado_salida", "descarte"]:
            if cantidad > lote.aves_actuales:
                raise ValueError(
                    f"No puedes sacar {cantidad} aves del lote '{lote.codigo}'. "
                    f"Solo hay {lote.aves_actuales} disponibles."
                )
        destino = None
        if tipo == "traslado_salida":
            if not lote_destino_id:
                raise ValueError("Debes indicar el lote destino para un traslado.")
            destino = Lote.objects.select_related("granja").filter(pk=lote_destino_id).first()
            if not destino:
                raise ValueError("Lote destino no encontrado.")
            if not usuario.es_superadmin and str(usuario.granja_id) != str(destino.granja_id):
                raise ValueError("No tienes permiso para usar el lote destino.")
            if destino.granja_id != lote.granja_id:
                raise ValueError("El lote destino debe pertenecer a la misma granja.")
            if destino.pk == lote.pk:
                raise ValueError("El lote destino no puede ser el mismo lote.")
        with transaction.atomic():
            mov = MovimientoAve.objects.create(
                lote=lote, galpon=lote.galpon, tipo=tipo,
                cantidad=cantidad, fecha=fecha, motivo=motivo,
                lote_destino=destino,
            )
            if tipo == "traslado_salida" and destino:
                MovimientoAve.objects.create(
                    lote=destino, galpon=destino.galpon,
                    tipo="traslado_entrada", cantidad=cantidad,
                    fecha=fecha, motivo=f"Traslado desde {lote.codigo}",
                    lote_destino=lote,
                )
        return mov

    @strawberry.mutation
    def ajustar_aves(
        self, info: Info, lote_id: strawberry.ID, cantidad: int,
        fecha: date, motivo: str,
    ) -> MovimientoAveType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        if cantidad == 0:
            raise ValueError("La cantidad debe ser distinta de 0.")
        if cantidad < 0 and abs(cantidad) > lote.aves_actuales:
            raise ValueError(f"No puedes restar {abs(cantidad)} aves. Solo hay {lote.aves_actuales}.")
        tipo = "ajuste_positivo" if cantidad > 0 else "ajuste_negativo"
        return MovimientoAve.objects.create(
            lote=lote, galpon=lote.galpon,
            tipo=tipo, cantidad=abs(cantidad), fecha=fecha, motivo=motivo,
        )

    @strawberry.mutation
    def avanzar_etapa_lote(self, info: Info, lote_id: strawberry.ID) -> LoteType:
        usuario = requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        lote = Lote.objects.select_related("granja").filter(pk=lote_id).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        if not usuario.es_superadmin and str(usuario.granja_id) != str(lote.granja_id):
            raise ValueError("No tienes permiso para avanzar la etapa de este lote.")
        orden = ["cria", "recria", "postura", "descarte"]
        try:
            idx = orden.index(lote.etapa)
        except ValueError:
            raise ValueError(f"Etapa actual desconocida: {lote.etapa}")
        if idx >= len(orden) - 1:
            raise ValueError("El lote ya está en la última etapa (descarte).")
        lote.etapa = orden[idx + 1]
        if lote.etapa == "postura" and lote.estado == "activo":
            lote.estado = "en_produccion"
        lote.save(update_fields=["etapa", "estado"])
        return lote

    @strawberry.mutation
    def actualizar_lote(
        self, info: Info, id: strawberry.ID, estado: Optional[str] = None,
        cantidad_aves: Optional[int] = None,
    ) -> Optional[LoteType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=id, granja=granja).first()
        if not lote:
            return None
        if estado is not None:
            lote.estado = estado
        if cantidad_aves is not None:
            lote.cantidad_aves = cantidad_aves
        lote.save()
        return lote

    # ---- CONSUMOS ----
    @strawberry.mutation
    def registrar_consumo(
        self, info: Info, lote_id: strawberry.ID, insumo_id: strawberry.ID,
        fecha: date, cantidad: Decimal, observaciones: str = "",
    ) -> ConsumoInsumoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        insumo = Insumo.objects.filter(pk=insumo_id, granja=granja).first()
        if not insumo:
            raise ValueError("Insumo no encontrado.")
        if insumo.tipo != "alimento":
            raise ValueError("Solo puedes registrar consumo de insumos de tipo 'alimento'.")
        if cantidad is None or cantidad <= 0:
            raise ValueError("La cantidad consumida debe ser mayor que cero.")
        with transaction.atomic():
            insumo = Insumo.objects.select_for_update().get(pk=insumo.pk)
            consumo = ConsumoInsumo.objects.select_for_update().filter(
                lote=lote, insumo=insumo, fecha=fecha
            ).first()
            if consumo:
                diferencia = cantidad - consumo.cantidad
                if diferencia > 0 and insumo.stock < diferencia:
                    raise ValueError(f"Stock insuficiente de '{insumo.nombre}'.")
                consumo.cantidad = cantidad
                consumo.observaciones = observaciones
                consumo.save(update_fields=["cantidad", "observaciones"])
                if diferencia != 0:
                    Insumo.objects.filter(pk=insumo.pk).update(stock=F("stock") - diferencia)
                    _registrar_movimiento_stock(
                        granja, "entrada" if diferencia < 0 else "salida", "consumo",
                        abs(diferencia), insumo=insumo,
                        referencia=f"Consumo lote {lote.codigo} ({fecha})",
                    )
            else:
                if insumo.stock < cantidad:
                    raise ValueError(f"Stock insuficiente de '{insumo.nombre}'.")
                consumo = ConsumoInsumo.objects.create(
                    granja=granja, lote=lote, insumo=insumo, fecha=fecha,
                    cantidad=cantidad, observaciones=observaciones,
                )
                Insumo.objects.filter(pk=insumo.pk).update(stock=F("stock") - cantidad)
                _registrar_movimiento_stock(
                    granja, "salida", "consumo", cantidad, insumo=insumo,
                    referencia=f"Consumo lote {lote.codigo} ({fecha})",
                )
        return consumo

    @strawberry.mutation
    def eliminar_consumo(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        with transaction.atomic():
            consumo = ConsumoInsumo.objects.select_for_update().filter(
                pk=id, granja=granja
            ).first()
            if not consumo:
                return False
            Insumo.objects.filter(pk=consumo.insumo_id).update(stock=F("stock") + consumo.cantidad)
            _registrar_movimiento_stock(
                granja, "entrada", "devolucion", consumo.cantidad,
                insumo=consumo.insumo, referencia=f"Reverso consumo #{consumo.pk}",
            )
            consumo.delete()
        return True

    # ---- MEDICAMENTOS EN ALIMENTO ----
    @strawberry.mutation
    def crear_medicamento_alimento(
        self, info: Info, alimento_id: strawberry.ID, medicamento_id: strawberry.ID,
        dosis_por_kg: Decimal, fecha_inicio: date, periodo_retiro_dias: int = 0,
        fecha_fin: Optional[date] = None, observaciones: str = "",
    ) -> MedicamentoEnAlimentoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        alimento = Insumo.objects.filter(pk=alimento_id, granja=granja, tipo="alimento").first()
        if not alimento:
            raise ValueError("Alimento no encontrado o no es de tipo alimento.")
        medicamento = Insumo.objects.filter(pk=medicamento_id, granja=granja, tipo="medicamento").first()
        if not medicamento:
            raise ValueError("Medicamento no encontrado o no es de tipo medicamento.")
        if fecha_fin and fecha_fin < fecha_inicio:
            raise ValueError("La fecha de fin no puede ser anterior a la de inicio.")
        return MedicamentoEnAlimento.objects.create(
            granja=granja, alimento=alimento, medicamento=medicamento,
            dosis_por_kg=dosis_por_kg, fecha_inicio=fecha_inicio,
            fecha_fin=fecha_fin, periodo_retiro_dias=periodo_retiro_dias,
            observaciones=observaciones,
        )

    @strawberry.mutation
    def eliminar_medicamento_alimento(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        granja = _granja_por_defecto(info)
        eliminado, _ = MedicamentoEnAlimento.objects.filter(pk=id, granja=granja).delete()
        return eliminado > 0

    # ---- PRODUCCIÓN ----
    @strawberry.mutation
    def registrar_produccion(
        self, info: Info, lote_id: strawberry.ID, fecha: date,
        huevos_primera: int = 0, huevos_segunda: int = 0,
        huevos_tercera: int = 0, huevos_descartados: int = 0,
    ) -> ProduccionType:
        usuario = requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        lote = Lote.objects.select_related("granja").filter(pk=lote_id).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        if not usuario.es_superadmin and str(usuario.granja_id) != str(lote.granja_id):
            raise ValueError("No tienes permiso para registrar producción en este lote.")
        with transaction.atomic():
            existente = Produccion.objects.select_for_update().filter(
                lote=lote, fecha=fecha
            ).first()
            anteriores = (
                existente.huevos_primera, existente.huevos_segunda,
                existente.huevos_tercera, existente.huevos_descartados,
            ) if existente else (0, 0, 0, 0)
            produccion, created = Produccion.objects.update_or_create(
                lote=lote, fecha=fecha,
                defaults={
                    "granja": lote.granja,
                    "huevos_primera": huevos_primera,
                    "huevos_segunda": huevos_segunda,
                    "huevos_tercera": huevos_tercera,
                    "huevos_descartados": huevos_descartados,
                },
            )

            def aplicar_stock(calidad, delta_huevos):
                if delta_huevos == 0:
                    return
                productos = Producto.objects.select_for_update().filter(
                    granja=lote.granja, tipo="huevo", calidad=calidad, activo=True
                )
                for prod in productos:
                    if prod.presentacion == "maple_30":
                        unidades = Decimal(delta_huevos) / Decimal("30")
                    elif prod.presentacion == "caja_360":
                        unidades = Decimal(delta_huevos) / Decimal("360")
                    elif prod.presentacion == "bandeja_12":
                        unidades = Decimal(delta_huevos) / Decimal("12")
                    else:
                        unidades = Decimal(delta_huevos)
                    if unidades == 0:
                        continue
                    if unidades < 0 and prod.stock + unidades < 0:
                        raise ValueError(
                            f"No se puede reducir la producción: stock insuficiente de '{prod.nombre}'."
                        )
                    Producto.objects.filter(pk=prod.pk).update(stock=F("stock") + unidades)
                    _registrar_movimiento_stock(
                        lote.granja,
                        "entrada" if unidades > 0 else "salida",
                        "produccion", abs(unidades), producto=prod,
                        referencia=f"Producción {fecha} ({calidad})",
                    )

            aplicar_stock("primera", huevos_primera - anteriores[0])
            aplicar_stock("segunda", huevos_segunda - anteriores[1])
            aplicar_stock("tercera", huevos_tercera - anteriores[2])
        return produccion

    # ---- PRODUCTOS ----
       # ---- PRODUCTOS ----
    @strawberry.mutation
    def crear_producto(
        self, info: Info, nombre: str, presentacion: str, calidad: str,
        precio_unitario: Decimal, stock: Decimal = Decimal("0"),
        stock_minimo: Decimal = Decimal("0"),
        tipo: str = "huevo", unidad_medida: str = "unidad",
        imagen: Optional[Upload] = None,
    ) -> ProductoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)

        # 🚨 Validar duplicados activos por (tipo, calidad, presentacion)
        existente = Producto.objects.filter(
            granja=granja, tipo=tipo, calidad=calidad,
            presentacion=presentacion, activo=True,
        ).first()
        if existente:
            raise ValueError(
                f"Ya existe un producto activo con esa combinación "
                f"tipo='{tipo}', calidad='{calidad}', presentación='{presentacion}': "
                f"'{existente.nombre}' (ID {existente.id}). "
                f"Edita ese producto en lugar de crear uno nuevo, o desactívalo primero."
            )

        archivo_imagen = _preparar_imagen(imagen, "producto") if imagen else None
        with transaction.atomic():
            producto = Producto.objects.create(
                granja=granja, nombre=nombre, tipo=tipo,
                presentacion=presentacion, calidad=calidad,
                unidad_medida=unidad_medida,
                precio_unitario=precio_unitario,
                stock=stock, stock_minimo=stock_minimo,
            )
            if stock is not None and stock > 0:
                _registrar_movimiento_stock(
                    granja, "entrada", "ajuste_manual", stock,
                    producto=producto, referencia="Stock inicial",
                )
            if archivo_imagen:
                producto.imagen.save(archivo_imagen.name, archivo_imagen, save=False)
                producto.save()

        _auditar(
            info, accion="crear", modelo="Producto", objeto_id=producto.pk,
            detalle={"nombre": producto.nombre, "stock": str(producto.stock)},
            granja=granja,
        )
        return producto

    @strawberry.mutation
    def actualizar_producto(
        self, info: Info, id: strawberry.ID, precio_unitario: Optional[Decimal] = None,
        stock: Optional[Decimal] = None, stock_minimo: Optional[Decimal] = None,
        activo: Optional[bool] = None, imagen: Optional[Upload] = None,
    ) -> Optional[ProductoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        with transaction.atomic():
            producto = Producto.objects.select_for_update().filter(
                pk=id, granja=granja
            ).first()
            if not producto:
                return None
            for campo, valor in [
                ("precio_unitario", precio_unitario),
                ("stock_minimo", stock_minimo),
                ("activo", activo),
            ]:
                if valor is not None:
                    setattr(producto, campo, valor)
            if stock is not None:
                if stock < 0:
                    raise ValueError("El stock no puede ser negativo.")
                diferencia = stock - producto.stock
                if diferencia != 0:
                    producto.stock = stock
                    _registrar_movimiento_stock(
                        granja, "ajuste", "ajuste_manual", abs(diferencia),
                        producto=producto, referencia="Ajuste manual de producto",
                    )
            if imagen:
                archivo_imagen = _preparar_imagen(imagen, "producto")
                producto.imagen.save(archivo_imagen.name, archivo_imagen, save=False)
            producto.save()
        _auditar(
            info, accion="editar", modelo="Producto", objeto_id=producto.pk,
            detalle={
                "stock": str(producto.stock),
                "precio_unitario": str(producto.precio_unitario),
                "activo": producto.activo,
            },
            granja=granja,
        )
        return producto

    @strawberry.mutation
    def eliminar_producto(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        producto = Producto.objects.filter(pk=id, granja=granja).first()
        if not producto:
            return False
        nombre = producto.nombre
        eliminado, _ = Producto.objects.filter(pk=id, granja=granja).delete()
        if eliminado > 0:
            _auditar(
                info, accion="eliminar", modelo="Producto", objeto_id=id,
                detalle={"nombre": nombre}, granja=granja,
            )
        return eliminado > 0

    # ---- TARIFAS ----
    @strawberry.mutation
    def crear_tarifa_producto(
        self, info: Info, producto_id: strawberry.ID, precio: Decimal,
        fecha_inicio: date, fecha_fin: Optional[date] = None,
        tipo: str = "temporada", nombre_temporada: str = "",
    ) -> TarifaProductoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        producto = Producto.objects.filter(pk=producto_id, granja=granja).first()
        if not producto:
            raise ValueError("Producto no encontrado.")
        if fecha_fin and fecha_fin < fecha_inicio:
            raise ValueError("La fecha de fin no puede ser anterior a la de inicio.")
        return TarifaProducto.objects.create(
            granja=producto.granja, producto=producto,
            precio=precio, fecha_inicio=fecha_inicio, fecha_fin=fecha_fin,
            tipo=tipo, nombre_temporada=nombre_temporada,
        )

    @strawberry.mutation
    def eliminar_tarifa_producto(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        eliminado, _ = TarifaProducto.objects.filter(pk=id, granja=granja).delete()
        return eliminado > 0

    # ---- INSUMOS ----
    @strawberry.mutation
    def crear_insumo(
        self, info: Info, nombre: str, tipo: str, presentacion: str = "",
        stock: Decimal = Decimal("0"), stock_minimo: Decimal = Decimal("0"),
        precio_unitario: Decimal = Decimal("0"),
        fecha_vencimiento: Optional[date] = None,
    ) -> InsumoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        nombre = (nombre or "").strip()
        if not nombre:
            raise ValueError("El nombre del insumo es obligatorio.")
        if len(nombre) > 120:
            raise ValueError("El nombre no puede superar los 120 caracteres.")
        if tipo not in {t[0] for t in Insumo.TIPOS}:
            raise ValueError(f"Tipo de insumo inválido: {tipo}.")
        stock = Decimal(stock or 0)
        stock_minimo = Decimal(stock_minimo or 0)
        precio_unitario = Decimal(precio_unitario or 0)
        if stock < 0:
            raise ValueError("El stock no puede ser negativo.")
        if stock_minimo < 0:
            raise ValueError("El stock mínimo no puede ser negativo.")
        if precio_unitario < 0:
            raise ValueError("El precio unitario no puede ser negativo.")
        presentacion = (presentacion or "").strip()
        with transaction.atomic():
            insumo = Insumo.objects.create(
                granja=granja, nombre=nombre, tipo=tipo, presentacion=presentacion,
                stock=stock, stock_minimo=stock_minimo,
                precio_unitario=precio_unitario, fecha_vencimiento=fecha_vencimiento,
            )
            if stock > 0:
                _registrar_movimiento_stock(
                    granja, "entrada", "ajuste_manual", stock,
                    insumo=insumo, referencia="Stock inicial",
                )
        _auditar(
            info, accion="crear", modelo="Insumo", objeto_id=insumo.pk,
            detalle={"nombre": insumo.nombre, "stock": str(insumo.stock)},
            granja=granja,
        )
        return insumo

    @strawberry.mutation
    def actualizar_insumo(
        self, info: Info, id: strawberry.ID,
        nombre: Optional[str] = None, tipo: Optional[str] = None,
        presentacion: Optional[str] = None, stock: Optional[Decimal] = None,
        stock_minimo: Optional[Decimal] = None,
        precio_unitario: Optional[Decimal] = None,
        fecha_vencimiento: Optional[date] = None,
    ) -> Optional[InsumoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        if nombre is not None:
            nombre = nombre.strip()
            if not nombre:
                raise ValueError("El nombre del insumo es obligatorio.")
            if len(nombre) > 120:
                raise ValueError("El nombre no puede superar los 120 caracteres.")
        if tipo is not None and tipo not in {t[0] for t in Insumo.TIPOS}:
            raise ValueError(f"Tipo de insumo inválido: {tipo}.")
        if presentacion is not None:
            presentacion = presentacion.strip()
        if stock_minimo is not None and stock_minimo < 0:
            raise ValueError("El stock mínimo no puede ser negativo.")
        if precio_unitario is not None and precio_unitario < 0:
            raise ValueError("El precio unitario no puede ser negativo.")
        with transaction.atomic():
            insumo = Insumo.objects.select_for_update().filter(
                pk=id, granja=granja
            ).first()
            if not insumo:
                return None
            for campo, valor in [
                ("nombre", nombre), ("tipo", tipo), ("presentacion", presentacion),
                ("stock_minimo", stock_minimo),
                ("precio_unitario", precio_unitario), ("fecha_vencimiento", fecha_vencimiento),
            ]:
                if valor is not None:
                    setattr(insumo, campo, valor)
            if stock is not None:
                if stock < 0:
                    raise ValueError("El stock no puede ser negativo.")
                diferencia = stock - insumo.stock
                if diferencia != 0:
                    insumo.stock = stock
                    _registrar_movimiento_stock(
                        granja, "ajuste", "ajuste_manual", abs(diferencia),
                        insumo=insumo, referencia="Ajuste manual de insumo",
                    )
            insumo.save()
        _auditar(
            info, accion="editar", modelo="Insumo", objeto_id=insumo.pk,
            detalle={
                "stock": str(insumo.stock),
                "precio_unitario": str(insumo.precio_unitario),
            },
            granja=granja,
        )
        return insumo

    @strawberry.mutation
    def eliminar_insumo(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        insumo = Insumo.objects.filter(pk=id, granja=granja).first()
        if not insumo:
            return False
        nombre = insumo.nombre
        try:
            eliminado, _ = Insumo.objects.filter(pk=id, granja=granja).delete()
        except ProtectedError:
            raise ValueError(
                "No se puede eliminar el insumo porque tiene compras, consumos "
                "o movimientos de stock asociados."
            )
        if eliminado > 0:
            _auditar(
                info, accion="eliminar", modelo="Insumo", objeto_id=id,
                detalle={"nombre": nombre}, granja=granja,
            )
        return eliminado > 0

    # ============================================================
    # PROVEEDORES
    # ============================================================
    @strawberry.mutation
    def crear_proveedor(
        self, info: Info, nombre: str,
        contacto: str = "", telefono: str = "",
        email: Optional[str] = None, direccion: str = "",
        granja_id: Optional[strawberry.ID] = None,
    ) -> ProveedorType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_para_escritura(info, granja_id)

        if not nombre.strip():
            raise ValueError("El nombre es obligatorio.")
        if Proveedor.objects.filter(granja=granja, nombre__iexact=nombre.strip()).exists():
            raise ValueError(f"Ya existe un proveedor con ese nombre en la granja.")

        return Proveedor.objects.create(
            granja=granja, nombre=nombre.strip(),
            contacto=contacto.strip(), telefono=telefono.strip(),
            email=(email or "").strip() or None, direccion=direccion.strip(),
            activo=True,
        )

    @strawberry.mutation
    def actualizar_proveedor(
        self, info: Info, id: strawberry.ID,
        nombre: Optional[str] = None,
        contacto: Optional[str] = None,
        telefono: Optional[str] = None,
        email: Optional[str] = None,
        direccion: Optional[str] = None,
        activo: Optional[bool] = None,
    ) -> Optional[ProveedorType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            proveedor = Proveedor.objects.filter(pk=id).first()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            proveedor = Proveedor.objects.filter(pk=id, granja_id=user.granja_id).first()

        if not proveedor:
            return None

        if nombre is not None and nombre.strip():
            if Proveedor.objects.filter(
                granja=proveedor.granja_id, nombre__iexact=nombre.strip()
            ).exclude(pk=proveedor.pk).exists():
                raise ValueError("Ya existe otro proveedor con ese nombre.")
            proveedor.nombre = nombre.strip()

        for campo, valor in [
            ("contacto", contacto),
            ("telefono", telefono),
            ("email", email),
            ("direccion", direccion),
            ("activo", activo),
        ]:
            if valor is not None:
                setattr(proveedor, campo, valor)

        proveedor.save()
        return proveedor

    @strawberry.mutation
    def toggle_proveedor(self, info: Info, id: strawberry.ID) -> Optional[ProveedorType]:
        """Activa/desactiva un proveedor."""
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            proveedor = Proveedor.objects.filter(pk=id).first()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            proveedor = Proveedor.objects.filter(pk=id, granja_id=user.granja_id).first()

        if not proveedor:
            return None

        proveedor.activo = not proveedor.activo
        proveedor.save(update_fields=["activo"])
        return proveedor

    @strawberry.mutation
    def eliminar_proveedor(self, info: Info, id: strawberry.ID) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            proveedor = Proveedor.objects.filter(pk=id).first()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            proveedor = Proveedor.objects.filter(pk=id, granja_id=user.granja_id).first()

        if not proveedor:
            return False

        try:
            proveedor.delete()
        except ProtectedError:
            proveedor.activo = False
            proveedor.save(update_fields=["activo"])
        return True

    @strawberry.mutation
    def registrar_compra(
        self, info: Info, proveedor_id: strawberry.ID, fecha: date,
        detalles: List[DetalleCompraInput], numero_factura: str = ""
    ) -> CompraCompletaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        proveedor = Proveedor.objects.filter(pk=proveedor_id, granja=granja).first()
        if not proveedor:
            raise ValueError("Proveedor no encontrado en esta granja.")
        if not detalles:
            raise ValueError("La compra debe tener al menos un detalle.")
        numero_factura = (numero_factura or "").strip()
        if len(numero_factura) > 50:
            raise ValueError("El número de factura no puede superar los 50 caracteres.")

        agrupados: dict = {}
        for d in detalles:
            if bool(d.insumo_id) == bool(d.producto_id):
                raise ValueError("Cada línea debe indicar exactamente un insumo o un producto.")
            if d.cantidad is None or d.cantidad <= 0:
                raise ValueError("Las cantidades deben ser mayores a cero.")
            if d.precio_unitario is None or d.precio_unitario < 0:
                raise ValueError("Los precios unitarios no pueden ser negativos.")
            tipo = "insumo" if d.insumo_id else "producto"
            articulo_id = d.insumo_id or d.producto_id
            clave = (tipo, str(articulo_id))
            actual = agrupados.get(clave)
            if actual is None:
                agrupados[clave] = {
                    "tipo": tipo,
                    "articulo_id": articulo_id,
                    "cantidad": d.cantidad,
                    "precio_unitario": d.precio_unitario,
                }
            else:
                if actual["precio_unitario"] != d.precio_unitario:
                    raise ValueError(
                        "Un mismo artículo no puede tener precios distintos en la misma compra."
                    )
                actual["cantidad"] += d.cantidad

        with transaction.atomic():
            compra = Compra.objects.create(
                granja=granja, proveedor=proveedor,
                fecha=fecha, numero_factura=numero_factura, estado="recibida"
            )
            for datos in agrupados.values():
                modelo = Insumo if datos["tipo"] == "insumo" else Producto
                articulo = modelo.objects.select_for_update().filter(
                    pk=datos["articulo_id"], granja=granja
                ).first()
                if not articulo:
                    raise ValueError(f"Artículo con ID {datos['articulo_id']} no encontrado en esta granja.")
                DetalleCompra.objects.create(
                    compra=compra,
                    insumo=articulo if datos["tipo"] == "insumo" else None,
                    producto=articulo if datos["tipo"] == "producto" else None,
                    cantidad=datos["cantidad"], precio_unitario=datos["precio_unitario"],
                )
                # F() evita race conditions sobre el stock.
                modelo.objects.filter(pk=articulo.pk).update(stock=F("stock") + datos["cantidad"])
                _registrar_movimiento_stock(
                    granja, "entrada", "compra", datos["cantidad"],
                    insumo=articulo if datos["tipo"] == "insumo" else None,
                    producto=articulo if datos["tipo"] == "producto" else None,
                    referencia=f"Compra #{compra.id}",
                )
            compra.recalcular_total()
        _auditar(
            info, accion="crear", modelo="Compra", objeto_id=compra.pk,
            detalle={
                "proveedor": proveedor.nombre,
                "total": str(compra.total),
                "numero_factura": numero_factura,
            },
            granja=granja,
        )
        return (
            Compra.objects.select_related("proveedor")
            .prefetch_related("detalles__insumo", "detalles__producto").get(pk=compra.pk)
        )

    @strawberry.mutation
    def anular_compra(self, info: Info, id: strawberry.ID) -> CompraCompletaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        with transaction.atomic():
            compra = Compra.objects.select_for_update().filter(pk=id, granja=granja).first()
            if not compra:
                raise ValueError("Compra no encontrada en esta granja.")
            if compra.estado == "anulada":
                raise ValueError("La compra ya está anulada.")
            if compra.estado != "recibida":
                raise ValueError("Solo se puede anular una compra recibida.")
            for detalle in compra.detalles.select_for_update().all():
                articulo = detalle.insumo or detalle.producto
                modelo = Insumo if detalle.insumo_id else Producto
                articulo = modelo.objects.select_for_update().filter(pk=articulo.pk, granja=granja).first()
                if not articulo:
                    raise ValueError("No se encontró un artículo de la compra en esta granja.")
                if articulo.stock < detalle.cantidad:
                    raise ValueError(
                        f"Stock insuficiente para revertir '{articulo.nombre}': "
                        f"disponible {articulo.stock}, compra {detalle.cantidad}."
                    )
                modelo.objects.filter(pk=articulo.pk).update(stock=F("stock") - detalle.cantidad)
                _registrar_movimiento_stock(
                    granja, "salida", "anulacion_compra", detalle.cantidad,
                    insumo=articulo if detalle.insumo_id else None,
                    producto=articulo if detalle.producto_id else None,
                    referencia=f"Anulación compra #{compra.pk}",
                )
            compra.estado = "anulada"
            compra.save(update_fields=["estado"])
        _auditar(
            info, accion="anular", modelo="Compra", objeto_id=compra.pk,
            detalle={"total": str(compra.total)}, granja=granja,
        )
        return (
            Compra.objects.select_related("proveedor")
            .prefetch_related("detalles__insumo", "detalles__producto").get(pk=compra.pk)
        )

    # ---- PEDIDOS ----
    @strawberry.mutation
    def crear_pedido(
        self, info: Info, cliente_id: strawberry.ID, fecha_pedido: date,
        detalles: List[DetalleInput],
    ) -> PedidoCompletoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        if not detalles:
            raise ValueError("El pedido debe tener al menos un producto.")
        cliente = Cliente.objects.filter(pk=cliente_id, granja=granja).first()
        if not cliente:
            raise ValueError("Cliente no encontrado en esta granja.")
        with transaction.atomic():
            pedido = Pedido.objects.create(
                granja=granja, cliente=cliente,
                fecha_pedido=fecha_pedido, estado="pendiente",
            )
            for d in detalles:
                if d.cantidad is None or d.cantidad <= 0:
                    raise ValueError("La cantidad de cada producto debe ser mayor que cero.")
                producto = Producto.objects.select_for_update().filter(
                    pk=d.producto_id, granja=granja, activo=True
                ).first()
                if not producto:
                    raise ValueError(f"Producto {d.producto_id} no encontrado o inactivo en esta granja.")
                if producto.stock < d.cantidad:
                    raise ValueError(
                        f"Stock insuficiente para '{producto.nombre}'. "
                        f"Disponible: {producto.stock}, solicitado: {d.cantidad}."
                    )
                precio_final = producto.precio_unitario
                tarifa = TarifaProducto.objects.filter(
                    producto=producto, activo=True, fecha_inicio__lte=fecha_pedido,
                ).filter(
                    Q(fecha_fin__isnull=True) | Q(fecha_fin__gte=fecha_pedido)
                ).order_by("-fecha_inicio").first()
                if tarifa:
                    precio_final = tarifa.precio
                DetallePedido.objects.create(
                    pedido=pedido, producto=producto,
                    cantidad=d.cantidad, precio_unitario=precio_final,
                )
            pedido.recalcular_total()
        return (
            Pedido.objects.select_related("cliente")
            .prefetch_related("detalles__producto").get(pk=pedido.pk)
        )

    @strawberry.mutation
    def cambiar_estado_pedido(
        self, info: Info, id: strawberry.ID, estado: str
    ) -> Optional[PedidoCompletoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        pedido = Pedido.objects.filter(pk=id, granja=granja).first()
        if not pedido:
            return None
        estados_validos = {"pendiente", "confirmado", "entregado", "anulado"}
        if estado not in estados_validos:
            raise ValueError(f"Estado inválido: {estado}")
        # FIX: bloquear transiciones ilegales desde anulado/entregado
        if pedido.estado == "anulado" and estado != "anulado":
            raise ValueError("No puedes reactivar un pedido anulado.")
        if pedido.estado == "entregado" and estado != "entregado":
            raise ValueError("No puedes revertir un pedido ya entregado.")
        if estado == "entregado" and pedido.estado != "entregado":
            raise ValueError(
                "Para marcar el pedido como entregado registra la venta "
                "(registrar_venta) o usa el reparto; así se descuenta el stock."
            )
        pedido.estado = estado
        pedido.save(update_fields=["estado"])
        return (
            Pedido.objects.select_related("cliente")
            .prefetch_related("detalles__producto").get(pk=pedido.pk)
        )

    @strawberry.mutation
    def cambiar_estado_entrega(
        self, info: Info, id: strawberry.ID, estado_entrega: str
    ) -> Optional[PedidoCompletoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        estados_validos = {estado for estado, _ in Pedido.ESTADOS_ENTREGA}
        if estado_entrega not in estados_validos:
            raise ValueError(f"Estado de entrega inválido: {estado_entrega}")
        granja = _granja_por_defecto(info)
        pedido = Pedido.objects.filter(pk=id, granja=granja).first()
        if not pedido:
            return None
        if pedido.estado == "anulado":
            raise ValueError("No se puede actualizar la entrega de un pedido anulado.")
        pedido.estado_entrega = estado_entrega
        pedido.save(update_fields=["estado_entrega"])
        return (
            Pedido.objects.select_related("cliente")
            .prefetch_related("detalles__producto").get(pk=pedido.pk)
        )

    # ---- VENTAS ----
    @strawberry.mutation
    def registrar_venta(
        self, info: Info, pedido_id: strawberry.ID, forma_pago: str = "efectivo",
        fecha: Optional[date] = None,
        granja_id: Optional[strawberry.ID] = None,
    ) -> VentaCompletaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_para_escritura(info, granja_id)
        formas_pago_validas = {valor for valor, _ in Venta.FORMAS_PAGO}
        if forma_pago not in formas_pago_validas:
            raise ValueError("Forma de pago inválida.")
        fecha_venta = fecha or timezone.now().date()

        with transaction.atomic():
            pedido = Pedido.objects.select_for_update().filter(
                pk=pedido_id, granja=granja
            ).first()
            if not pedido:
                raise ValueError("Pedido no encontrado en esta granja.")
            if pedido.estado == "entregado":
                raise ValueError("Este pedido ya fue entregado y cobrado.")
            if pedido.estado == "anulado":
                raise ValueError("Este pedido está anulado.")

            detalles = list(pedido.detalles.select_related("producto"))

            # 🚨 Bloqueo sanitario centralizado en el helper
            _verificar_bloqueo_sanitario(pedido, fecha_venta)

            _descontar_stock_pedido(pedido, detalles)
            pedido.estado = "entregado"
            pedido.estado_entrega = "entregado"
            pedido.save(update_fields=["estado", "estado_entrega"])

            venta = Venta.objects.create(
                granja=pedido.granja, pedido=pedido,
                fecha=fecha_venta,
                monto_total=pedido.total, forma_pago=forma_pago,
                estado="pendiente" if forma_pago == "credito" else "pagada",
            )

            if forma_pago != "credito":
                PagoVenta.objects.create(
                    venta=venta, fecha=fecha_venta, monto=pedido.total,
                    metodo=forma_pago,
                )

            if not Recibo.objects.filter(
                granja=pedido.granja, tipo="venta",
                numero=f"VENTA-{venta.pk}",
            ).exists():
                Recibo.objects.create(
                    granja=pedido.granja, tipo="venta", numero=f"VENTA-{venta.pk}",
                    fecha=fecha_venta,
                    cliente_o_proveedor=f"{pedido.cliente.nombres} {pedido.cliente.apellidos}",
                    detalle=[
                        {"producto": d.producto.nombre, "cantidad": str(d.cantidad),
                         "precio": str(d.precio_unitario), "subtotal": str(d.subtotal)}
                        for d in detalles
                    ],
                    total=pedido.total, forma_pago=forma_pago,
                )

        _auditar(
            info, accion="crear", modelo="Venta", objeto_id=venta.pk,
            detalle={
                "pedido": pedido.pk,
                "total": str(venta.monto_total),
                "forma_pago": forma_pago,
            },
            granja=granja,
        )

        return (
            Venta.objects.select_related("pedido__cliente")
            .prefetch_related("pedido__detalles__producto").get(pk=venta.pk)
        )
    @strawberry.mutation
    def registrar_pago_venta(
        self, info: Info, venta_id: strawberry.ID, monto: Decimal,
        metodo: str, fecha: Optional[date] = None,
    ) -> VentaCompletaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        if monto is None or monto <= 0:
            raise ValueError("El monto del pago debe ser mayor que cero.")
        if metodo not in {valor for valor, _ in Venta.FORMAS_PAGO} or metodo == "credito":
            raise ValueError("Método de pago inválido.")
        with transaction.atomic():
            venta = Venta.objects.select_for_update().filter(
                pk=venta_id, granja=granja
            ).first()
            if not venta:
                raise ValueError("Venta no encontrada.")
            if venta.estado == "anulada":
                raise ValueError("No se puede pagar una venta anulada.")
            pagos = list(PagoVenta.objects.select_for_update().filter(venta=venta))
            pagado = sum((p.monto for p in pagos), Decimal("0"))
            saldo = venta.monto_total - pagado
            if monto > saldo:
                raise ValueError(f"El pago supera el saldo pendiente de {saldo}.")
            PagoVenta.objects.create(
                venta=venta, fecha=fecha or timezone.now().date(), monto=monto, metodo=metodo
            )
            pagado += monto
            venta.estado = "pagada" if pagado >= venta.monto_total else "parcial"
            venta.save(update_fields=["estado"])
        _auditar(
            info, accion="crear", modelo="PagoVenta", objeto_id=venta.pk,
            detalle={"venta": venta.pk, "monto": str(monto), "metodo": metodo},
            granja=granja,
        )
        return Venta.objects.select_related("pedido__cliente").prefetch_related(
            "pedido__detalles__producto"
        ).get(pk=venta.pk)

    @strawberry.mutation
    def _anular_venta_impl(
        self, info: Info, venta_id: strawberry.ID, motivo: str = "",
    ) -> VentaCompletaType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        with transaction.atomic():
            venta = Venta.objects.select_for_update().select_related("pedido").filter(
                pk=venta_id, granja=granja
            ).first()
            if not venta:
                raise ValueError("Venta no encontrada.")
            if venta.estado == "anulada":
                raise ValueError("La venta ya está anulada.")
            if venta.forma_pago == "credito" and not MovimientoStock.objects.filter(
                granja=granja, tipo="salida", motivo="venta",
                referencia=f"Pedido #{venta.pedido_id}",
            ).exists():
                raise ValueError(
                    "No hay una salida de stock registrada para esta venta, por lo que no se puede anular automáticamente."
                )
            pedido = Pedido.objects.select_for_update().get(pk=venta.pedido_id)
            detalles = list(pedido.detalles.all())
            almacen = Almacen.objects.select_for_update().filter(
                granja=granja, activo=True
            ).order_by("id").first()
            if almacen is None:
                almacen = Almacen.objects.create(granja=granja, nombre="Principal")
            for detalle in detalles:
                salida_venta = MovimientoStock.objects.filter(
                    granja=granja, producto_id=detalle.producto_id,
                    tipo="salida", motivo="venta", referencia=f"Pedido #{pedido.pk}",
                ).aggregate(total=Sum("cantidad"))["total"] or Decimal("0")
                devuelto = MovimientoStock.objects.filter(
                    granja=granja, producto_id=detalle.producto_id,
                    tipo="entrada", motivo="devolucion",
                    referencia=f"Anulación venta #{venta.pk}",
                ).aggregate(total=Sum("cantidad"))["total"] or Decimal("0")
                if salida_venta - devuelto < detalle.cantidad:
                    raise ValueError(
                        f"No se puede reintegrar '{detalle.producto_id}': no hay una salida de stock "
                        "completa registrada para esta venta."
                    )
                producto = Producto.objects.select_for_update().get(
                    pk=detalle.producto_id, granja=granja
                )
                Producto.objects.filter(pk=producto.pk).update(stock=F("stock") + detalle.cantidad)
                MovimientoStock.objects.create(
                    granja=granja, almacen=almacen, producto=producto,
                    tipo="entrada", motivo="devolucion", cantidad=detalle.cantidad,
                    referencia=f"Anulación venta #{venta.pk}",
                )
            PagoVenta.objects.filter(venta=venta).delete()
            venta.estado = "anulada"
            venta.save(update_fields=["estado"])
            pedido.estado = "anulado"
            pedido.estado_entrega = "pendiente"
            pedido.save(update_fields=["estado", "estado_entrega"])
            recibos = Recibo.objects.select_for_update().filter(
                granja=granja, tipo="venta",
            ).filter(
                Q(numero=f"POS-{venta.fecha.year}-{str(venta.pk).zfill(5)}")
                | Q(numero=f"VENTA-{venta.pk}")
            )
            for recibo in recibos:
                recibo.forma_pago = "anulada"
                recibo.observaciones = (
                    (recibo.observaciones + "\n" if recibo.observaciones else "")
                    + f"[ANULADO] {motivo or 'sin motivo'}"
                )
                recibo.save(update_fields=["forma_pago", "observaciones"])
        _auditar(
            info, accion="anular", modelo="Venta", objeto_id=venta.pk,
            detalle={"motivo": motivo, "total": str(venta.monto_total)},
            granja=granja,
        )
        return Venta.objects.select_related("pedido__cliente").prefetch_related(
            "pedido__detalles__producto"
        ).get(pk=venta.pk)

    @strawberry.mutation
    def devolucion_venta(
        self, info: Info, venta_id: strawberry.ID, motivo: str = "",
    ) -> VentaCompletaType:
        return self._anular_venta_impl(info, venta_id, motivo)

    @strawberry.mutation
    def anular_venta(
        self, info: Info, venta_id: strawberry.ID, motivo: str = "",
    ) -> VentaCompletaType:
        return self._anular_venta_impl(info, venta_id, motivo)

    @strawberry.mutation
    def crear_venta_pos(
        self, info: Info,
        forma_pago: str = "efectivo",
        cliente_id: Optional[strawberry.ID] = None,
        cliente_nombre: Optional[str] = None,
        cliente_apellido: Optional[str] = None,
        cliente_dni: Optional[str] = None,
        cliente_telefono: Optional[str] = None,
        fecha: Optional[date] = None,
        observaciones: str = "",
        detalles: Optional[List[DetalleInput]] = None,
    ) -> VentaCompletaType:
        """
        Venta rápida desde el POS.
        Puede usar un cliente existente, crear uno nuevo, o usar el genérico.
        Genera pedido + venta + recibo automáticamente.
        """
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        granja = _granja_por_defecto(info)
        if not detalles:
            raise ValueError("Debes agregar al menos un producto.")
        if forma_pago not in {valor for valor, _ in Venta.FORMAS_PAGO}:
            raise ValueError("Forma de pago inválida.")

        fecha_venta = fecha or timezone.now().date()
        total = Decimal("0")
        lineas_recibo = []

        with transaction.atomic():
            if cliente_id:
                cliente = Cliente.objects.select_for_update().filter(
                    pk=cliente_id, granja=granja
                ).first()
                if not cliente:
                    raise ValueError("Cliente no encontrado.")
            elif cliente_dni and cliente_nombre:
                cliente_dni = cliente_dni.strip()
                if Cliente.objects.select_for_update().filter(
                    granja=granja, dni=cliente_dni
                ).exists():
                    raise ValueError("Ya existe un cliente con ese DNI. Búscalo en la lista.")
                cliente = Cliente.objects.create(
                    granja=granja, nombres=cliente_nombre.strip(),
                    apellidos=(cliente_apellido or "").strip() or "S/A",
                    dni=cliente_dni, telefono=(cliente_telefono or "").strip() or "000000",
                    direccion="", activo=True,
                )
            else:
                cliente, _ = Cliente.objects.get_or_create(
                    granja=granja, dni="0",
                    defaults={"nombres": "Cliente", "apellidos": "POS",
                              "telefono": "000000", "direccion": "Venta presencial", "activo": True},
                )
            # 1. Crear pedido
            pedido = Pedido.objects.create(
                granja=granja,
                cliente=cliente,
                fecha_pedido=fecha_venta,
                estado="entregado",
            )

            # Agrupar duplicados antes de persistir, porque DetallePedido es único por producto.
            cantidades = {}
            for linea in detalles:
                cantidad = Decimal(linea.cantidad)
                if cantidad <= 0:
                    raise ValueError("La cantidad de cada producto debe ser mayor que cero.")
                cantidades[linea.producto_id] = cantidades.get(linea.producto_id, Decimal("0")) + cantidad

                        # 2. Crear detalles y descontar stock
            for producto_id, cantidad in cantidades.items():
                producto = Producto.objects.select_for_update().filter(
                    pk=producto_id, granja=granja, activo=True
                ).first()
                if not producto:
                    raise ValueError("Producto no disponible.")
                if producto.stock < cantidad:
                    raise ValueError(
                        f"Stock insuficiente de '{producto.nombre}'. "
                        f"Disponible: {producto.stock}, solicitado: {cantidad}."
                    )
                precio = _precio_producto_vigente(producto, fecha_venta)
                detalle = DetallePedido.objects.create(
                    pedido=pedido, producto=producto,
                    cantidad=cantidad, precio_unitario=precio,
                )
                total += detalle.subtotal
                lineas_recibo.append({
                    "producto": producto.nombre,
                    "cantidad": str(cantidad),
                    "precio": str(precio),
                    "subtotal": str(detalle.subtotal),
                })

            # 🚨 Bloqueo sanitario: no se puede vender huevo en retiro
            _verificar_bloqueo_sanitario(pedido, fecha_venta)

            _descontar_stock_pedido(pedido, list(pedido.detalles.all()))
            # 3. Crear venta
            venta = Venta.objects.create(
                granja=granja,
                pedido=pedido,
                fecha=fecha_venta,
                monto_total=total,
                forma_pago=forma_pago,
                estado="pendiente" if forma_pago == "credito" else "pagada",
            )
            if forma_pago != "credito":
                PagoVenta.objects.create(
                    venta=venta, fecha=fecha_venta, monto=total, metodo=forma_pago
                )
            pedido.total = total
            pedido.estado = "entregado"
            pedido.estado_entrega = "entregado"
            pedido.save(update_fields=["total", "estado", "estado_entrega"])

            # 4. Crear recibo automático
            numero = f"POS-{fecha_venta.year}-{str(venta.pk).zfill(5)}"
            Recibo.objects.create(
                granja=granja,
                tipo="venta",
                numero=numero,
                fecha=fecha_venta,
                cliente_o_proveedor=f"{cliente.nombres} {cliente.apellidos}",
                nit="",
                detalle=lineas_recibo,
                total=total,
                forma_pago=forma_pago,
                observaciones=observaciones or "Venta presencial (POS)",
            )

        # ✅ FIX: recargar venta con relaciones y forzar materialización de detalles
        venta = (
            Venta.objects
            .select_related("pedido__cliente")
            .prefetch_related("pedido__detalles__producto")
            .get(pk=venta.pk)
        )
        list(venta.pedido.detalles.all())  # materializa el queryset
        _auditar(
            info, accion="crear", modelo="Venta", objeto_id=venta.pk,
            detalle={
                "origen": "POS",
                "pedido": venta.pedido_id,
                "total": str(venta.monto_total),
                "forma_pago": forma_pago,
            },
            granja=granja,
        )
        return venta

    # ---- ABONO ----
    @strawberry.mutation
    def registrar_generacion_abono(
        self, info: Info, galpon_id: strawberry.ID, fecha: date,
        cantidad_kg: Decimal, estado: str = "fresco",
        lote_id: Optional[strawberry.ID] = None,
        responsable: str = "", observaciones: str = "",
        producto_id: Optional[strawberry.ID] = None,
    ) -> GeneracionAbonoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        granja, galpon = _granja_de_galpon(galpon_id)
        user = usuario_desde_request(info.context.request)
        
        lote = None
        if lote_id:
            lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
            if not lote:
                raise ValueError("Lote no encontrado en esta granja.")
        
        if cantidad_kg < 0:
            raise ValueError("La cantidad no puede ser negativa.")

        # Validar producto si se envía
        producto = None
        if producto_id:
            producto = ProductoGallinaza.objects.filter(pk=producto_id, granja=granja).first()
            if not producto:
                raise ValueError("El producto de gallinaza no existe o no pertenece a tu granja.")

        with transaction.atomic():
            # 1. Creamos el registro de recolección (GeneracionAbono)
            generacion = GeneracionAbono.objects.create(
                granja=granja, galpon=galpon, lote=lote, fecha=fecha,
                cantidad_kg=cantidad_kg, estado=estado,
                responsable=responsable, observaciones=observaciones,
            )

            # 2. Si se seleccionó producto, usamos el servicio oficial para sumar stock
            if producto:
                from avicontrol.gallinaza_services import registrar_entrada
                
                registrar_entrada(
                    granja=granja,
                    producto_id=producto.id,
                    fecha=fecha,
                    cantidad_kg=abs(cantidad_kg),
                    origen=f"Recolección Galpón {galpon.codigo}",
                    observaciones=f"Generado desde producción. Responsable: {responsable}",
                    usuario=user,
                )

        return generacion
    # ---- CONFIGURACIÓN TIENDA ----
    @strawberry.mutation
    def actualizar_configuracion_tienda(
        self, info: Info,
        hero_titulo: Optional[str] = None,
        hero_subtitulo: Optional[str] = None,
        hero_cta_texto: Optional[str] = None,
        hero_imagen_url: Optional[str] = None,
        hero_imagen: Optional[Upload] = None,
        limpiar_hero_imagen: bool = False,
        nombre_granja: Optional[str] = None,
        telefono_contacto: Optional[str] = None,
    ) -> ConfiguracionTiendaType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        config = ConfiguracionTienda.get_solo(_granja_por_defecto(info))
        if hero_titulo is not None:
            hero_titulo = hero_titulo.strip()
            if not hero_titulo:
                raise ValueError("El título del hero es obligatorio.")
            if len(hero_titulo) > 200:
                raise ValueError("El título del hero no puede superar los 200 caracteres.")
        if hero_cta_texto is not None and len(hero_cta_texto) > 80:
            raise ValueError("El texto del botón no puede superar los 80 caracteres.")
        if telefono_contacto is not None and len(telefono_contacto) > 30:
            raise ValueError("El teléfono no puede superar los 30 caracteres.")
        url_imagen = None
        if hero_imagen_url is not None:
            url_imagen = _validar_url_imagen_hero(hero_imagen_url)
        with transaction.atomic():
            if nombre_granja is not None and nombre_granja != config.granja.nombre:
                if Granja.objects.filter(nombre=nombre_granja).exclude(pk=config.granja_id).exists():
                    raise ValueError("Ya existe una granja con ese nombre.")
                config.granja.nombre = nombre_granja
                config.granja.save(update_fields=["nombre"])
            imagen_anterior = config.hero_imagen
            for campo, valor in [
                ("hero_titulo", hero_titulo), ("hero_subtitulo", hero_subtitulo),
                ("hero_cta_texto", hero_cta_texto), ("telefono_contacto", telefono_contacto),
            ]:
                if valor is not None:
                    setattr(config, campo, valor)
            if hero_imagen_url is not None:
                config.hero_imagen_url = url_imagen
            if hero_imagen is not None:
                config.hero_imagen = _preparar_imagen_hero(hero_imagen)
            elif limpiar_hero_imagen:
                config.hero_imagen = None
            config.save()
        if imagen_anterior and (not config.hero_imagen or imagen_anterior.name != config.hero_imagen.name):
            imagen_anterior.delete(save=False)
        _auditar(
            info, accion="editar", modelo="ConfiguracionTienda",
            objeto_id=config.pk, detalle={"granja": config.granja.nombre},
            granja=config.granja,
        )
        return config

    # ============================================================
    # GALLINAZA
    # ============================================================
    @strawberry.mutation
    def guardar_producto_gallinaza(
        self, info: Info, id: Optional[strawberry.ID] = None,
        nombre: str = "", unidad_base: str = "kg", tipo: str = "listo",
        precio_bulto: Decimal = Decimal("0"), precio_kg: Decimal = Decimal("0"),
        precio_tonelada: Decimal = Decimal("0"),
        stock_minimo_kg: Decimal = Decimal("0"), activo: bool = True,
    ) -> ProductoGallinazaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        granja = _granja_por_defecto(info)
        if id:
            producto = ProductoGallinaza.objects.filter(pk=id, granja=granja).first()
            if not producto:
                raise ValueError("Producto de gallinaza no encontrado.")
            producto.nombre = nombre
            producto.unidad_base = unidad_base
            producto.tipo = tipo
            producto.precio_bulto = precio_bulto
            producto.precio_kg = precio_kg
            producto.precio_tonelada = precio_tonelada
            producto.stock_minimo_kg = stock_minimo_kg
            producto.activo = activo
            producto.save()
            return producto
        return ProductoGallinaza.objects.create(
            granja=granja, nombre=nombre, unidad_base=unidad_base, tipo=tipo,
            precio_bulto=precio_bulto, precio_kg=precio_kg,
            precio_tonelada=precio_tonelada,
            stock_minimo_kg=stock_minimo_kg, activo=activo,
        )

    @strawberry.mutation
    def registrar_entrada_gallinaza(
        self, info: Info, producto_id: strawberry.ID, fecha: date,
        cantidad_kg: Decimal, origen: str = "", observaciones: str = "",
    ) -> EntradaGallinazaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        granja = _granja_por_defecto(info)
        return registrar_entrada(
            granja=granja, producto_id=producto_id, fecha=fecha, cantidad_kg=cantidad_kg,
            origen=origen, observaciones=observaciones, usuario=user,
        )

    @strawberry.mutation
    def registrar_venta_gallinaza(
        self, info: Info, fecha: date,
        detalles: List[LineaAbonoPedidoInput],
        cliente_id: Optional[strawberry.ID] = None,
        metodo_pago: str = "efectivo",
        monto_recibido: Decimal = Decimal("0"),
    ) -> VentaGallinazaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        user = usuario_desde_request(info.context.request)
        granja = _granja_por_defecto(info)
        lineas = [
            {"producto_id": d.producto_id, "unidad_vendida": d.unidad_vendida, "cantidad": d.cantidad}
            for d in detalles
        ]
        venta = registrar_venta(
            granja=granja, fecha=fecha, lineas=lineas, cliente_id=cliente_id,
            metodo_pago=metodo_pago, monto_recibido=monto_recibido, usuario=user,
        )

        # ✅ Generar recibo automático para la venta de abono
        try:
            # Recargar la venta con sus detalles para construir el recibo
            venta_full = (
                VentaGallinaza.objects
                .select_related("cliente")
                .prefetch_related("detalles__producto")
                .get(pk=venta.pk)
            )

            cliente_nombre = "Cliente Genérico"
            if venta_full.cliente:
                cliente_nombre = f"{venta_full.cliente.nombres} {venta_full.cliente.apellidos}".strip()

            lineas_recibo = [
                {
                    "producto": d.producto.nombre,
                    "cantidad": str(d.cantidad),
                    "precio": str(d.precio_unitario),
                    "subtotal": str(d.subtotal),
                }
                for d in venta_full.detalles.all()
            ]

            numero = f"ABO-{fecha.year}-{str(venta_full.pk).zfill(5)}"
            Recibo.objects.create(
                granja=granja,
                tipo="venta",
                numero=numero,
                fecha=fecha,
                cliente_o_proveedor=cliente_nombre,
                nit="",
                detalle=lineas_recibo,
                total=venta_full.total,
                forma_pago=metodo_pago,
                observaciones="Venta de abono",
            )
        except Exception as exc:
            # Si falla la generación del recibo, no bloqueamos la venta
            print(f"⚠️ No se pudo generar recibo de abono: {exc}")

        return venta

    @strawberry.mutation
    def registrar_pago_gallinaza(
        self, info: Info, venta_id: strawberry.ID,
        monto: Decimal, metodo: str = "efectivo",
    ) -> PagoGallinazaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        user = usuario_desde_request(info.context.request)
        return registrar_pago(
            granja=_granja_por_defecto(info), venta_id=venta_id,
            monto=monto, metodo=metodo, usuario=user,
        )

    # ============================================================
    # SANIDAD
    # ============================================================
    @strawberry.mutation
    def crear_vacuna(
        self, info: Info, nombre: str, enfermedad: str,
        tipo: str = "viva", laboratorio: str = "",
        dosis_recomendada: str = "", via_administracion: str = "",
        periodo_retiro_dias: int = 0,
    ) -> VacunaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])

        # 🚨 Validaciones
        if not (nombre or "").strip():
            raise ValueError("El nombre de la vacuna es obligatorio.")
        if not (enfermedad or "").strip():
            raise ValueError("La enfermedad es obligatoria.")
        if periodo_retiro_dias < 0:
            raise ValueError("El periodo de retiro no puede ser negativo.")
        if tipo not in dict(Vacuna.TIPOS):
            raise ValueError(f"Tipo de vacuna inválido: {tipo}")

        return Vacuna.objects.create(
            nombre=nombre.strip(), enfermedad=enfermedad.strip(), tipo=tipo,
            laboratorio=(laboratorio or "").strip(),
            dosis_recomendada=(dosis_recomendada or "").strip(),
            via_administracion=(via_administracion or "").strip(),
            periodo_retiro_dias=periodo_retiro_dias,
        )

    @strawberry.mutation
    def crear_plan_sanitario(
        self, info: Info, lote_id: strawberry.ID, insumo_id: strawberry.ID,
        fecha_programada: date, dosis: str = "", responsable: str = "",
        observaciones: str = "",
    ) -> PlanSanitarioType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado en esta granja.")
        insumo = Insumo.objects.filter(
            pk=insumo_id, granja=granja, tipo="vacuna"
        ).first()
        if not insumo:
            raise ValueError("Vacuna no encontrada en el inventario.")
        return PlanSanitario.objects.create(
            lote=lote, insumo=insumo, fecha_programada=fecha_programada,
            dosis=dosis, responsable=responsable, observaciones=observaciones,
        )

    @strawberry.mutation
    def aplicar_vacuna(
        self, info: Info, plan_id: strawberry.ID,
        fecha_aplicacion: Optional[date] = None,
        responsable: Optional[str] = None,
        cantidad_usada: Decimal = Decimal("0"),
    ) -> Optional[PlanSanitarioType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)

        if cantidad_usada is not None and cantidad_usada < 0:
            raise ValueError("La cantidad usada no puede ser negativa.")

        fecha_aplicacion = fecha_aplicacion or timezone.now().date()
        if fecha_aplicacion > timezone.now().date():
            raise ValueError("La fecha de aplicación no puede ser futura.")

        with transaction.atomic():
            plan = (
                PlanSanitario.objects
                .select_for_update()
                .select_related("insumo", "vacuna", "lote")
                .filter(pk=plan_id, lote__granja=granja)
                .first()
            )
            if not plan:
                return None
            if plan.aplicada:
                raise ValueError("Esta vacuna ya fue aplicada.")
            if cantidad_usada and cantidad_usada > 0 and not plan.insumo:
                raise ValueError(
                    "Este plan no tiene un insumo de inventario asociado. "
                    "No se puede descontar stock."
                )

            # 🔗 Auto-consumo: crea ConsumoInsumo + descuenta stock + recalcula costo
            if cantidad_usada and cantidad_usada > 0 and plan.insumo:
                _registrar_consumo_insumo(
                    granja=granja, lote=plan.lote, insumo=plan.insumo,
                    fecha=fecha_aplicacion, cantidad=cantidad_usada,
                    observaciones=f"Plan sanitario #{plan.pk}: {_nombre_vacuna(plan)}",
                    referencia=f"PlanSanitario #{plan.pk}",
                )

            plan.aplicada = True
            plan.fecha_aplicacion = fecha_aplicacion
            if responsable is not None:
                plan.responsable = responsable.strip()
            plan.save(update_fields=[
                "aplicada", "fecha_aplicacion", "responsable",
            ])

        _auditar(
            info, accion="editar", modelo="PlanSanitario", objeto_id=plan.pk,
            detalle={
                "aplicada": True,
                "fecha_aplicacion": str(plan.fecha_aplicacion),
                "cantidad_usada": str(cantidad_usada or 0),
            },
            granja=granja,
        )
        return plan
    @strawberry.mutation
    def crear_tratamiento(
        self, info: Info, lote_id: strawberry.ID, medicamento_id: strawberry.ID,
        dosis: str, fecha_inicio: date, fecha_fin: Optional[date] = None,
        periodo_retiro_dias: int = 0, motivo: str = "",
        cantidad_usada: Decimal = Decimal("0"),
    ) -> TratamientoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)

        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")

        medicamento = Insumo.objects.filter(
            pk=medicamento_id, granja=granja,
            tipo__in=["medicamento", "vacuna", "vitamina"],
        ).first()
        if not medicamento:
            raise ValueError("Medicamento no encontrado en esta granja.")

        if fecha_fin and fecha_fin < fecha_inicio:
            raise ValueError("La fecha de fin no puede ser anterior a la de inicio.")
        if cantidad_usada < 0:
            raise ValueError("La cantidad usada no puede ser negativa.")
        if fecha_inicio > timezone.now().date():
            raise ValueError("La fecha de inicio no puede ser futura.")

        with transaction.atomic():
            tratamiento = Tratamiento.objects.create(
                lote=lote, medicamento=medicamento, dosis=dosis,
                cantidad_usada=cantidad_usada,
                fecha_inicio=fecha_inicio, fecha_fin=fecha_fin,
                periodo_retiro_dias=periodo_retiro_dias,
                motivo=(motivo or "").strip(),
            )

            # 🔗 Auto-consumo: crea ConsumoInsumo + descuenta stock + recalcula costo
            if cantidad_usada > 0:
                _registrar_consumo_insumo(
                    granja=granja, lote=lote, insumo=medicamento,
                    fecha=fecha_inicio, cantidad=cantidad_usada,
                    observaciones=f"Tratamiento #{tratamiento.pk}: {motivo or 's/n'}",
                    referencia=f"Tratamiento #{tratamiento.pk}",
                )

        _auditar(
            info, accion="crear", modelo="Tratamiento", objeto_id=tratamiento.pk,
            detalle={
                "lote": lote.codigo,
                "medicamento": medicamento.nombre,
                "cantidad_usada": str(cantidad_usada),
                "periodo_retiro_dias": periodo_retiro_dias,
            },
            granja=granja,
        )
        return Tratamiento.objects.select_related(
            "medicamento", "lote"
        ).get(pk=tratamiento.pk)

    @strawberry.mutation
    def completar_tratamiento(
        self, info: Info, id: strawberry.ID,
        fecha_fin: Optional[date] = None,
    ) -> Optional[TratamientoType]:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        trat = Tratamiento.objects.filter(pk=id, lote__granja=granja).first()
        if not trat:
            return None
        trat.completado = True
        if fecha_fin is not None:
            trat.fecha_fin = fecha_fin
        elif not trat.fecha_fin:
            trat.fecha_fin = timezone.now().date()
        trat.save(update_fields=["completado", "fecha_fin"])
        return trat

    @strawberry.mutation
    def crear_limpieza_galpon(
        self, info: Info, galpon_id: strawberry.ID, fecha: date,
        tipo: str = "limpieza", productos_usados: str = "", responsable: str = "",
    ) -> LimpiezaGalponType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad",
                            "encargado_produccion"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        galpon = Galpon.objects.filter(pk=galpon_id, granja=granja).first()
        if not galpon:
            raise ValueError("Galpón no encontrado.")
        tipos_validos = {t[0] for t in LimpiezaGalpon.TIPOS}
        if tipo not in tipos_validos:
            raise ValueError(f"Tipo inválido: {tipo}")
        return LimpiezaGalpon.objects.create(
            galpon=galpon, fecha=fecha, tipo=tipo,
            productos_usados=productos_usados, responsable=responsable,
        )

    @strawberry.mutation
    def crear_control_roedores(
        self, info: Info, fecha: date, ubicacion: str,
        tipo: str = "", productos_usados: str = "",
        responsable: str = "", observaciones: str = "",
    ) -> ControlRoedoresType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_sanidad"])
        _verificar_modulo(info, "sanidad")
        granja = _granja_por_defecto(info)
        if not ubicacion.strip():
            raise ValueError("La ubicación es obligatoria.")
        return ControlRoedores.objects.create(
            granja=granja, fecha=fecha, tipo=tipo, ubicacion=ubicacion.strip(),
            productos_usados=productos_usados, responsable=responsable,
            observaciones=observaciones,
        )

        # ============================================================
    # CONSUMO DE INSUMOS (alimento, medicamentos, etc.)
    # ============================================================
    @strawberry.mutation
    def crear_consumo_insumo(
        self, info: Info,
        lote_id: strawberry.ID,
        insumo_id: strawberry.ID,
        fecha: date,
        cantidad: Decimal,
        observaciones: str = "",
        granja_id: Optional[strawberry.ID] = None,
    ) -> ConsumoInsumoType:
        """
        Registra el consumo de un insumo por un lote.

        - Valida stock suficiente.
        - Descuenta stock del insumo.
        - Registra MovimientoStock (salida/consumo).
        - Alimenta el bloqueo sanitario (MedicamentoEnAlimento + retiro).
        """
        requerir_rol(
            info,
            ["superadmin", "admin_granja", "encargado_sanidad",
             "encargado_produccion", "encargado_almacen"],
        )
        _verificar_modulo(info, "sanidad")
        granja = _granja_para_escritura(info, granja_id)

        # --- Validaciones básicas ---
        if cantidad is None or cantidad <= 0:
            raise ValueError("La cantidad consumida debe ser mayor que cero.")
        if fecha > timezone.now().date():
            raise ValueError("La fecha del consumo no puede ser futura.")

        with transaction.atomic():
            # --- Validar lote ---
            lote = Lote.objects.select_related("granja", "galpon").filter(
                pk=lote_id, granja=granja,
            ).first()
            if not lote:
                raise ValueError("Lote no encontrado en esta granja.")
            if lote.estado in ("baja", "finalizado"):
                raise ValueError(
                    f"El lote está en estado '{lote.estado}' y no admite consumos."
                )

            # --- Validar insumo + bloquear stock ---
            insumo = Insumo.objects.select_for_update().filter(
                pk=insumo_id, granja=granja,
            ).first()
            if not insumo:
                raise ValueError("Insumo no encontrado en esta granja.")
            if insumo.stock < cantidad:
                raise ValueError(
                    f"Stock insuficiente de '{insumo.nombre}'. "
                    f"Disponible: {insumo.stock}, solicitado: {cantidad}."
                )

            # --- Validar duplicado (lote, insumo, fecha) ---
            if ConsumoInsumo.objects.filter(
                lote=lote, insumo=insumo, fecha=fecha,
            ).exists():
                raise ValueError(
                    f"Ya existe un consumo de '{insumo.nombre}' "
                    f"para el lote '{lote.codigo}' en la fecha {fecha}."
                )

            # --- Crear consumo ---
            consumo = ConsumoInsumo.objects.create(
                granja=granja, lote=lote, insumo=insumo,
                fecha=fecha, cantidad=cantidad,
                observaciones=(observaciones or "").strip(),
            )

            # --- Descontar stock ---
            Insumo.objects.filter(pk=insumo.pk).update(
                stock=F("stock") - cantidad
            )

            # --- Registrar movimiento de stock ---
            _registrar_movimiento_stock(
                granja, "salida", "consumo", cantidad,
                insumo=insumo,
                referencia=f"Consumo lote {lote.codigo}",
            )

        _auditar(
            info, accion="crear", modelo="ConsumoInsumo", objeto_id=consumo.pk,
            detalle={
                "lote": lote.codigo,
                "insumo": insumo.nombre,
                "cantidad": str(cantidad),
                "fecha": str(fecha),
            },
            granja=granja,
        )
        return consumo
    # ============================================================
    # AVES + TRAZABILIDAD
    # ============================================================
    @strawberry.mutation
    def registrar_peso(
        self, info: Info, lote_id: strawberry.ID, fecha: date,
        peso_promedio_g: Decimal, muestras: int = 0, observaciones: str = "",
    ) -> RegistroPesoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        if peso_promedio_g <= 0:
            raise ValueError("El peso promedio debe ser mayor a 0 g.")
        return RegistroPeso.objects.create(
            lote=lote, fecha=fecha, peso_promedio_g=peso_promedio_g,
            muestras=muestras, observaciones=observaciones,
        )

    @strawberry.mutation
    def crear_incubacion(
        self, info: Info, lote_madre_id: strawberry.ID, fecha_puesta: date,
        huevos_incubados: int, fecha_eclosion: Optional[date] = None,
        pollitos_nacidos: Optional[int] = None, observaciones: str = "",
    ) -> IncubacionType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_madre_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote madre no encontrado.")
        if huevos_incubados <= 0:
            raise ValueError("La cantidad de huevos incubados debe ser mayor a 0.")
        if pollitos_nacidos is not None and pollitos_nacidos > huevos_incubados:
            raise ValueError("Los pollitos nacidos no pueden superar los huevos incubados.")
        if pollitos_nacidos is not None and not fecha_eclosion:
            raise ValueError("Si registras pollitos nacidos, indica la fecha de eclosión.")
        return Incubacion.objects.create(
            lote_madre=lote, fecha_puesta=fecha_puesta,
            fecha_eclosion=fecha_eclosion, huevos_incubados=huevos_incubados,
            pollitos_nacidos=pollitos_nacidos, observaciones=observaciones,
        )

    @strawberry.mutation
    def registrar_venta_ave(
        self, info: Info, lote_id: strawberry.ID, cliente_id: strawberry.ID,
        fecha: date, cantidad: int, precio_unitario: Decimal,
        tipo: str = "viva", peso_total_kg: Optional[Decimal] = None,
        observaciones: str = "",
    ) -> VentaAveType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas",
                            "encargado_produccion"])
        _verificar_modulo(info, "aves")
        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")
        cliente = Cliente.objects.filter(pk=cliente_id, granja=granja).first()
        if not cliente:
            raise ValueError("Cliente no encontrado en esta granja.")
        tipos_validos = {t[0] for t in VentaAve.TIPOS}
        if tipo not in tipos_validos:
            raise ValueError(f"Tipo inválido: {tipo}")
        if cantidad <= 0:
            raise ValueError("La cantidad debe ser mayor a 0.")
        if cantidad > lote.aves_actuales:
            raise ValueError(
                f"No puedes vender {cantidad} aves. El lote '{lote.codigo}' "
                f"solo tiene {lote.aves_actuales} disponibles."
            )
        if precio_unitario < 0:
            raise ValueError("El precio unitario no puede ser negativo.")
        with transaction.atomic():
            venta = VentaAve.objects.create(
                lote=lote, cliente=cliente, fecha=fecha, tipo=tipo,
                cantidad=cantidad, peso_total_kg=peso_total_kg,
                precio_unitario=precio_unitario, observaciones=observaciones,
            )
            MovimientoAve.objects.create(
                lote=lote, galpon=lote.galpon, tipo="venta",
                cantidad=cantidad, fecha=fecha,
                motivo=f"Venta de aves #{venta.pk}",
            )
        return venta

    @strawberry.mutation
    def recalcular_costo_lote(
        self, info: Info, lote_id: strawberry.ID,
        alimento_total: Optional[Decimal] = None,
        medicinas_total: Optional[Decimal] = None,
        vacunas_total: Optional[Decimal] = None,
        mano_obra_total: Optional[Decimal] = None,
        auto_calcular: bool = True,
    ) -> CostoLoteType:
        """
        Recalcula el CostoLote de un lote.

        - Si `auto_calcular=True` (default): recalcula alimento, medicinas y
        vacunas desde ConsumoInsumo (única fuente de verdad).
        - Si `auto_calcular=False`: usa solo los valores manuales pasados.
        - Los valores manuales (`alimento_total`, etc.) SIEMPRE sobrescriben
        el cálculo automático si se envían.
        - `mano_obra_total` NUNCA se auto-calcula (siempre manual).
        """
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "aves")

        granja = _granja_por_defecto(info)
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")

        # Validar valores manuales
        for campo, valor in [
            ("alimento_total", alimento_total),
            ("medicinas_total", medicinas_total),
            ("vacunas_total", vacunas_total),
            ("mano_obra_total", mano_obra_total),
        ]:
            if valor is not None and valor < 0:
                raise ValueError(f"{campo} no puede ser negativo.")

        # 1) Cálculo automático desde ConsumoInsumo
        if auto_calcular:
            costo = CostoLote.recalcular_para_lote(lote)
        else:
            costo, _ = CostoLote.objects.get_or_create(lote=lote)

        # 2) Sobrescribir con valores manuales si vienen
        campos_a_actualizar = []
        for campo, valor in [
            ("alimento_total", alimento_total),
            ("medicinas_total", medicinas_total),
            ("vacunas_total", vacunas_total),
            ("mano_obra_total", mano_obra_total),
        ]:
            if valor is not None:
                setattr(costo, campo, valor)
                campos_a_actualizar.append(campo)

        if campos_a_actualizar:
            costo.save(update_fields=campos_a_actualizar + ["actualizado_en"])
            costo.recalcular()  # recalcula costo_por_huevo con quantize

        # 3) Auditoría
        _auditar(
            info, accion="editar", modelo="CostoLote",
            objeto_id=costo.pk, granja=granja,
            detalle={
                "lote": lote.codigo,
                "auto_calcular": auto_calcular,
                "alimento_total": str(costo.alimento_total),
                "medicinas_total": str(costo.medicinas_total),
                "vacunas_total": str(costo.vacunas_total),
                "mano_obra_total": str(costo.mano_obra_total),
                "costo_por_huevo": str(costo.costo_por_huevo),
            },
        )
        return costo

    @strawberry.mutation
    def registrar_faena(
        self, info: Info,
        lote_id: strawberry.ID,
        fecha: date,
        cantidad_aves: int,
        peso_vivo_kg: Decimal,
        peso_canal_kg: Decimal,
        tipo: str = "parcial",
        responsable: str = "",
        observaciones: Optional[str] = None,
    ) -> RegistroFaenaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion"])
        _verificar_modulo(info, "faenado")
        granja = _granja_por_defecto(info)

    # --- Validar responsable obligatorio ---
        responsable = (responsable or "").strip()
        if not responsable:
            raise ValueError("El responsable de la faena es obligatorio.")

    # --- Validar lote ---
        lote = Lote.objects.filter(pk=lote_id, granja=granja).first()
        if not lote:
            raise ValueError("Lote no encontrado.")

    # --- Validar cantidad ---
        if cantidad_aves <= 0:
            raise ValueError("La cantidad de aves debe ser mayor a 0.")
        if cantidad_aves > lote.aves_actuales:
            raise ValueError(
                f"No puedes faenar {cantidad_aves} aves. "
                f"El lote '{lote.codigo}' solo tiene {lote.aves_actuales} disponibles."
            )

    # --- Validar pesos ---
        if peso_vivo_kg <= 0:
            raise ValueError("El peso vivo debe ser mayor a 0.")
        if peso_canal_kg <= 0:
            raise ValueError("El peso canal debe ser mayor a 0.")
        if peso_canal_kg > peso_vivo_kg:
            raise ValueError(
                "El peso canal no puede ser mayor al peso vivo "
                "(el rendimiento no puede superar el 100%)."
            )

    # --- Validar tipo ---
        tipos_validos = {t[0] for t in RegistroFaena.TIPOS}
        if tipo not in tipos_validos:
            raise ValueError(f"Tipo de faena inválido: '{tipo}'.")

        with transaction.atomic():
            # 1. Crear el RegistroFaena
            registro = RegistroFaena.objects.create(
                granja=granja,
                lote=lote,
                fecha=fecha,
                tipo=tipo,
                cantidad_aves=cantidad_aves,
                peso_vivo_kg=peso_vivo_kg,
                peso_canal_kg=peso_canal_kg,
                responsable=responsable,
                observaciones=observaciones or "",
            )

        # 2. Registrar el movimiento de aves (salida del lote)
            MovimientoAve.objects.create(
                lote=lote,
                galpon=lote.galpon,
                tipo="faena",
                cantidad=cantidad_aves,
                fecha=fecha,
                motivo=f"Faena #{registro.id} ({registro.get_tipo_display()})",
            )

        # 3. ✅ NUEVO: Generar stock de carne
            producto_carne, _ = Producto.objects.get_or_create(
                granja=granja,
                tipo="carne",
                presentacion="granel",
                calidad="fresco",
                defaults={
                    "nombre": "Carne de ave (canal)",
                    "unidad_medida": "kg",
                    "precio_unitario": Decimal("0"),
                    "stock": Decimal("0"),
                    "stock_minimo": Decimal("0"),
                    "activo": True,
                },
            )
        # Sumar el peso canal al stock
            Producto.objects.filter(pk=producto_carne.pk).update(
                stock=F("stock") + peso_canal_kg
            )

        # 4. ✅ NUEVO: Movimiento de stock (trazabilidad)
            almacen = Almacen.objects.filter(granja=granja, activo=True).first()
            if almacen:
                MovimientoStock.objects.create(
                    granja=granja,
                    almacen=almacen,
                    producto=producto_carne,
                    tipo="entrada",
                    motivo="produccion",
                    cantidad=peso_canal_kg,
                    referencia=f"Faena #{registro.id}",
                )

        # 5. Auditoría
            user = usuario_desde_request(info.context.request)
            Auditoria.objects.create(
                granja=granja, usuario=user, usuario_texto=user.username,
                accion="crear", modelo="RegistroFaena",
                objeto_id=str(registro.id),
                detalle={
                    "lote": lote.codigo,
                    "cantidad_aves": cantidad_aves,
                    "peso_vivo_kg": str(peso_vivo_kg),
                    "peso_canal_kg": str(peso_canal_kg),
                    "rendimiento_pct": str(registro.rendimiento_pct),
                    "responsable": responsable,
                    "carne_generada_kg": str(peso_canal_kg),
                },
            )

            return registro

    # ============================================================
    # FACTURACIÓN INTERNA — RECIBOS (FASE 4)
    # ============================================================
    @strawberry.mutation
    def crear_recibo(
        self, info: Info, tipo: str, numero: str, fecha: date,
        cliente_o_proveedor: str, total: Decimal, forma_pago: str,
        detalle: Optional[JSON] = None,
        nit: str = "", observaciones: str = "",
    ) -> ReciboType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas",
                            "encargado_almacen"])
        granja = _granja_por_defecto(info)
        tipos_validos = {t[0] for t in Recibo.TIPOS}
        if tipo not in tipos_validos:
            raise ValueError(f"Tipo inválido: {tipo}")
        numero = numero.strip()
        if not numero:
            raise ValueError("El número de recibo es obligatorio.")
        if Recibo.objects.filter(granja=granja, numero=numero).exists():
            raise ValueError(f"Ya existe un recibo con número '{numero}'.")
        if total < 0:
            raise ValueError("El total no puede ser negativo.")
        return Recibo.objects.create(
            granja=granja, tipo=tipo, numero=numero, fecha=fecha,
            cliente_o_proveedor=cliente_o_proveedor, nit=nit,
            detalle=detalle if detalle is not None else [],
            total=total, forma_pago=forma_pago, observaciones=observaciones,
        )

    @strawberry.mutation
    def anular_recibo(self, info: Info, id: strawberry.ID, motivo: str = "") -> bool:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        recibo = Recibo.objects.filter(pk=id, granja=granja).first()
        if not recibo:
            return False
        # NOTA: Recibo no tiene campo `estado`; dejamos traza en observaciones.
        recibo.observaciones = (
            (recibo.observaciones + "\n" if recibo.observaciones else "")
            + f"[ANULADO] {motivo or 'sin motivo'}"
        )
        recibo.save(update_fields=["observaciones"])
        return True

    # ============================================================
    # NOTIFICACIONES: REGLAS
    # ============================================================
    @strawberry.mutation
    def crear_regla_notificacion(
        self, info: Info, tipo: str, umbral: Decimal,
        canal: str = "email", destinatarios: Optional[JSON] = None,
        activo: bool = True,
    ) -> ReglaNotificacionType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)

        canales_validos = {c[0] for c in ReglaNotificacion.CANALES}
        if canal not in canales_validos:
            raise ValueError(f"Canal inválido: {canal}")

        if umbral is None or umbral < 0:
            raise ValueError("El umbral no puede ser negativo.")

        if destinatarios is not None and not isinstance(destinatarios, list):
            raise ValueError("Los destinatarios deben ser una lista.")

        return ReglaNotificacion.objects.create(
            granja=granja, tipo=tipo, umbral=umbral, canal=canal,
            destinatarios=destinatarios or [], activo=activo,
        )

    @strawberry.mutation
    def actualizar_regla_notificacion(
        self, info: Info, id: strawberry.ID,
        tipo: Optional[str] = None,
        umbral: Optional[Decimal] = None,
        canal: Optional[str] = None,
        destinatarios: Optional[JSON] = None,
        activo: Optional[bool] = None,
    ) -> Optional[ReglaNotificacionType]:
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)

        regla = ReglaNotificacion.objects.filter(pk=id, granja=granja).first()
        if not regla:
            return None

        if canal is not None:
            canales_validos = {c[0] for c in ReglaNotificacion.CANALES}
            if canal not in canales_validos:
                raise ValueError(f"Canal inválido: {canal}")

        if umbral is not None and umbral < 0:
            raise ValueError("El umbral no puede ser negativo.")

        if destinatarios is not None and not isinstance(destinatarios, list):
            raise ValueError("Los destinatarios deben ser una lista.")

        for campo, valor in [
            ("tipo", tipo),
            ("umbral", umbral),
            ("canal", canal),
            ("destinatarios", destinatarios),
            ("activo", activo),
        ]:
            if valor is not None:
                setattr(regla, campo, valor)

        regla.save()
        return regla

    @strawberry.mutation
    def eliminar_regla_notificacion(
        self, info: Info, id: strawberry.ID
    ) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)
        eliminado, _ = ReglaNotificacion.objects.filter(pk=id, granja=granja).delete()
        return eliminado > 0

    @strawberry.mutation
    def toggle_regla_notificacion(
        self, info: Info, id: strawberry.ID
    ) -> Optional[ReglaNotificacionType]:
        """Activa/desactiva una regla (invierte el valor actual)."""
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)
        regla = ReglaNotificacion.objects.filter(pk=id, granja=granja).first()
        if not regla:
            return None
        regla.activo = not regla.activo
        regla.save(update_fields=["activo"])
        return regla

    # ============================================================
    # NOTIFICACIONES: INSTANCIAS
    # ============================================================
    @strawberry.mutation
    def marcar_notificacion_leida(
        self, info: Info, id: strawberry.ID, leida: bool = True
    ) -> Optional[NotificacionType]:
        requerir_rol(info, [
            "superadmin", "admin_granja", "encargado_produccion",
            "encargado_ventas", "encargado_almacen", "encargado_sanidad",
        ])
        _verificar_modulo(info, "notificaciones")
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        notif = Notificacion.objects.filter(pk=id).first()
        if not notif:
            return None

        # Permiso: superadmin puede todo; el resto solo su granja
        if not user.es_superadmin:
            if not user.granja_id or str(notif.granja_id) != str(user.granja_id):
                raise ValueError("No tienes permiso sobre esta notificación.")

        notif.leida = leida
        notif.save(update_fields=["leida"])
        return notif

    @strawberry.mutation
    def marcar_todas_leidas(
        self, info: Info, granja_id: Optional[strawberry.ID] = None
    ) -> int:
        """Marca como leídas todas las notificaciones. Devuelve cuántas se actualizaron."""
        _verificar_modulo(info, "notificaciones")
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        if user.es_superadmin:
            if granja_id:
                qs = Notificacion.objects.filter(granja_id=granja_id)
            else:
                qs = Notificacion.objects.all()
        else:
            if not user.granja_id:
                raise ValueError("Tu usuario no tiene una granja asignada.")
            qs = Notificacion.objects.filter(granja_id=user.granja_id)

        return qs.filter(leida=False).update(leida=True)

    # ============================================================
    # NOTIFICACIONES: EVALUACIÓN DE REGLAS
    # ============================================================
    @strawberry.mutation
    def evaluar_reglas_notificacion(self, info: Info) -> int:
        """
        Evalúa todas las ReglaNotificacion activas de la granja.
        Crea Notificacion para cada condición cumplida.
        Evita duplicados: no crea una notificación idéntica si ya
        existe una con el mismo mensaje en las últimas 24h.
        Devuelve el número de notificaciones nuevas creadas.
        """
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)
        ahora = timezone.now()
        hace_24h = ahora - timedelta(hours=24)
        hoy = timezone.localdate()

        reglas = ReglaNotificacion.objects.filter(granja=granja, activo=True)
        if not reglas.exists():
            return 0

        creadas = 0

        def _crear_si_no_existe(regla, mensaje):
            nonlocal creadas
            ya_existe = Notificacion.objects.filter(
                granja=granja, regla=regla,
                mensaje=mensaje,
                creada_en__gte=hace_24h,
            ).exists()
            if not ya_existe:
                Notificacion.objects.create(
                    granja=granja, regla=regla,
                    mensaje=mensaje, leida=False,
                )
                creadas += 1

        for regla in reglas:
            tipo = regla.tipo
            umbral = regla.umbral

            if tipo == "stock_bajo":
                insumos_bajos = [i for i in Insumo.objects.filter(granja=granja) if i.stock_bajo]
                if len(insumos_bajos) >= int(umbral or 1):
                    nombres = ", ".join(i.nombre for i in insumos_bajos[:5])
                    extra = "" if len(insumos_bajos) <= 5 else f" y {len(insumos_bajos) - 5} más"
                    _crear_si_no_existe(
                        regla, f"📦 Stock bajo en {len(insumos_bajos)} insumos: {nombres}{extra}."
                    )

            elif tipo == "insumo_por_vencer":
                dias = int(umbral or 30)
                limite = hoy + timedelta(days=dias)
                proximos = Insumo.objects.filter(
                    granja=granja, fecha_vencimiento__isnull=False,
                    fecha_vencimiento__gte=hoy, fecha_vencimiento__lte=limite,
                )
                if proximos.exists():
                    nombres = ", ".join(i.nombre for i in proximos[:5])
                    _crear_si_no_existe(
                        regla, f"⏳ {proximos.count()} insumo(s) vencen en {dias} días: {nombres}."
                    )

            elif tipo == "vacuna_proxima":
                dias = int(umbral or 3)
                limite = hoy + timedelta(days=dias)
                pendientes = PlanSanitario.objects.filter(
                    lote__granja=granja, aplicada=False, fecha_programada__lte=limite,
                ).select_related("vacuna", "lote", "insumo")
                for p in pendientes:
                    vencida = p.fecha_programada < hoy
                    estado = "VENCIDA" if vencida else "próxima"
                    _crear_si_no_existe(
                        regla, f"💉 Vacuna {estado}: {_nombre_vacuna(p)} en lote "
                        f"{p.lote.codigo} ({p.fecha_programada})."
                    )

            elif tipo == "tratamiento_activo":
                activos = Tratamiento.objects.filter(
                    lote__granja=granja, completado=False, periodo_retiro_dias__gt=0,
                ).select_related("lote", "medicamento")
                for t in activos:
                    if t.fecha_inicio:
                        fecha_limite = t.fecha_inicio + timedelta(days=t.periodo_retiro_dias)
                        if hoy <= fecha_limite:
                            dias_restantes = (fecha_limite - hoy).days
                            _crear_si_no_existe(
                                regla, f"🚫 BLOQUEO SANITARIO: {t.medicamento.nombre} en lote "
                                f"{t.lote.codigo}. Retiro hasta {fecha_limite} "
                                f"({dias_restantes} días restantes)."
                            )

            elif tipo == "mortalidad_alta":
                hace_7 = hoy - timedelta(days=7)
                muertes = MovimientoAve.objects.filter(
                    lote__granja=granja, tipo="muerte", fecha__gte=hace_7,
                ).aggregate(t=Sum("cantidad"))["t"] or 0
                if muertes >= int(umbral or 0):
                    _crear_si_no_existe(
                        regla, f"⚠️ Mortalidad alta: {muertes} aves en los últimos 7 días."
                    )

            elif tipo == "limpieza_pendiente":
                dias = int(umbral or 30)
                limite = hoy - timedelta(days=dias)
                for g in Galpon.objects.filter(granja=granja, activo=True):
                    ultima = LimpiezaGalpon.objects.filter(galpon=g).order_by("-fecha").first()
                    if not ultima or ultima.fecha <= limite:
                        _crear_si_no_existe(
                            regla, f"🧹 Galpón {g.codigo} sin limpieza en más de {dias} días."
                        )

            elif tipo == "postura_baja":
                hace_7 = hoy - timedelta(days=7)
                prods = Produccion.objects.filter(
                    granja=granja, fecha__gte=hace_7,
                ).aggregate(t=Sum("total"))["t"] or 0
                if prods <= int(umbral or 0):
                    _crear_si_no_existe(
                        regla, f"🥚 Postura baja: {prods} huevos en los últimos 7 días."
                    )

        return creadas

    @strawberry.mutation
    def eliminar_regla_notificacion(
        self, info: Info, id: strawberry.ID
    ) -> bool:
        requerir_rol(info, ["superadmin", "admin_granja"])
        _verificar_modulo(info, "notificaciones")
        granja = _granja_por_defecto(info)
        eliminado, _ = ReglaNotificacion.objects.filter(pk=id, granja=granja).delete()
        return eliminado > 0

    
    # ============================================================
    # BIOSEGURIDAD Y AMBIENTE — FASE 8
    # ============================================================
   # avicontrol/schema.py — dentro de class Mutation

# ============================================================
# AMBIENTE — CARGA MANUAL (SOLO SUPERADMIN, DEBUG/HISTÓRICO)
# ============================================================
    @strawberry.mutation
    def registrar_ambiente_manual(
        self, info: Info, galpon_id: strawberry.ID, fecha: date,
        temperatura_c: Optional[Decimal] = None,
        humedad_pct: Optional[Decimal] = None,
        consumo_agua_l: Optional[Decimal] = None,
        observaciones: str = "",
    ) -> RegistroAmbienteType:
        """
        Registro MANUAL de una lectura ambiental.
        - Admin de granja y encargado de producción pueden cargar histórico,
          corregir lecturas erróneas o probar el módulo.
        - Los datos reales de sensores llegan por `ingesta_sensor_ambiente`.
        """
        requerir_rol(
            info,
            ["superadmin", "admin_granja", "encargado_produccion"],
        )
        _verificar_modulo(info, "ambiente")

        granja = _granja_por_defecto(info)
        galpon = Galpon.objects.filter(pk=galpon_id, granja=granja).first()
        if not galpon:
            raise ValueError("Galpón no encontrado.")

        # Al menos una métrica
        if temperatura_c is None and humedad_pct is None and consumo_agua_l is None:
            raise ValueError("Registra al menos temperatura, humedad o consumo de agua.")

        # Rangos
        if temperatura_c is not None and not (Decimal("-50") <= temperatura_c <= Decimal("80")):
            raise ValueError("Temperatura fuera de rango razonable (-50 a 80 °C).")
        if humedad_pct is not None and not (Decimal("0") <= humedad_pct <= Decimal("100")):
            raise ValueError("La humedad debe estar entre 0 y 100 %.")
        if consumo_agua_l is not None and consumo_agua_l < 0:
            raise ValueError("El consumo de agua no puede ser negativo.")

        # Marca de origen en observaciones
        obs_final = (observaciones or "").strip()
        prefijo = "[MANUAL]"
        if not obs_final.startswith(prefijo):
            obs_final = f"{prefijo} {obs_final}".strip()

        registro = RegistroAmbiente.objects.create(
            galpon=galpon,
            fecha=fecha,
            temperatura_c=temperatura_c,
            humedad_pct=humedad_pct,
            consumo_agua_l=consumo_agua_l,
            observaciones=obs_final,
        )

        # Auditoría
        _auditar(
            info, accion="crear", modelo="RegistroAmbiente",
            objeto_id=registro.pk,
            detalle={
                "origen": "manual",
                "galpon": galpon.codigo,
                "fecha": str(fecha),
                "temperatura_c": str(temperatura_c) if temperatura_c is not None else None,
                "humedad_pct": str(humedad_pct) if humedad_pct is not None else None,
                "consumo_agua_l": str(consumo_agua_l) if consumo_agua_l is not None else None,
            },
            granja=granja,
        )

        return registro

# ============================================================
# MÓDULO AMBIENTE — HARDWARE / API KEY
# ============================================================

    @strawberry.mutation
    def generar_api_key_ambiente(self, info: Info) -> ConfiguracionGranjaType:
        """Genera (o regenera) la API key para los sensores de esta granja."""
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        config, _ = ConfiguracionGranja.objects.get_or_create(
            granja=granja, defaults={"modulos_activos": list(MODULOS_DEFAULT)},
        )
        config.ambiente_api_key = secrets.token_urlsafe(32)
        if not config.ambiente_habilitado_en:
            config.ambiente_habilitado_en = timezone.now()
        config.save(update_fields=["ambiente_api_key", "ambiente_habilitado_en"])
        return config


    @strawberry.mutation
    def revocar_api_key_ambiente(self, info: Info) -> ConfiguracionGranjaType:
        """Revoca la API key. Los sensores dejarán de poder enviar datos."""
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        config, _ = ConfiguracionGranja.objects.get_or_create(granja=granja)
        config.ambiente_api_key = None
        config.save(update_fields=["ambiente_api_key"])
        return config


    @strawberry.mutation
    def toggle_modulo_ambiente(
        self, info: Info, activo: bool
    ) -> ConfiguracionGranjaType:
        requerir_rol(info, ["superadmin", "admin_granja"])
        granja = _granja_por_defecto(info)
        config, _ = ConfiguracionGranja.objects.get_or_create(
            granja=granja, defaults={"modulos_activos": list(MODULOS_DEFAULT)},
        )

        modulos = set(config.modulos_activos or [])

        if activo:
            modulos.add("ambiente")
            if not config.ambiente_api_key:
                config.ambiente_api_key = secrets.token_urlsafe(32)
                config.ambiente_habilitado_en = timezone.now()
            config.modulos_activos = list(modulos)
            config.save(update_fields=[
                "modulos_activos", "ambiente_api_key", "ambiente_habilitado_en",
            ])
        else:
            modulos.discard("ambiente")
            config.modulos_activos = list(modulos)
            config.save(update_fields=["modulos_activos"])

        _auditar(
            info, accion="editar", modelo="ConfiguracionGranja",
            objeto_id=config.pk,
            detalle={"ambiente_activo": activo, "modulos": config.modulos_activos},
            granja=granja,
        )
        return config


    @strawberry.mutation
    def ingesta_sensor_ambiente(
        self, info: Info,
        api_key: str,
        galpon_codigo: str,
        temperatura_c: Optional[Decimal] = None,
        humedad_pct: Optional[Decimal] = None,
        consumo_agua_l: Optional[Decimal] = None,
        fecha: Optional[date] = None,
    ) -> RegistroAmbienteType:
        """
        Endpoint de ingesta para sensores físicos.
        NO requiere sesión de usuario: usa la API key de la granja.
        El sensor debe enviar: api_key, galpon_codigo y al menos una métrica.
        """
        granja = Granja.objects.filter(activo=True).filter(
            configuracion_modulos__ambiente_api_key=api_key,
        ).first()
        if not granja:
            raise ValueError("API key inválida o granja inactiva.")

        config = getattr(granja, "configuracion_modulos", None)
        if not config or "ambiente" not in (config.modulos_activos or []):
            raise ValueError("El módulo Ambiente no está activo para esta granja.")

        galpon = Galpon.objects.filter(granja=granja, codigo=galpon_codigo).first()
        if not galpon:
            raise ValueError(f"Galpón '{galpon_codigo}' no encontrado.")

        if temperatura_c is None and humedad_pct is None and consumo_agua_l is None:
            raise ValueError("El sensor debe enviar al menos una métrica.")

        if temperatura_c is not None and not (Decimal("-50") <= temperatura_c <= Decimal("80")):
            raise ValueError("Temperatura fuera de rango (-50 a 80 °C).")
        if humedad_pct is not None and not (Decimal("0") <= humedad_pct <= Decimal("100")):
            raise ValueError("Humedad fuera de rango (0 a 100 %).")
        if consumo_agua_l is not None and consumo_agua_l < 0:
            raise ValueError("Consumo de agua no puede ser negativo.")

        return RegistroAmbiente.objects.create(
            galpon=galpon,
            fecha=fecha or timezone.localdate(),
            temperatura_c=temperatura_c,
            humedad_pct=humedad_pct,
            consumo_agua_l=consumo_agua_l,
            observaciones="",
        )
    # ============================================================
    # MUTATIONS: FABRICACIÓN DE ALIMENTO (FASE 9.4)
    # ============================================================
    @strawberry.mutation
    def crear_materia_prima(
        self, info: Info, nombre: str, costo_por_kg: Decimal,
        stock_kg: Decimal = Decimal("0"),
        stock_minimo_kg: Decimal = Decimal("0"),
        unidad_medida: str = "kg", descripcion: str = "",
    ) -> MateriaPrimaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)
        if MateriaPrima.objects.filter(granja=granja, nombre=nombre).exists():
            raise ValueError(f"Ya existe la materia prima '{nombre}'.")
        return MateriaPrima.objects.create(
            granja=granja, nombre=nombre, descripcion=descripcion,
            unidad_medida=unidad_medida, stock_kg=stock_kg,
            stock_minimo_kg=stock_minimo_kg, costo_por_kg=costo_por_kg,
        )

    @strawberry.mutation
    def reabastecer_materia_prima(
        self, info: Info, id: strawberry.ID, cantidad_kg: Decimal,
    ) -> MateriaPrimaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)
        if cantidad_kg <= 0:
            raise ValueError("La cantidad debe ser mayor a cero.")
        with transaction.atomic():
            mp = MateriaPrima.objects.select_for_update().filter(pk=id, granja=granja).first()
            if not mp:
                raise ValueError("Materia prima no encontrada.")
            MateriaPrima.objects.filter(pk=mp.pk).update(stock_kg=F("stock_kg") + cantidad_kg)
            mp.refresh_from_db()
        return mp

    @strawberry.mutation
    def crear_formula_alimento(
        self, info: Info, nombre: str,
        ingredientes: List[IngredienteFormulaInput],
        etapa_lote: str = "general", descripcion: str = "",
    ) -> FormulaAlimentoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)

        if not ingredientes:
            raise ValueError("La fórmula debe tener al menos un ingrediente.")

        suma = sum((i.porcentaje for i in ingredientes), Decimal("0"))
        if abs(suma - Decimal("100")) > Decimal("0.01"):
            raise ValueError(f"Los porcentajes deben sumar 100%. Actualmente suman {suma}%.")

        if FormulaAlimento.objects.filter(granja=granja, nombre=nombre).exists():
            raise ValueError(f"Ya existe la fórmula '{nombre}'.")

        with transaction.atomic():
            formula = FormulaAlimento.objects.create(
                granja=granja, nombre=nombre, etapa_lote=etapa_lote,
                descripcion=descripcion,
            )
            for ing in ingredientes:
                mp = MateriaPrima.objects.filter(
                    pk=ing.materia_prima_id, granja=granja, activo=True
                ).first()
                if not mp:
                    raise ValueError(f"Materia prima no encontrada: {ing.materia_prima_id}")
                IngredienteFormula.objects.create(
                    formula=formula, materia_prima=mp, porcentaje=ing.porcentaje,
                )
        return FormulaAlimento.objects.prefetch_related(
            "ingredientes__materia_prima"
        ).get(pk=formula.pk)

    @strawberry.mutation
    def fabricar_alimento(
        self, info: Info,
        formula_id: strawberry.ID,
        fecha: date,
        cantidad_kg: Decimal,
        insumo_generado_id: Optional[strawberry.ID] = None,
        responsable: str = "",
        observaciones: str = "",
    ) -> ProduccionAlimentoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"])
        _verificar_modulo(info, "fabricacion_alimento")
        granja = _granja_por_defecto(info)

        if cantidad_kg <= 0:
            raise ValueError("La cantidad a producir debe ser mayor a cero.")

        formula = FormulaAlimento.objects.filter(
            pk=formula_id, granja=granja
        ).prefetch_related("ingredientes__materia_prima").first()
        if not formula:
            raise ValueError("Fórmula no encontrada.")

        ingredientes = list(formula.ingredientes.all())
        if not ingredientes:
            raise ValueError("La fórmula no tiene ingredientes.")

        insumo_generado = None
        if insumo_generado_id:
            insumo_generado = Insumo.objects.filter(
                pk=insumo_generado_id, granja=granja, tipo="alimento"
            ).first()
            if not insumo_generado:
                raise ValueError("El insumo generado debe ser de tipo 'alimento'.")
        else:
            # Auto-crear insumo de alimento si no se especificó
            insumo_generado, _ = Insumo.objects.get_or_create(
                granja=granja,
                nombre=f"Alimento {formula.nombre}",
                tipo="alimento",
                defaults={
                    "stock": Decimal("0"),
                    "stock_minimo": Decimal("0"),
                    "precio_unitario": Decimal("0"),
                    "presentacion": "kg",
                },
            )
        faltantes = []
        consumos = []
        for ing in ingredientes:
            necesario = cantidad_kg * (ing.porcentaje / Decimal("100"))
            consumos.append((ing.materia_prima, necesario))
            if ing.materia_prima.stock_kg < necesario:
                faltantes.append(
                    f"{ing.materia_prima.nombre}: necesitas {necesario:.2f}kg, "
                    f"hay {ing.materia_prima.stock_kg:.2f}kg"
                )
        if faltantes:
            raise ValueError("Stock insuficiente:\n- " + "\n- ".join(faltantes))

        with transaction.atomic():
            costo_total = Decimal("0")
            for mp, necesario in consumos:
                mp_refrescada = MateriaPrima.objects.select_for_update().get(pk=mp.pk)
                mp_refrescada.stock_kg -= necesario
                mp_refrescada.save(update_fields=["stock_kg"])
                costo_total += necesario * mp_refrescada.costo_por_kg

            costo_por_kg = (costo_total / cantidad_kg).quantize(Decimal("0.01"))

            produccion = ProduccionAlimento.objects.create(
                granja=granja, formula=formula, fecha=fecha,
                cantidad_kg=cantidad_kg,
                costo_total=costo_total,
                costo_por_kg=costo_por_kg,
                insumo_generado=insumo_generado,
                responsable=responsable, observaciones=observaciones,
            )

            if insumo_generado:
                insumo_generado.stock += cantidad_kg
                insumo_generado.save(update_fields=["stock"])
                almacen = Almacen.objects.filter(granja=granja).first() or Almacen.objects.create(
                    granja=granja, nombre="Almacén principal"
                )
                MovimientoStock.objects.create(
                    granja=granja, almacen=almacen, insumo=insumo_generado,
                    tipo="entrada", cantidad=cantidad_kg, motivo="produccion",
                    referencia=f"Fabricación: {formula.nombre}"[:100],
                )

        return ProduccionAlimento.objects.select_related(
            "formula", "insumo_generado"
        ).prefetch_related("formula__ingredientes__materia_prima").get(pk=produccion.pk)

    # ============================================================
    # MUTATIONS: REPARTO A DOMICILIO (FASE 9.2)
    # ============================================================
    # ============================================================
# MUTATIONS: REPARTO
# ============================================================

    @strawberry.mutation
    def crear_ruta_reparto(
        self, info: Info,
        fecha: date,
        nombre: str,
        repartidor_id: Optional[strawberry.ID] = None,
        vehiculo: str = "",
        observaciones: str = "",
        punto_partida: str = "",
        punto_llegada: str = "",
        paradas: Optional[List[ParadaRutaInput]] = None,
    ) -> RutaRepartoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)

        if RutaReparto.objects.filter(granja=granja, fecha=fecha, nombre=nombre).exists():
            raise ValueError(f"Ya existe la ruta '{nombre}' para esa fecha.")

        repartidor = None
        if repartidor_id:
            repartidor = Usuario.objects.filter(pk=repartidor_id, granja=granja, activo=True).first()
            if not repartidor:
                raise ValueError("Repartidor no encontrado en esta granja.")

        with transaction.atomic():
            ruta = RutaReparto.objects.create(
                granja=granja, fecha=fecha, nombre=nombre,
                repartidor=repartidor, vehiculo=vehiculo,
                observaciones=observaciones,
                punto_partida=punto_partida,
                punto_llegada=punto_llegada,
                estado="planificada",
            )
            if paradas:
                for idx, p in enumerate(paradas):
                    pedido = Pedido.objects.filter(pk=p.pedido_id, granja=granja).first()
                    if not pedido:
                        raise ValueError(f"Pedido {p.pedido_id} no encontrado.")
                    if ParadaRuta.objects.filter(pedido=pedido).exists():
                        continue
                    ParadaRuta.objects.create(
                        ruta=ruta, pedido=pedido,
                        orden=p.orden or idx,
                        hora_estimada=p.hora_estimada,
                    )
                    if pedido.estado == "pendiente":
                        pedido.estado = "confirmado"
                        pedido.save(update_fields=["estado"])

        return RutaReparto.objects.select_related("repartidor").get(pk=ruta.pk)


    @strawberry.mutation
    def agregar_parada_ruta(
        self, info: Info, ruta_id: strawberry.ID, pedido_id: strawberry.ID,
        orden: int = 0, hora_estimada: Optional[time] = None,
    ) -> ParadaRutaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas"])
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)

        ruta = RutaReparto.objects.filter(pk=ruta_id, granja=granja).first()
        if not ruta:
            raise ValueError("Ruta no encontrada.")
        if ruta.estado == "completada":
            raise ValueError("No puedes modificar una ruta completada.")

        pedido = Pedido.objects.filter(pk=pedido_id, granja=granja).first()
        if not pedido:
            raise ValueError("Pedido no encontrado.")
        if ParadaRuta.objects.filter(pedido=pedido).exists():
            raise ValueError("Este pedido ya está asignado a otra ruta.")

        parada = ParadaRuta.objects.create(
            ruta=ruta, pedido=pedido,
            orden=orden or (ruta.paradas.count() + 1),
            hora_estimada=hora_estimada,
        )
        if pedido.estado == "pendiente":
            pedido.estado = "confirmado"
            pedido.save(update_fields=["estado"])
        return parada


    @strawberry.mutation
    def iniciar_ruta(self, info: Info, ruta_id: strawberry.ID) -> RutaRepartoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas", "repartidor"])
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)
        ruta = RutaReparto.objects.filter(pk=ruta_id, granja=granja).first()
        if not ruta:
            raise ValueError("Ruta no encontrada.")
        if ruta.estado != "planificada":
            raise ValueError("Solo puedes iniciar rutas en estado 'planificada'.")
        if not ruta.paradas.exists():
            raise ValueError("La ruta no tiene paradas.")

        with transaction.atomic():
            ruta.estado = "en_curso"
            ruta.save(update_fields=["estado"])
            ruta.paradas.update(estado="en_ruta")
        return ruta


    @strawberry.mutation
    def marcar_entrega(
        self, info: Info, parada_id: strawberry.ID,
        entregado: bool,
        monto_cobrado: Decimal = Decimal("0"),
        observaciones: str = "",
        firma_url: str = "",
    ) -> ParadaRutaType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas", "repartidor"])
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)

        with transaction.atomic():
            parada = (
                ParadaRuta.objects
                .select_for_update()
                .select_related("ruta", "pedido")
                .filter(pk=parada_id, ruta__granja=granja)
                .first()
            )
            if not parada:
                raise ValueError("Parada no encontrada.")
            if parada.ruta.estado != "en_curso":
                raise ValueError("La ruta debe estar en curso para marcar entregas.")

            # 🚨 Un pedido no puede tener ya una venta registrada
            if entregado and Venta.objects.filter(pedido=parada.pedido).exists():
                raise ValueError(
                    "Este pedido ya tiene una venta registrada; "
                    "no puede cobrarse otra vez en reparto."
                )

            parada.estado = "entregado" if entregado else "fallido"
            parada.hora_entrega_real = timezone.now()
            parada.monto_cobrado = monto_cobrado
            parada.observaciones = observaciones
            parada.firma_url = firma_url
            parada.save()

            if entregado:
                fecha_venta = timezone.now().date()

                # 🚨 Bloqueo sanitario antes de descontar stock / crear venta
                _verificar_bloqueo_sanitario(parada.pedido, fecha_venta)

                parada.pedido.estado = "entregado"
                parada.pedido.estado_entrega = "entregado"
                parada.pedido.save(update_fields=["estado", "estado_entrega"])

                _descontar_stock_pedido(parada.pedido)

                pagado = min(max(monto_cobrado, Decimal("0")), parada.pedido.total)
                forma_pago = "efectivo" if pagado == parada.pedido.total else "credito"
                venta = Venta.objects.create(
                    granja=granja, pedido=parada.pedido,
                    fecha=fecha_venta, monto_total=parada.pedido.total,
                    forma_pago=forma_pago,
                    estado="pagada" if pagado == parada.pedido.total else ("parcial" if pagado > 0 else "pendiente"),
                )
                if pagado > 0:
                    PagoVenta.objects.create(
                        venta=venta, fecha=fecha_venta, monto=pagado, metodo="efectivo",
                    )

        return parada

    @strawberry.mutation
    def completar_ruta(self, info: Info, ruta_id: strawberry.ID) -> RutaRepartoType:
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_ventas", "repartidor"])
        _verificar_modulo(info, "reparto")
        granja = _granja_por_defecto(info)
        ruta = RutaReparto.objects.filter(pk=ruta_id, granja=granja).first()
        if not ruta:
            raise ValueError("Ruta no encontrada.")
        if ruta.estado != "en_curso":
            raise ValueError("Solo puedes completar rutas en curso.")

        pendientes = ruta.paradas.filter(estado__in=["pendiente", "en_ruta"]).count()
        if pendientes > 0:
            raise ValueError(
                f"Aún hay {pendientes} paradas sin marcar. "
                f"Marca todas como entregadas o fallidas antes de completar la ruta."
            )

        ruta.estado = "completada"
        ruta.save(update_fields=["estado"])
        return ruta

    @strawberry.mutation
    def actualizar_item_inventario(
        self, info: Info,
        id: str,
        nombre: Optional[str] = None,
        presentacion: Optional[str] = None,
        stock: Optional[Decimal] = None,
        stock_minimo: Optional[Decimal] = None,
        precio_unitario: Optional[Decimal] = None,
        fecha_vencimiento: Optional[date] = None,
    ) -> Optional[InventarioItemType]:
        """Actualiza un item de inventario. `id` viene como "insumo-1" o "producto-2"."""
        requerir_rol(info, ["superadmin", "admin_granja", "encargado_almacen"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        partes = id.split("-", 1)
        if len(partes) != 2:
            raise ValueError("ID inválido.")
        tipo, pk = partes[0], partes[1]

        with transaction.atomic():
            if tipo == "insumo":
                obj = Insumo.objects.filter(pk=pk).first()
                if not obj:
                    return None
                if not user.es_superadmin and str(obj.granja_id) != str(user.granja_id):
                    raise ValueError("No tienes permiso.")
                for campo, valor in [
                    ("nombre", nombre), ("presentacion", presentacion),
                    ("stock", stock), ("stock_minimo", stock_minimo),
                    ("precio_unitario", precio_unitario),
                    ("fecha_vencimiento", fecha_vencimiento),
                ]:
                    if valor is not None:
                        setattr(obj, campo, valor)
                obj.save()
                return InventarioItemType(
                    id=f"insumo-{obj.pk}", tipo=obj.tipo, nombre=obj.nombre,
                    presentacion=obj.presentacion or "", stock=obj.stock,
                    stock_minimo=obj.stock_minimo, precio_unitario=obj.precio_unitario,
                    valor_total=(obj.stock * obj.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=obj.stock <= obj.stock_minimo,
                    fecha_vencimiento=obj.fecha_vencimiento,
                    granja_id=obj.granja_id,
                    granja_nombre=obj.granja.nombre if obj.granja else None,
                    es_insumo=True, insumo_id=obj.pk, producto_id=None,
                )
            elif tipo == "producto":
                obj = Producto.objects.filter(pk=pk).first()
                if not obj:
                    return None
                if not user.es_superadmin and str(obj.granja_id) != str(user.granja_id):
                    raise ValueError("No tienes permiso.")
                for campo, valor in [
                    ("nombre", nombre), ("stock", stock),
                    ("stock_minimo", stock_minimo), ("precio_unitario", precio_unitario),
                ]:
                    if valor is not None:
                        setattr(obj, campo, valor)
                obj.save()
                return InventarioItemType(
                    id=f"producto-{obj.pk}", tipo="producto", nombre=obj.nombre,
                    presentacion=obj.get_presentacion_display() if hasattr(obj, "get_presentacion_display") else obj.presentacion,
                    stock=obj.stock, stock_minimo=obj.stock_minimo,
                    precio_unitario=obj.precio_unitario,
                    valor_total=(obj.stock * obj.precio_unitario).quantize(Decimal("0.01")),
                    stock_bajo=obj.stock <= obj.stock_minimo,
                    fecha_vencimiento=None,
                    granja_id=obj.granja_id,
                    granja_nombre=obj.granja.nombre if obj.granja else None,
                    es_insumo=False, insumo_id=None, producto_id=obj.pk,
                )
        return None

    @strawberry.mutation
    def eliminar_item_inventario(
        self, info: Info, id: str
    ) -> bool:
        """Elimina un item de inventario. `id` viene como "insumo-1" o "producto-2"."""
        requerir_rol(info, ["superadmin", "admin_granja"])
        user = usuario_desde_request(info.context.request)
        if not user:
            raise ValueError("No autenticado.")

        partes = id.split("-", 1)
        if len(partes) != 2:
            return False
        tipo, pk = partes[0], partes[1]

        with transaction.atomic():
            if tipo == "insumo":
                obj = Insumo.objects.filter(pk=pk).first()
                if not obj:
                    return False
                if not user.es_superadmin and str(obj.granja_id) != str(user.granja_id):
                    raise ValueError("No tienes permiso.")
                obj.delete()
                return True
            elif tipo == "producto":
                obj = Producto.objects.filter(pk=pk).first()
                if not obj:
                    return False
                if not user.es_superadmin and str(obj.granja_id) != str(user.granja_id):
                    raise ValueError("No tienes permiso.")
                try:
                    obj.delete()
                except ProtectedError:
                    obj.activo = False
                    obj.save(update_fields=["activo"])
                return True
        return False
# ============================================================
# SCHEMA
# ============================================================
schema = strawberry.Schema(query=Query, mutation=Mutation)

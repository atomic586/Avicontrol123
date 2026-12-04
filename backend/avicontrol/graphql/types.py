"""
Tipos GraphQL de AVICONTROL.
"""

from typing import Optional, List
from datetime import date, datetime, time
from decimal import Decimal
from django.db.models import Count, Sum

import strawberry
import strawberry_django
from strawberry.types import Info

from avicontrol.models import (
    Usuario, Cliente, Granja, Galpon, Lote,
    Produccion, Producto, Insumo, Pedido, DetallePedido, Venta, PagoVenta,
    GeneracionAbono, ConfiguracionTienda,
    Proveedor, Compra, DetalleCompra, MovimientoStock,
    Rol, Auditoria, MovimientoAve,
    ConsumoInsumo, MedicamentoEnAlimento, TarifaProducto,
    ConfiguracionGranja,
    Vacuna, PlanSanitario, Tratamiento, LimpiezaGalpon, ControlRoedores,
    RegistroPeso, Incubacion, VentaAve, CostoLote,
    Recibo, ReglaNotificacion, Notificacion, RegistroAmbiente, RegistroFaena,
    MateriaPrima, FormulaAlimento, IngredienteFormula, ProduccionAlimento,
    RutaReparto, ParadaRuta,
)
from avicontrol.gallinaza_models import (
    ProductoGallinaza, EntradaGallinaza, VentaGallinaza,
    DetalleVentaGallinaza, PagoGallinaza, MovimientoGallinaza,
)


# ============================================================
# MÓDULOS DISPONIBLES (respaldo local si modulos.py no lo define)
# ============================================================
try:
    from avicontrol.modulos import MODULOS_DISPONIBLES  # type: ignore
except ImportError:
    MODULOS_DISPONIBLES = {
        "granjas": {"nombre": "Granjas", "descripcion": "Datos, branding, galpones, lotes", "obligatorio": True, "default": True},
        "comercializacion": {"nombre": "Comercialización", "descripcion": "Productos, clientes, pedidos, ventas", "obligatorio": True, "default": True},
        "administracion": {"nombre": "Administración", "descripcion": "Usuarios, reportes, configuración", "obligatorio": True, "default": True},
        "sanidad": {"nombre": "Sanidad + Bioseguridad", "descripcion": "Vacunas, tratamientos, limpieza, control de roedores", "obligatorio": True, "default": True},
        "aves": {"nombre": "Aves + Trazabilidad", "descripcion": "Peso, incubación, venta de aves, costo por lote", "obligatorio": False, "default": True},
        "abono": {"nombre": "Abono (Gallinaza)", "descripcion": "Gestión de gallinaza", "obligatorio": False, "default": True},
        "reportes_avanzados": {"nombre": "Reportes Avanzados", "descripcion": "Filtros, exportación PDF/Excel, KPIs", "obligatorio": False, "default": True},
        "notificaciones": {"nombre": "Notificaciones", "descripcion": "Email/WhatsApp automáticos", "obligatorio": False, "default": True},
        "precios_dinamicos": {"nombre": "Precios Dinámicos", "descripcion": "Tarifas por cliente, temporada, volumen", "obligatorio": False, "default": False},
        "portal_publico": {"nombre": "Portal Público", "descripcion": "Tienda en línea para clientes", "obligatorio": False, "default": False},
        "fabricacion_alimento": {"nombre": "Fabricación de Alimento", "descripcion": "Fórmulas y materias primas", "obligatorio": False, "default": False},
        "faenado": {"nombre": "Faenado", "descripcion": "Registro de faena y peso de canal", "obligatorio": False, "default": False},
        "pos": {"nombre": "Tienda Física (POS)", "descripcion": "Punto de venta rápido", "obligatorio": False, "default": False},
        "reparto": {"nombre": "Reparto a Domicilio", "descripcion": "Rutas y seguimiento de entregas", "obligatorio": False, "default": False},
        "pwa": {"nombre": "PWA Offline", "descripcion": "App instalable que funciona sin internet", "obligatorio": False, "default": False},
    }


def _url_absoluta(info: Optional[Info], campo) -> Optional[str]:
    """Construye URL absoluta para FileField/ImageField si existe."""
    if not campo:
        return None
    try:
        url = campo.url
    except (ValueError, AttributeError):
        return None
    request = getattr(info.context, "request", None) if info else None
    if request is not None:
        try:
            return request.build_absolute_uri(url)
        except Exception:
            return url
    return url


# ============================================================
# USUARIO / ROL
# ============================================================
@strawberry_django.type(Rol)
class RolType:
    id: strawberry.ID
    codigo: str
    nombre: str
    descripcion: str
    activo: bool


@strawberry_django.type(Usuario)
class UsuarioType:
    id: strawberry.ID
    username: str
    email: str
    nombres: str
    apellidos: str
    telefono: str
    activo: bool
    is_active: bool
    granja: Optional["GranjaType"]
    granja_id: Optional[strawberry.ID] = strawberry_django.field(field_name="granja_id")
    roles: List[RolType]
    creado_en: datetime

    es_superadmin: bool = strawberry_django.field()
    rol_principal: str = strawberry_django.field()


# ============================================================
# GRANJA / CONFIGURACIÓN
# ============================================================
@strawberry.type
class ModuloDisponibleType:
    codigo: str
    nombre: str
    descripcion: str
    obligatorio: bool
    activo_por_defecto: bool
    padre: Optional[str] = None


@strawberry_django.type(Granja)
class GranjaType:
    id: strawberry.ID
    nombre: str
    codigo: str
    ubicacion: str
    telefono: str
    email: str
    activo: bool
    creado_en: datetime
    razon_social: Optional[str]
    nit: Optional[str]
    propietario: Optional[str]
    logo_url: Optional[str]
    imagen_hero_url: Optional[str]

    # 🔧 campos internos: se cargan del ORM pero NO se exponen en GraphQL
    logo: strawberry.Private[Optional[object]] = None
    imagen_hero: strawberry.Private[Optional[object]] = None

    @strawberry.field
    def logo_final(self, info: Info) -> Optional[str]:
        if self.logo:
            return _url_absoluta(info, self.logo)
        return self.logo_url or None

    @strawberry.field
    def hero_final(self, info: Info) -> Optional[str]:
        if self.imagen_hero:
            return _url_absoluta(info, self.imagen_hero)
        return self.imagen_hero_url or None


@strawberry_django.type(ConfiguracionGranja)
class ConfiguracionGranjaType:
    id: strawberry.ID
    granja: GranjaType
    modulos_activos: List[str]
    actualizado_en: datetime
    ambiente_habilitado_en: Optional[datetime]

    @strawberry.field
    def tiene_ambiente(self) -> bool:
        return "ambiente" in (self.modulos_activos or [])

    @strawberry.field(name="api_key_ambiente")
    def _api_key_ambiente(self) -> Optional[str]:
        """Solo se expone si el módulo Ambiente está activo."""
        if "ambiente" not in (self.modulos_activos or []):
            return None
        return self.ambiente_api_key

    @strawberry.field
    def modulos(self) -> List[ModuloDisponibleType]:
        activos = set(self.modulos_activos or [])
        return [
            ModuloDisponibleType(
                codigo=codigo,
                nombre=data["nombre"],
                descripcion=data["descripcion"],
                obligatorio=data["obligatorio"],
                activo_por_defecto=codigo in activos,
                padre=data.get("padre"),
            )
            for codigo, data in MODULOS_DISPONIBLES.items()
        ]


# ============================================================
# CLIENTE
# ============================================================
@strawberry_django.type(Cliente)
class ClienteType:
    id: strawberry.ID
    granja: GranjaType
    granja_id: strawberry.ID
    nombres: str
    apellidos: str
    dni: str
    telefono: str
    email: Optional[str]
    direccion: str
    razon_social: str
    nit: str
    tipo_cliente: str
    activo: bool
    puede_loguearse: bool
    creado_en: datetime


@strawberry.type
class ClienteBasicoType:
    id: strawberry.ID
    nombres: str
    apellidos: str
    dni: str
    telefono: str
    direccion: str
    puede_loguearse: bool


# ============================================================
# GALPÓN / LOTE
# ============================================================
@strawberry_django.type(Galpon)
class GalponType:
    id: strawberry.ID
    granja_id: strawberry.ID
    codigo: str
    capacidad_aves: int
    activo: bool

    aves_actuales: int = strawberry_django.field()


@strawberry_django.type(Lote)
class LoteType:
    id: strawberry.ID
    granja_id: strawberry.ID
    galpon: GalponType
    galpon_id: strawberry.ID
    codigo: str
    raza: str
    fecha_ingreso: date
    fecha_nacimiento: Optional[date]
    cantidad_aves: int
    estado: str
    etapa: str

    # ✅ properties del modelo → strawberry_django las resuelve solas
    aves_actuales: int = strawberry_django.field()
    porcentaje_mortalidad: float = strawberry_django.field()
    edad_semanas: Optional[int] = strawberry_django.field()


# ============================================================
# MOVIMIENTOS DE AVES
# ============================================================
@strawberry_django.type(MovimientoAve)
class MovimientoAveType:
    id: strawberry.ID
    lote_id: strawberry.ID
    galpon_id: strawberry.ID
    tipo: str
    cantidad: int
    fecha: date
    motivo: str
    lote_destino_id: Optional[strawberry.ID]
    creado_en: datetime

    @strawberry.field
    def lote_codigo(self) -> str:
        return self.lote.codigo if self.lote else ""

    @strawberry.field
    def galpon_codigo(self) -> str:
        return self.galpon.codigo if self.galpon else ""


# ============================================================
# PRODUCCIÓN
# ============================================================
@strawberry_django.type(Produccion)
class ProduccionType:
    id: strawberry.ID
    granja_id: strawberry.ID
    lote_id: strawberry.ID
    fecha: date
    huevos_primera: int
    huevos_segunda: int
    huevos_tercera: int
    huevos_descartados: int
    total: int

    @strawberry.field
    def lote_codigo(self) -> str:
        return self.lote.codigo if self.lote else ""

    @strawberry.field
    def granja_codigo(self) -> str:
        return self.granja.codigo if self.granja else ""

    @strawberry.field
    def galpon_codigo(self) -> str:
        return self.lote.galpon.codigo if self.lote and self.lote.galpon else ""


@strawberry.type
class ConteoNotificacionesType:
    granja_id: Optional[strawberry.ID]
    granja_nombre: Optional[str]
    total: int
    no_leidas: int
# ============================================================
# PRODUCTOS / INSUMOS
# ============================================================
@strawberry_django.type(Producto)
class ProductoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    nombre: str
    tipo: str
    presentacion: str
    calidad: str
    unidad_medida: str
    precio_unitario: Decimal
    stock: Decimal
    stock_minimo: Decimal
    activo: bool

    stock_bajo: bool = strawberry_django.field()

    @strawberry.field
    def imagen_url(self, info: Info) -> Optional[str]:
        if not self.imagen:
            return None
        try:
            url = self.imagen.url
            if url.startswith("/"):
                request = getattr(info.context, "request", None)
                if request:
                    return request.build_absolute_uri(url)
            return url
        except ValueError:
            return None


@strawberry.type
class ProductoBasicoType:
    id: strawberry.ID
    nombre: str
    tipo: str
    presentacion: str
    calidad: str
    unidad_medida: str
    precio_unitario: Decimal


@strawberry_django.type(Insumo)
class InsumoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    nombre: str
    tipo: str
    presentacion: str
    stock: Decimal
    stock_minimo: Decimal
    precio_unitario: Decimal
    fecha_vencimiento: Optional[date]

    stock_bajo: bool = strawberry_django.field()


# ============================================================
# PEDIDO / DETALLE / VENTA
# ============================================================
@strawberry_django.type(DetallePedido)
class DetallePedidoType:
    id: strawberry.ID
    producto: ProductoBasicoType
    cantidad: Decimal
    precio_unitario: Decimal
    subtotal: Decimal


DetallePedidoCompletoType = DetallePedidoType


@strawberry_django.type(Pedido)
class PedidoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    cliente: ClienteBasicoType
    fecha_pedido: date
    estado: str
    estado_entrega: str
    total: Decimal


@strawberry_django.type(Pedido)
class PedidoCompletoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    cliente: ClienteBasicoType
    fecha_pedido: date
    estado: str
    estado_entrega: str
    total: Decimal
    creado_en: datetime

    @strawberry.field
    def detalles(self) -> List[DetallePedidoType]:
        return list(self.detalles.all())


@strawberry_django.type(Venta)
class VentaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    pedido_id: strawberry.ID
    fecha: date
    monto_total: Decimal
    forma_pago: str
    estado: str


@strawberry.type
class VentaCompletaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    pedido: PedidoCompletoType
    fecha: date
    monto_total: Decimal
    forma_pago: str
    estado: str

    @strawberry.field
    def saldo_pendiente(self) -> Decimal:
        from django.db.models import Sum

        pagado = (
            PagoVenta.objects
            .filter(venta_id=self.id)
            .aggregate(total=Sum("monto"))["total"]
            or Decimal("0")
        )
        return max(self.monto_total - pagado, Decimal("0"))

    @strawberry.field
    def pagos(self) -> List["PagoVentaType"]:
        return list(self.pagos.all())


@strawberry_django.type(PagoVenta)
class PagoVentaType:
    id: strawberry.ID
    fecha: date
    monto: Decimal
    metodo: str


# ============================================================
# ABONO
# ============================================================
@strawberry_django.type(GeneracionAbono)
class GeneracionAbonoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    galpon_id: strawberry.ID
    lote_id: Optional[strawberry.ID]
    fecha: date
    cantidad_kg: Decimal
    estado: str
    responsable: str
    observaciones: str


# ============================================================
# TIENDA
# ============================================================
@strawberry_django.type(ConfiguracionTienda)
class ConfiguracionTiendaType:
    id: strawberry.ID
    granja: GranjaType
    granja_id: strawberry.ID

    nombre_tienda: str
    descripcion: str

    hero_titulo: str
    hero_subtitulo: str
    hero_cta_texto: str
    hero_imagen_url: Optional[str]

    telefono_contacto: str
    whatsapp_contacto: str
    email_contacto: str
    direccion_contacto: str

    facebook_url: str
    instagram_url: str
    tiktok_url: str

    mostrar_precios: bool
    permitir_pedidos: bool
    color_primario: str
    color_secundario: str

    activo: bool
    actualizado_en: datetime

    # 🔧 campo interno: se carga del ORM pero no se expone
    hero_imagen: strawberry.Private[Optional[object]] = None

    @strawberry.field
    def hero_imagen_url_efectiva(self, info: Info) -> Optional[str]:
        if self.hero_imagen:
            try:
                url = self.hero_imagen.url
                if url.startswith("/"):
                    request = getattr(info.context, "request", None)
                    if request:
                        return request.build_absolute_uri(url)
                return url
            except ValueError:
                pass
        return self.hero_imagen_url or None

    @strawberry.field
    def hero_imagen_final(self, info: Info) -> Optional[str]:
        return self.hero_imagen_url_efectiva(info)


# ============================================================
# PROVEEDOR / COMPRA / STOCK
# ============================================================
# ============================================================
# PROVEEDOR / COMPRA / STOCK
# ============================================================

# ============================================================
# PROVEEDOR / COMPRA / STOCK
# ============================================================
@strawberry_django.type(Proveedor)
class ProveedorType:
    id: strawberry.ID
    granja_id: strawberry.ID
    granja: GranjaType
    nombre: str
    contacto: str
    telefono: str
    email: Optional[str]
    direccion: str
    activo: bool
    creado_en: datetime

    insumos_que_provee: List["InsumoType"]
    productos_que_provee: List["ProductoType"]

    @strawberry.field
    def total_compras(self) -> Decimal:
        from django.db.models import Sum
        agg = self.compras.aggregate(t=Sum("total"))
        return agg["t"] or Decimal("0")

    @strawberry.field
    def cantidad_compras(self) -> int:
        return self.compras.count()

    @strawberry.field
    def ultima_compra_fecha(self) -> Optional[date]:
        ultima = self.compras.order_by("-fecha").first()
        return ultima.fecha if ultima else None

    @strawberry.field
    def saldo_pendiente(self) -> Decimal:
        from django.db.models import Sum
        agg = self.compras.filter(estado="pendiente").aggregate(t=Sum("total"))
        return agg["t"] or Decimal("0")
    
@strawberry_django.type(DetalleCompra)
class DetalleCompraType:
    id: strawberry.ID
    insumo: Optional[InsumoType]
    producto: Optional[ProductoType]
    cantidad: Decimal
    precio_unitario: Decimal
    subtotal: Decimal


@strawberry.type
class CompraCompletaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    proveedor: ProveedorType
    proveedor_id: strawberry.ID
    fecha: date
    numero_factura: str
    estado: str
    total: Decimal

    @strawberry.field
    def detalles(self) -> List[DetalleCompraType]:
        return list(self.detalles.all())

@strawberry_django.type(MovimientoStock)
class MovimientoStockType:
    id: strawberry.ID
    granja_id: strawberry.ID
    almacen_id: strawberry.ID
    tipo: str
    motivo: str
    cantidad: Decimal
    referencia: str
    creado_en: datetime
    producto_id: Optional[strawberry.ID]
    insumo_id: Optional[strawberry.ID]

@strawberry.type
class DetalleCompraProveedorType:
    """Resumen de un artículo comprado a un proveedor."""
    insumo_id: Optional[strawberry.ID]
    producto_id: Optional[strawberry.ID]
    nombre: str
    tipo: str                      # "insumo" | "producto"
    cantidad_total: Decimal
    total_gastado: Decimal
    precio_promedio: Decimal
    ultima_compra_fecha: Optional[date]
    cantidad_compras: int


@strawberry.type
class CompraResumenType:
    """Resumen de una compra individual para el detalle del proveedor."""
    id: strawberry.ID
    fecha: date
    numero_factura: str
    estado: str
    total: Decimal
    items: int


@strawberry.type
class ProveedorDetalleType:
    """Detalle completo de un proveedor con historial y resumen de compras."""
    proveedor: ProveedorType
    compras: List[CompraResumenType]
    articulos: List[DetalleCompraProveedorType]
    total_compras: Decimal
    cantidad_compras: int
    saldo_pendiente: Decimal
    ultima_compra_fecha: Optional[date]
    primera_compra_fecha: Optional[date]
# ============================================================
# CONSUMOS / MEDICAMENTOS / TARIFAS
# ============================================================
@strawberry_django.type(ConsumoInsumo)
class ConsumoInsumoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    lote_id: strawberry.ID
    insumo: InsumoType
    fecha: date
    cantidad: Decimal
    observaciones: str

    @strawberry.field
    def lote_codigo(self) -> str:
        return self.lote.codigo if self.lote else ""

    @strawberry.field
    def galpon_codigo(self) -> str:
        return self.lote.galpon.codigo if self.lote and self.lote.galpon else ""


@strawberry_django.type(MedicamentoEnAlimento)
class MedicamentoEnAlimentoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    alimento: InsumoType
    medicamento: InsumoType
    dosis_por_kg: Decimal
    fecha_inicio: date
    fecha_fin: Optional[date]
    periodo_retiro_dias: int
    observaciones: str


@strawberry_django.type(TarifaProducto)
class TarifaProductoType:
    id: strawberry.ID
    granja_id: strawberry.ID
    producto_id: strawberry.ID
    tipo: str
    nombre_temporada: str
    precio: Decimal
    fecha_inicio: date
    fecha_fin: Optional[date]
    activo: bool


# ============================================================
# GALLINAZA
# ============================================================
@strawberry_django.type(ProductoGallinaza)
class ProductoGallinazaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    nombre: str
    unidad_base: str
    tipo: str
    precio_bulto: Decimal
    precio_kg: Decimal
    precio_tonelada: Decimal
    stock_actual_kg: Decimal
    stock_minimo_kg: Decimal
    activo: bool

    stock_bajo: bool = strawberry_django.field()


@strawberry_django.type(EntradaGallinaza)
class EntradaGallinazaType:
    id: strawberry.ID
    producto_id: strawberry.ID
    fecha: date
    cantidad_kg: Decimal
    origen: str
    observaciones: str
    usuario_id: Optional[strawberry.ID]
    created_at: datetime


@strawberry_django.type(DetalleVentaGallinaza)
class DetalleVentaGallinazaType:
    id: strawberry.ID
    producto: ProductoGallinazaType
    producto_id: strawberry.ID
    unidad_vendida: str
    cantidad: Decimal
    cantidad_kg: Decimal
    precio_unitario: Decimal
    subtotal: Decimal


@strawberry_django.type(PagoGallinaza)
class PagoGallinazaType:
    id: strawberry.ID
    venta_id: strawberry.ID
    monto: Decimal
    metodo: str
    fecha: date


@strawberry_django.type(VentaGallinaza)
class VentaGallinazaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    numero: int
    cliente: Optional[ClienteBasicoType]
    cliente_id: Optional[strawberry.ID]
    fecha: date
    total: Decimal
    metodo_pago: str
    estado: str
    monto_recibido: Decimal
    cambio: Decimal

    total_pagado: Decimal = strawberry_django.field()
    saldo_pendiente: Decimal = strawberry_django.field()

    @strawberry.field(name="nombre_cliente")
    def _nombre_cliente(self) -> Optional[str]:
        if self.cliente:
            return f"{self.cliente.nombres} {self.cliente.apellidos}".strip()
        return None

    @strawberry.field(name="detalles")
    def _detalles(self) -> List[DetalleVentaGallinazaType]:
        return list(self.detalles.all())

    @strawberry.field(name="pagos")
    def _pagos(self) -> List[PagoGallinazaType]:
        return list(self.pagos.all())


@strawberry_django.type(MovimientoGallinaza)
class MovimientoGallinazaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    producto_id: strawberry.ID
    tipo: str
    cantidad_kg: Decimal
    referencia: str
    entrada_id: Optional[strawberry.ID]
    detalle_venta_id: Optional[strawberry.ID]
    usuario_id: Optional[strawberry.ID]
    created_at: datetime

    @strawberry.field(name="creado_en")
    def _creado_en(self) -> datetime:
        return self.created_at


# ============================================================
# SANIDAD
# ============================================================
@strawberry_django.type(Vacuna)
class VacunaType:
    id: strawberry.ID
    nombre: str
    enfermedad: str
    tipo: str
    laboratorio: str
    dosis_recomendada: str
    via_administracion: str
    periodo_retiro_dias: int
    activo: bool


@strawberry_django.type(PlanSanitario)
class PlanSanitarioType:
    id: strawberry.ID
    lote_id: strawberry.ID
    insumo: Optional[InsumoType]
    vacuna: Optional[VacunaType]
    fecha_programada: date
    dosis: str
    aplicada: bool
    fecha_aplicacion: Optional[date]
    responsable: str
    observaciones: str


@strawberry_django.type(Tratamiento)
class TratamientoType:
    id: strawberry.ID
    lote_id: strawberry.ID
    medicamento: InsumoType
    dosis: str
    cantidad_usada: Decimal
    fecha_inicio: date
    fecha_fin: Optional[date]
    periodo_retiro_dias: int
    motivo: str
    completado: bool


@strawberry_django.type(LimpiezaGalpon)
class LimpiezaGalponType:
    id: strawberry.ID
    galpon_id: strawberry.ID
    fecha: date
    tipo: str
    productos_usados: str
    responsable: str


@strawberry_django.type(ControlRoedores)
class ControlRoedoresType:
    id: strawberry.ID
    granja_id: strawberry.ID
    fecha: date
    tipo: str
    ubicacion: str
    productos_usados: str
    responsable: str
    observaciones: str


@strawberry.type
class AlertaSanitariaType:
    tipo: str
    severidad: str
    mensaje: str
    referencia_id: Optional[strawberry.ID]
    fecha_referencia: Optional[date]


# ============================================================
# AVES + TRAZABILIDAD
# ============================================================
@strawberry_django.type(RegistroPeso)
class RegistroPesoType:
    id: strawberry.ID
    lote_id: strawberry.ID
    fecha: date
    peso_promedio_g: Decimal
    muestras: int
    observaciones: str

    peso_promedio_kg: Decimal = strawberry_django.field()


@strawberry_django.type(Incubacion)
class IncubacionType:
    id: strawberry.ID
    lote_madre_id: strawberry.ID
    fecha_puesta: date
    fecha_eclosion: Optional[date]
    huevos_incubados: int
    pollitos_nacidos: Optional[int]
    porcentaje_natalidad: Optional[Decimal]
    observaciones: str


@strawberry_django.type(VentaAve)
class VentaAveType:
    id: strawberry.ID
    lote_id: strawberry.ID
    cliente: ClienteBasicoType
    fecha: date
    tipo: str
    cantidad: int
    peso_total_kg: Optional[Decimal]
    precio_unitario: Decimal
    total: Decimal
    observaciones: str


@strawberry_django.type(RegistroFaena)
class RegistroFaenaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    lote_id: strawberry.ID
    lote: LoteType
    fecha: date
    tipo: str
    cantidad_aves: int
    peso_vivo_kg: Decimal
    peso_canal_kg: Decimal
    rendimiento_pct: Decimal
    responsable: str
    observaciones: Optional[str]
    creado_en: datetime


@strawberry_django.type(CostoLote)
class CostoLoteType:
    id: strawberry.ID
    lote_id: strawberry.ID
    alimento_total: Decimal
    medicinas_total: Decimal
    vacunas_total: Decimal
    mano_obra_total: Decimal
    huevos_producidos: int
    costo_por_huevo: Decimal

    costo_total: Decimal = strawberry_django.field()


# ============================================================
# FACTURACIÓN INTERNA (FASE 4)
# ============================================================
@strawberry_django.type(Recibo)
class ReciboType:
    id: strawberry.ID
    granja_id: strawberry.ID
    granja: GranjaType          # ✅ agregado
    tipo: str
    numero: str
    fecha: date
    cliente_o_proveedor: str
    nit: str
    detalle: strawberry.scalars.JSON
    total: Decimal
    forma_pago: str
    observaciones: str


# ============================================================
# NOTIFICACIONES (FASE 5)
# ============================================================
@strawberry_django.type(ReglaNotificacion)
class ReglaNotificacionType:
    id: strawberry.ID
    granja_id: strawberry.ID
    tipo: str
    umbral: Decimal
    canal: str
    destinatarios: strawberry.scalars.JSON
    activo: bool


@strawberry_django.type(Notificacion)
class NotificacionType:
    id: strawberry.ID
    granja_id: strawberry.ID
    granja: GranjaType          # ✅ agregado
    regla_id: Optional[strawberry.ID]
    mensaje: str
    leida: bool
    creada_en: datetime

# ============================================================
# AMBIENTE (FASE 8)
# ============================================================
@strawberry_django.type(RegistroAmbiente)
class RegistroAmbienteType:
    id: strawberry.ID
    galpon_id: strawberry.ID
    fecha: date
    temperatura_c: Optional[Decimal]
    humedad_pct: Optional[Decimal]
    consumo_agua_l: Optional[Decimal]
    observaciones: str


# ============================================================
# FABRICACIÓN DE ALIMENTO
# ============================================================
@strawberry_django.type(MateriaPrima)
class MateriaPrimaType:
    id: strawberry.ID
    nombre: str
    descripcion: str
    unidad_medida: str
    stock_kg: Decimal
    stock_minimo_kg: Decimal
    costo_por_kg: Decimal
    activo: bool
    creado_en: datetime

    @strawberry.field
    def stock_bajo(self) -> bool:
        return self.stock_kg <= self.stock_minimo_kg


@strawberry_django.type(IngredienteFormula)
class IngredienteFormulaType:
    id: strawberry.ID
    materia_prima: MateriaPrimaType
    porcentaje: Decimal


@strawberry_django.type(FormulaAlimento)
class FormulaAlimentoType:
    id: strawberry.ID
    nombre: str
    descripcion: str
    etapa_lote: str
    activo: bool
    ingredientes: List[IngredienteFormulaType]

    @strawberry.field
    def costo_por_kg(self) -> Decimal:
        total = Decimal("0")
        for i in self.ingredientes.all():
            total += (i.porcentaje / Decimal("100")) * i.materia_prima.costo_por_kg
        return total.quantize(Decimal("0.01"))

    @strawberry.field
    def suma_porcentajes(self) -> Decimal:
        return sum((i.porcentaje for i in self.ingredientes.all()), Decimal("0"))


@strawberry_django.type(ProduccionAlimento)
class ProduccionAlimentoType:
    id: strawberry.ID
    formula: FormulaAlimentoType
    fecha: date
    cantidad_kg: Decimal
    costo_total: Decimal
    costo_por_kg: Decimal
    insumo_generado: Optional[InsumoType]
    responsable: str
    observaciones: str
    creado_en: datetime


# ============================================================
# REPARTO A DOMICILIO
# ============================================================
@strawberry_django.type(RutaReparto)
class RutaRepartoType:
    id: strawberry.ID
    fecha: date
    nombre: str
    vehiculo: str
    estado: str
    observaciones: str
    creado_en: datetime
    repartidor: Optional[UsuarioType]

    punto_partida: str
    punto_llegada: str

    @strawberry.field
    def total_paradas(self) -> int:
        return self.paradas.count()

    @strawberry.field
    def entregas_completadas(self) -> int:
        return self.paradas.filter(estado="entregado").count()

    @strawberry.field
    def monto_total_cobrado(self) -> Decimal:
        from django.db.models import Sum
        agg = self.paradas.aggregate(t=Sum("monto_cobrado"))
        return agg["t"] or Decimal("0")


@strawberry_django.type(Auditoria)
class AuditoriaType:
    id: strawberry.ID
    accion: str
    modelo: str
    objeto_id: str
    usuario_texto: str
    detalle: strawberry.scalars.JSON
    creado_en: datetime
    granja: Optional[GranjaType]
    usuario: Optional[UsuarioType]


@strawberry_django.type(ParadaRuta)
class ParadaRutaType:
    id: strawberry.ID
    orden: int
    estado: str
    hora_estimada: Optional[time]
    hora_entrega_real: Optional[datetime]
    monto_cobrado: Decimal
    observaciones: str
    firma_url: str
    pedido: PedidoCompletoType

    # ============================================================
# INVENTARIO UNIFICADO
# ============================================================
@strawberry.type
class InventarioItemType:
    id: str
    tipo: str
    nombre: str
    presentacion: str
    stock: Decimal
    stock_minimo: Decimal
    precio_unitario: Decimal
    valor_total: Decimal
    stock_bajo: bool
    fecha_vencimiento: Optional[date]
    granja_id: Optional[strawberry.ID]
    granja_nombre: Optional[str]
    es_insumo: bool
    insumo_id: Optional[strawberry.ID]
    producto_id: Optional[strawberry.ID]


@strawberry.type
class ResumenInventarioType:
    total_alimentos: int
    total_medicamentos: int
    total_vacunas: int
    total_vitaminas: int
    total_otros: int
    total_productos: int
    total_insumos: int
    insumos_bajo_stock: int
    productos_bajo_stock: int
    valor_total_insumos: Decimal
    valor_total_productos: Decimal
    insumos_por_vencer: int

@strawberry.type
class InsumoStockBajoType:
    id: strawberry.ID
    nombre: str
    tipo: str
    stock: Decimal
    stock_minimo: Decimal
    stock_bajo: bool
    precio_unitario: Decimal


@strawberry.type
class InsumoPorVencerType:
    id: strawberry.ID
    nombre: str
    tipo: str
    stock: Decimal
    fecha_vencimiento: Optional[date]
    dias_restantes: int

@strawberry.type
class SaldoVentaType:
    venta_id: strawberry.ID
    monto_total: Decimal
    monto_pagado: Decimal
    saldo: Decimal

@strawberry.type
class ProduccionDiariaType:
    fecha: date
    total: int
    primera: int
    segunda: int
    tercera: int
    descartados: int

@strawberry.type
class MortalidadDiariaType:
    fecha: date
    muertes: int

# ============================================================
# REPORTES AVANZADOS
# ============================================================
@strawberry.type
class TopProductoType:
    producto_id: str
    nombre: str
    tipo: str
    cantidad_total: Decimal
    monto_total: Decimal
    num_ventas: int


@strawberry.type
class TopClienteType:
    cliente_id: Optional[str]
    nombre: str
    monto_total: Decimal
    num_compras: int


@strawberry.type
class FormaPagoResumenType:
    forma_pago: str
    monto: Decimal
    cantidad: int


@strawberry.type
class VentaDiaType:
    fecha: date
    monto: Decimal
    cantidad: int


@strawberry.type
class VentaGranjaType:
    granja_id: str
    granja_nombre: str
    monto: Decimal
    cantidad: int


@strawberry.type
class ReporteVentasType:
    fecha_desde: date
    fecha_hasta: date
    total_ventas: int
    monto_total: Decimal
    ticket_promedio: Decimal
    top_productos: List[TopProductoType]
    menos_vendidos: List[TopProductoType]
    top_clientes: List[TopClienteType]
    por_forma_pago: List[FormaPagoResumenType]
    por_dia: List[VentaDiaType]
    por_granja: List[VentaGranjaType]


@strawberry.type
class TopInsumoCompraType:
    insumo_id: str
    nombre: str
    tipo: str
    cantidad_total: Decimal
    monto_total: Decimal
    num_compras: int


@strawberry.type
class TopProductoCompraType:
    producto_id: str
    nombre: str
    tipo: str
    cantidad_total: Decimal
    monto_total: Decimal
    num_compras: int


@strawberry.type
class TopProveedorType:
    proveedor_id: str
    nombre: str
    monto_total: Decimal
    num_compras: int


@strawberry.type
class CompraDiaType:
    fecha: date
    monto: Decimal
    cantidad: int


@strawberry.type
class ReporteComprasType:
    fecha_desde: date
    fecha_hasta: date
    total_compras: int
    monto_total: Decimal
    ticket_promedio: Decimal
    top_insumos: List[TopInsumoCompraType]
    top_productos: List[TopProductoCompraType]
    top_proveedores: List[TopProveedorType]
    por_dia: List[CompraDiaType]


@strawberry.type
class InventarioPorTipoType:
    tipo: str
    label: str
    cantidad: int
    valor_total: Decimal
    bajo_stock: int


@strawberry.type
class ItemBajoStockType:
    id: str
    nombre: str
    tipo: str
    stock: Decimal
    stock_minimo: Decimal
    es_insumo: bool


@strawberry.type
class ItemPorVencerType:
    id: str
    nombre: str
    tipo: str
    stock: Decimal
    fecha_vencimiento: date
    dias_restantes: int


@strawberry.type
class ReporteInventarioType:
    total_insumos: int
    total_productos: int
    valor_total_insumos: Decimal
    valor_total_productos: Decimal
    por_tipo: List[InventarioPorTipoType]
    items_bajo_stock: List[ItemBajoStockType]
    items_por_vencer: List[ItemPorVencerType]
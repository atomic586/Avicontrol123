"""
Tipos GraphQL de AVICONTROL.
"""

from typing import Optional, List
from datetime import date, datetime, time
from decimal import Decimal

import strawberry
import strawberry_django
from strawberry.types import Info

from avicontrol.models import (
    Usuario, Cliente, Granja, Galpon, Lote,
    Produccion, Producto, Insumo, Pedido, DetallePedido, Venta, PagoVenta,
    GeneracionAbono, ConfiguracionTienda,
    Proveedor, Compra, DetalleCompra, Almacen, MovimientoStock,
    Rol, Auditoria, MovimientoAve,
    ConsumoInsumo, MedicamentoEnAlimento, TarifaProducto,
    ConfiguracionGranja,
    Vacuna, PlanSanitario, Tratamiento, LimpiezaGalpon, ControlRoedores,
    RegistroPeso, Incubacion, VentaAve, CostoLote,
    Recibo, ReglaNotificacion, Notificacion, RegistroAmbiente, RegistroFaena,  MateriaPrima, FormulaAlimento, IngredienteFormula, ProduccionAlimento, RutaReparto, ParadaRuta,
    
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
    granja_id: Optional[strawberry.ID]   # ✅ FIX: expone granjaId en GraphQL
    roles: List[RolType]
    creado_en: datetime     

    @strawberry.field
    def es_superadmin(self) -> bool:
        return self.es_superadmin

    @strawberry.field
    def rol_principal(self) -> str:
        return self.rol_principal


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
    padre: Optional[str] = None          # 🔧 añadido (o quítalo del resolver si no lo quieres)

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

    @strawberry.field
    def api_key_ambiente(self) -> Optional[str]:        # 🔧 renombrado: NO choca con el campo
        """Solo se expone si el módulo Ambiente está activo."""
        if "ambiente" not in (self.modulos_activos or []):
            return None
        return self.ambiente_api_key                    # ✅ accede al campo del modelo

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
    granja_id: strawberry.ID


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

    @strawberry.field
    def aves_actuales(self) -> int:
        return self.aves_actuales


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

    @strawberry.field
    def aves_actuales(self) -> int:
        return self.aves_actuales

    @strawberry.field
    def porcentaje_mortalidad(self) -> float:
        return self.porcentaje_mortalidad

    @strawberry.field
    def edad_semanas(self) -> Optional[int]:
        return self.edad_semanas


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
    creado_en: str

    # --- CAMPOS CALCULADOS ---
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

    # --- CAMPOS CALCULADOS (Para mostrar nombres en el frontend) ---
    @strawberry.field
    def lote_codigo(self) -> str:
        return self.lote.codigo if self.lote else ""

    @strawberry.field
    def granja_codigo(self) -> str:
        return self.granja.codigo if self.granja else ""

    @strawberry.field
    def galpon_codigo(self) -> str:
        return self.lote.galpon.codigo if self.lote and self.lote.galpon else ""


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

    @strawberry.field
    def stock_bajo(self) -> bool:
        return self.stock_bajo

    @strawberry.field
    def imagen_url(self, info: Info) -> Optional[str]:
        if not self.imagen:
            return None
        try:
            url = self.imagen.url
            # Si es relativa ("/media/..."), construir URL absoluta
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

    @strawberry.field
    def stock_bajo(self) -> bool:
        return self.stock_bajo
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


@strawberry.type
class DetallePedidoCompletoType:
    id: strawberry.ID
    producto: ProductoBasicoType
    cantidad: Decimal
    precio_unitario: Decimal
    subtotal: Decimal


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
    creado_en: str

    @strawberry.field
    def detalles(self) -> List[DetallePedidoCompletoType]:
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

        pagado = PagoVenta.objects.filter(venta_id=self.id).aggregate(total=Sum("monto"))["total"] or Decimal("0")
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

    # ---- Info básica de la tienda ----
    nombre_tienda: str
    descripcion: str

    # ---- Hero (banner principal) ----
    hero_titulo: Optional[str]
    hero_subtitulo: Optional[str]
    hero_cta_texto: Optional[str]
    hero_imagen_url: Optional[str]

    # ---- Contacto ----
    telefono_contacto: Optional[str]
    whatsapp_contacto: Optional[str]
    email_contacto: Optional[str]
    direccion_contacto: Optional[str]

    # ---- Redes sociales ----
    facebook_url: Optional[str]
    instagram_url: Optional[str]
    tiktok_url: Optional[str]

    # ---- Configuración de la tienda ----
    mostrar_precios: bool
    permitir_pedidos: bool
    color_primario: Optional[str]
    color_secundario: Optional[str]

    # ---- Estado ----
    activo: bool
    actualizado_en: datetime

   # ---- Campos calculados (no están en el modelo, se calculan aquí) ----
    actualizado_en: datetime

    # ---- Campos calculados ----
    @strawberry.field
    def hero_imagen_url_efectiva(self, info: Info) -> Optional[str]:
        """URL efectiva: imagen subida > URL externa > None (absoluta)."""
        if hasattr(self, "hero_imagen") and self.hero_imagen:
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
        """Alias de compatibilidad (algunos componentes lo piden así)."""
        return self.hero_imagen_url_efectiva(info)
# ============================================================
# PROVEEDOR / COMPRA / STOCK
# ============================================================
@strawberry_django.type(Proveedor)
class ProveedorType:
    id: strawberry.ID
    granja_id: strawberry.ID
    nombre: str
    contacto: str
    telefono: str
    email: Optional[str]
    direccion: str
    activo: bool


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
    detalles: List[DetalleCompraType]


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

    # --- CAMPOS CALCULADOS ---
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
    stock_minimo_kg: Decimal
    activo: bool
    stock_actual_kg: Decimal  # <--- CAMPO DIRECTO DEL MODELO (elimina el @strawberry.field)

    @strawberry.field
    def stock_actual_kg(self) -> Decimal:
        from django.db.models import Sum, Q
        
        # Sumamos entradas (siempre positivas) y restamos salidas (siempre positivas)
        entradas = MovimientoGallinaza.objects.filter(
            producto_id=self.pk, tipo="entrada"
        ).aggregate(t=Sum("cantidad_kg"))["t"] or Decimal("0")
        
        salidas = MovimientoGallinaza.objects.filter(
            producto_id=self.pk, tipo="salida"
        ).aggregate(t=Sum("cantidad_kg"))["t"] or Decimal("0")
        
        # Si por alguna razón las salidas se guardaron en negativo, las convertimos a positivo
        salidas = abs(salidas)
        
        return entradas - salidas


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

    @strawberry.field
    def nombre_cliente(self) -> Optional[str]:
        if self.cliente:
            return f"{self.cliente.nombres} {self.cliente.apellidos}".strip()
        return None

    @strawberry.field
    def total_pagado(self) -> Decimal:
        return self.total_pagado

    @strawberry.field
    def saldo_pendiente(self) -> Decimal:
        return self.saldo_pendiente

    @strawberry.field
    def detalles(self) -> List[DetalleVentaGallinazaType]:
        return list(self.detalles.all())

    @strawberry.field
    def pagos(self) -> List[PagoGallinazaType]:
        return list(self.pagos.all())


@strawberry_django.type(MovimientoGallinaza)
class MovimientoGallinazaType:
    id: strawberry.ID
    producto_id: strawberry.ID
    tipo: str
    cantidad_kg: Decimal
    referencia: str
    creado_en: str
    created_at: datetime 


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
    peso_promedio_g: Decimal  # ✅ Campo real del modelo
    muestras: int
    observaciones: str

    @strawberry.field
    def peso_promedio_kg(self) -> Decimal:
        # @property del modelo (no es campo de BD)
        return self.peso_promedio_kg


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

from datetime import date, datetime
from typing import Optional
from decimal import Decimal

import strawberry
import strawberry_django


@strawberry_django.type(RegistroFaena)
class RegistroFaenaType:
    id: strawberry.ID
    granja_id: strawberry.ID
    lote_id: strawberry.ID
    lote: LoteType                          # ✅ exponer la relación
    fecha: date
    tipo: str
    cantidad_aves: int
    peso_vivo_kg: Decimal
    peso_canal_kg: Decimal
    rendimiento_pct: Decimal
    responsable: str
    observaciones: Optional[str]            # ✅ opcional
    creado_en: datetime                     # ✅ datetime, no str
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

    @strawberry.field
    def costo_total(self) -> Decimal:
        return self.costo_total


# ============================================================
# FACTURACIÓN INTERNA (FASE 4)
# ============================================================
@strawberry_django.type(Recibo)
class ReciboType:
    id: strawberry.ID
    granja_id: strawberry.ID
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
    regla_id: Optional[strawberry.ID]
    mensaje: str
    leida: bool
    creada_en: str


# ============================================================
# BIOSEGURIDAD Y AMBIENTE (FASE 8)
# ============================================================
# avicontrol/types.py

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
# TIPOS: FABRICACIÓN DE ALIMENTO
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
# TIPOS: REPARTO A DOMICILIO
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

    # 📍 NUEVOS CAMPOS DE UBICACIÓN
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

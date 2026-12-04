"""
Modelos de AVICONTROL - ERP Avícola Multi-Granja
Diseño 3FN con soporte multi-tenant (granja_id en todas las tablas operativas).
"""

from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, RegexValidator
from decimal import Decimal


# ============================================================
# 0. GRANJA (entidad multi-tenant)
# ============================================================
class Granja(models.Model):
    nombre = models.CharField(max_length=150, unique=True)
    codigo = models.CharField(
        max_length=20, unique=True,
        validators=[RegexValidator(r"^[A-Z0-9\-]{2,20}$", "Código: mayúsculas, números y guiones (2-20).")]
    )
    ubicacion = models.CharField(max_length=255)
    telefono = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    # --- Datos comerciales ---
    razon_social = models.CharField(max_length=200, blank=True, null=True)
    nit = models.CharField(max_length=30, blank=True, null=True)
    propietario = models.CharField(max_length=150, blank=True, null=True)

    # --- Identidad visual ---
    logo = models.ImageField(upload_to='granjas/logos/', blank=True, null=True)
    imagen_hero = models.ImageField(upload_to='granjas/hero/', blank=True, null=True)
    logo_url = models.URLField(blank=True, null=True)
    imagen_hero_url = models.URLField(blank=True, null=True)

    class Meta:
        db_table = "granja"
        verbose_name = "Granja"
        verbose_name_plural = "Granjas"
        ordering = ["nombre"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"

    @property
    def logo_final(self):
        if self.logo:
            return self.logo.url
        return self.logo_url or ""

    @property
    def hero_final(self):
        if self.imagen_hero:
            return self.imagen_hero.url
        return self.imagen_hero_url or ""


# ============================================================
# 1. ROLES
# ============================================================
class Rol(models.Model):
    SUPERADMIN = "superadmin"
    ADMIN_GRANJA = "admin_granja"
    ENCARGADO_VENTAS = "encargado_ventas"
    ENCARGADO_PRODUCCION = "encargado_produccion"
    ENCARGADO_ALMACEN = "encargado_almacen"
    ENCARGADO_SANIDAD = "encargado_sanidad"

    ROLES = [
        (SUPERADMIN, "Superadministrador"),
        (ADMIN_GRANJA, "Administrador de Granja"),
        (ENCARGADO_VENTAS, "Encargado de Ventas"),
        (ENCARGADO_PRODUCCION, "Encargado de Producción"),
        (ENCARGADO_ALMACEN, "Encargado de Almacén"),
        (ENCARGADO_SANIDAD, "Encargado de Sanidad"),
    ]

    codigo = models.CharField(max_length=30, choices=ROLES, unique=True)
    nombre = models.CharField(max_length=60)
    descripcion = models.TextField(blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = "rol"
        verbose_name = "Rol"
        verbose_name_plural = "Roles"
        ordering = ["codigo"]

    def __str__(self):
        return self.nombre


# ============================================================
# 2. USUARIO (Staff)
# ============================================================
class Usuario(AbstractUser):
    granja = models.ForeignKey(
        Granja, on_delete=models.PROTECT,
        null=True, blank=True, related_name="usuarios"
    )
    roles = models.ManyToManyField(Rol, blank=True, related_name="usuarios")
    nombres = models.CharField(max_length=100, blank=True)
    apellidos = models.CharField(max_length=100, blank=True)
    telefono = models.CharField(
        max_length=20, blank=True,
        validators=[RegexValidator(r"^[0-9+\-() ]{6,20}$", "Teléfono inválido.")]
    )
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "usuario"
        verbose_name = "Usuario"
        verbose_name_plural = "Usuarios"
        ordering = ["-creado_en"]

    def __str__(self):
        return f"{self.username} ({self.get_roles_display()})"

    def get_roles_display(self):
        return ", ".join(r.nombre for r in self.roles.all()) or "Sin rol"

    @property
    def es_superadmin(self):
        return self.roles.filter(codigo=Rol.SUPERADMIN).exists()

    @property
    def es_admin_granja(self):
        return self.roles.filter(codigo=Rol.ADMIN_GRANJA).exists()

    @property
    def rol_principal(self):
        if self.es_superadmin:
            return Rol.SUPERADMIN
        if self.es_admin_granja:
            return Rol.ADMIN_GRANJA
        r = self.roles.first()
        return r.codigo if r else "sin_rol"


# ============================================================
# 3. CLIENTE
# ============================================================
class Cliente(models.Model):
    TIPOS_CLIENTE = [
        ("persona", "Persona"),
        ("tienda", "Tienda"),
        ("restaurante", "Restaurante"),
        ("hotel", "Hotel"),
        ("mayorista", "Mayorista"),
    ]
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="clientes"
    )
    nombres = models.CharField(max_length=100)
    apellidos = models.CharField(max_length=100)
    dni = models.CharField(
        max_length=15,
        validators=[RegexValidator(r"^[0-9]{6,15}$", "DNI debe contener solo dígitos (6-15).")]
    )
    telefono = models.CharField(
        max_length=20,
        validators=[RegexValidator(r"^[0-9+\-() ]{6,20}$", "Teléfono inválido.")]
    )
    email = models.EmailField(blank=True, null=True)
    direccion = models.CharField(max_length=255, blank=True)
    razon_social = models.CharField(max_length=150, blank=True)
    nit = models.CharField(max_length=20, blank=True)
    tipo_cliente = models.CharField(
        max_length=20, choices=TIPOS_CLIENTE, default="persona"
    )
    password_hash = models.CharField(max_length=255, blank=True, null=True)
    puede_loguearse = models.BooleanField(default=False)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "cliente"
        verbose_name = "Cliente"
        verbose_name_plural = "Clientes"
        ordering = ["apellidos", "nombres"]
        unique_together = [("granja", "dni")]
        indexes = [models.Index(fields=["granja", "email"])]

    def __str__(self):
        return f"{self.apellidos}, {self.nombres} (DNI {self.dni})"

    @property
    def rol(self):
        return "cliente"


class ClienteActivacion(models.Model):
    """Código temporal para habilitar o recuperar el acceso de un cliente."""

    cliente = models.ForeignKey(
        Cliente, on_delete=models.CASCADE, related_name="activaciones_login"
    )
    codigo_hash = models.CharField(max_length=255)
    intentos = models.PositiveSmallIntegerField(default=0)
    creado_en = models.DateTimeField(auto_now_add=True)
    expira_en = models.DateTimeField()
    usado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "cliente_activacion"
        ordering = ["-creado_en"]

    def __str__(self):
        return f"Activación de cliente {self.cliente_id}"


# ============================================================
# 4. GALPÓN
# ============================================================
class Galpon(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="galpones")
    codigo = models.CharField(max_length=30)
    capacidad_aves = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "galpon"
        verbose_name = "Galpón"
        verbose_name_plural = "Galpones"
        unique_together = [("granja", "codigo")]
        ordering = ["granja", "codigo"]

    def __str__(self):
        return f"{self.granja.codigo} - {self.codigo}"

    @property
    def aves_actuales(self):
        from django.db.models import Sum
        total = 0
        for lote in self.lotes.exclude(estado="baja"):
            ingresos = lote.movimientos_aves.filter(
                tipo__in=["ingreso", "traslado_entrada", "ajuste_positivo"]
            ).aggregate(s=Sum("cantidad"))["s"] or 0
            salidas = lote.movimientos_aves.filter(
                tipo__in=[
                    "muerte", "venta", "faena",      # ← ✅ AGREGAR "faena"
                    "traslado_salida", "descarte", "ajuste_negativo"
                ]
            ).aggregate(s=Sum("cantidad"))["s"] or 0
            total += ingresos - salidas
        return total


# ============================================================
# 5. LOTE
# ============================================================
class Lote(models.Model):
    ESTADOS = [
        ("activo", "Activo"),
        ("en_produccion", "En producción"),
        ("finalizado", "Finalizado"),
        ("baja", "Baja"),
    ]
    ETAPAS = [
        ("cria", "Cría (0-6 semanas)"),
        ("recria", "Recría (6-18 semanas)"),
        ("postura", "Postura (18-80 semanas)"),
        ("descarte", "Descarte (>80 semanas)"),
    ]
    RAZAS = [
        ("Hy-Line Brown", "Hy-Line Brown"),
        ("Lohmann Brown", "Lohmann Brown"),
        ("Isa Brown", "Isa Brown"),
        ("Babcock Brown", "Babcock Brown"),
        ("Otra", "Otra"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="lotes")
    galpon = models.ForeignKey(Galpon, on_delete=models.PROTECT, related_name="lotes")
    codigo = models.CharField(max_length=40)
    raza = models.CharField(max_length=40, choices=RAZAS, default="Hy-Line Brown")
    fecha_ingreso = models.DateField()
    fecha_nacimiento = models.DateField(null=True, blank=True)
    cantidad_aves = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    estado = models.CharField(max_length=20, choices=ESTADOS, default="activo")
    etapa = models.CharField(max_length=20, choices=ETAPAS, default="cria")
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "lote"
        verbose_name = "Lote"
        verbose_name_plural = "Lotes"
        unique_together = [("granja", "codigo")]
        ordering = ["-fecha_ingreso"]

    def __str__(self):
        return f"{self.codigo} - {self.raza}"

    @property
    def aves_actuales(self):
        from django.db.models import Sum
        ingresos = self.movimientos_aves.filter(
            tipo__in=["ingreso", "traslado_entrada", "ajuste_positivo"]
        ).aggregate(total=Sum("cantidad"))["total"] or 0
        salidas = self.movimientos_aves.filter(
            tipo__in=[
                "muerte", "venta", "faena",          # ← ✅ AGREGAR "faena"
                "traslado_salida", "descarte", "ajuste_negativo"
            ]
        ).aggregate(total=Sum("cantidad"))["total"] or 0
        return ingresos - salidas

    @property
    def porcentaje_mortalidad(self):
        from django.db.models import Sum
        ingresos = self.movimientos_aves.filter(
            tipo__in=["ingreso", "traslado_entrada", "ajuste_positivo"]
        ).aggregate(total=Sum("cantidad"))["total"] or 0
        muertes = self.movimientos_aves.filter(
            tipo="muerte"
        ).aggregate(total=Sum("cantidad"))["total"] or 0
        if ingresos == 0:
            return 0
        return round((muertes / ingresos) * 100, 2)

    @property
    def edad_semanas(self):
        from django.utils import timezone
        if not self.fecha_nacimiento:
            return None
        delta = timezone.now().date() - self.fecha_nacimiento
        return int(delta.days / 7)
# ============================================================
# 5.1 MOVIMIENTO DE AVES
# ============================================================
class MovimientoAve(models.Model):
    TIPOS = [
        ("ingreso", "Ingreso inicial"),
        ("muerte", "Muerte"),
        ("venta", "Venta"),
        ("faena", "Faena"),                       # ← ✅ NUEVO
        ("traslado_salida", "Traslado (sale)"),
        ("traslado_entrada", "Traslado (entra)"),
        ("descarte", "Descarte"),
        ("ajuste_positivo", "Ajuste (suma)"),
        ("ajuste_negativo", "Ajuste (resta)"),
    ]

    lote = models.ForeignKey(Lote, on_delete=models.CASCADE, related_name="movimientos_aves")
    galpon = models.ForeignKey(Galpon, on_delete=models.PROTECT, related_name="movimientos_aves")
    tipo = models.CharField(max_length=20, choices=TIPOS)
    cantidad = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    fecha = models.DateField()
    motivo = models.CharField(max_length=200, blank=True)
    lote_destino = models.ForeignKey(
        Lote, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="traslados_entrantes"
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "movimiento_ave"
        verbose_name = "Movimiento de Ave"
        verbose_name_plural = "Movimientos de Aves"
        ordering = ["-fecha", "-creado_en"]
        indexes = [models.Index(fields=["lote", "-fecha"])]

    def __str__(self):
        return f"{self.get_tipo_display()} - {self.cantidad} aves - {self.lote.codigo}"

# ============================================================
# 6. PRODUCCIÓN DIARIA
# ============================================================
class Produccion(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="producciones")
    lote = models.ForeignKey(Lote, on_delete=models.CASCADE, related_name="producciones")
    fecha = models.DateField()
    huevos_primera = models.PositiveIntegerField(default=0)
    huevos_segunda = models.PositiveIntegerField(default=0)
    huevos_tercera = models.PositiveIntegerField(default=0)
    huevos_descartados = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0, editable=False)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "produccion"
        verbose_name = "Producción"
        verbose_name_plural = "Producciones"
        unique_together = [("lote", "fecha")]
        ordering = ["-fecha"]

    def save(self, *args, **kwargs):
        self.total = (
            self.huevos_primera + self.huevos_segunda
            + self.huevos_tercera + self.huevos_descartados
        )
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.lote.codigo} - {self.fecha} ({self.total} huevos)"


# ============================================================
# 7. PRODUCTO (huevo / abono / otro)
# ============================================================
class Producto(models.Model):
    TIPOS = [
        ("huevo", "Huevo"),
        ("abono", "Abono (gallinaza)"),
        ("ave", "Ave"),
        ("carne", "Carne (canal)"),
        ("otro", "Otro"),
    ]
    PRESENTACIONES = [
        ("maple_30", "Maple de 30 huevos"),
        ("caja_360", "Caja de 360 huevos"),
        ("bandeja_12", "Bandeja de 12 huevos"),
        ("saco_kg", "Saco (kg)"),
        ("tonelada", "Tonelada"),
        ("granel", "A granel"),
        ("otra", "Otra"),
    ]
    CALIDADES = [
        ("primera", "Primera"),
        ("segunda", "Segunda"),
        ("tercera", "Tercera"),
        ("mixta", "Mixta"),
        ("fresco", "Fresco"),
        ("acondicionado", "Acondicionado"),
        ("compostado", "Compostado"),
        ("otra", "Otra"),
    ]
    UNIDADES = [
        ("unidad", "Unidad"),
        ("kg", "Kilogramo"),
        ("tonelada", "Tonelada"),
        ("saco", "Saco"),
        ("maple", "Maple"),
        ("caja", "Caja"),
    ]

    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="productos")
    nombre = models.CharField(max_length=120)
    tipo = models.CharField(max_length=20, choices=TIPOS, default="huevo")
    presentacion = models.CharField(max_length=20, choices=PRESENTACIONES, default="maple_30")
    calidad = models.CharField(max_length=20, choices=CALIDADES, default="primera")
    unidad_medida = models.CharField(max_length=20, choices=UNIDADES, default="unidad")
    precio_unitario = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    stock = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    stock_minimo = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    # --- Imagen del producto ---
    imagen = models.ImageField(upload_to='productos/', blank=True, null=True)

    # ✅ NUEVO: proveedores que surten este producto
    proveedores = models.ManyToManyField(
        "Proveedor",
        blank=True,
        related_name="productos_que_provee",
        help_text="Proveedores habituales de este producto.",
    )

    class Meta:
        db_table = "producto"
        verbose_name = "Producto"
        verbose_name_plural = "Productos"
        ordering = ["tipo", "nombre"]
        indexes = [models.Index(fields=["granja", "tipo", "activo"])]

    @property
    def stock_bajo(self):
        return self.stock <= self.stock_minimo

    def __str__(self):
        return f"{self.nombre} ({self.get_tipo_display()})"

# ============================================================
# 8. INSUMO
# ============================================================
class Insumo(models.Model):
    TIPOS = [
        ("alimento", "Alimento"),
        ("vacuna", "Vacuna"),
        ("vitamina", "Vitamina"),
        ("medicamento", "Medicamento"),
        ("otro", "Otro"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="insumos")
    nombre = models.CharField(max_length=120)
    tipo = models.CharField(max_length=20, choices=TIPOS, default="alimento")
    presentacion = models.CharField(max_length=80, blank=True)
    stock = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    stock_minimo = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    precio_unitario = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    fecha_vencimiento = models.DateField(null=True, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    # ✅ NUEVO: proveedores que surten este insumo
    proveedores = models.ManyToManyField(
        "Proveedor",
        blank=True,
        related_name="insumos_que_provee",
        help_text="Proveedores habituales de este insumo.",
    )

    class Meta:
        db_table = "insumo"
        verbose_name = "Insumo"
        verbose_name_plural = "Insumos"
        ordering = ["nombre"]
        indexes = [models.Index(fields=["granja", "tipo"])]

    @property
    def stock_bajo(self):
        return self.stock <= self.stock_minimo

    def __str__(self):
        return f"{self.nombre} ({self.get_tipo_display()})"

# ============================================================
# 9. GENERACIÓN DE ABONO
# ============================================================
class GeneracionAbono(models.Model):
    ESTADOS = [
        ("fresco", "Fresco"),
        ("en_tratamiento", "En tratamiento"),
        ("seco", "Seco"),
        ("listo", "Listo para vender"),
        ("descartado", "Descartado"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="generaciones_abono")
    galpon = models.ForeignKey(Galpon, on_delete=models.PROTECT, related_name="generaciones_abono")
    lote = models.ForeignKey(Lote, on_delete=models.PROTECT, null=True, blank=True, related_name="generaciones_abono")
    fecha = models.DateField()
    cantidad_kg = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    estado = models.CharField(max_length=20, choices=ESTADOS, default="fresco")
    responsable = models.CharField(max_length=120, blank=True)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "generacion_abono"
        verbose_name = "Generación de Abono"
        verbose_name_plural = "Generaciones de Abono"
        ordering = ["-fecha"]

    def __str__(self):
        return f"{self.galpon.codigo} - {self.fecha} ({self.cantidad_kg} kg)"


# ============================================================
# 10. ALMACÉN Y MOVIMIENTOS DE STOCK
# ============================================================
class Almacen(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="almacenes")
    nombre = models.CharField(max_length=100)
    ubicacion = models.CharField(max_length=200, blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = "almacen"
        verbose_name = "Almacén"
        verbose_name_plural = "Almacenes"
        unique_together = [("granja", "nombre")]

    def __str__(self):
        return f"{self.granja.codigo} - {self.nombre}"


class MovimientoStock(models.Model):
    TIPOS = [
        ("entrada", "Entrada"),
        ("salida", "Salida"),
        ("ajuste", "Ajuste"),
    ]
    MOTIVOS = [
        ("compra", "Compra"),
        ("anulacion_compra", "Anulación de compra"),
        ("venta", "Venta"),
        ("consumo", "Consumo"),
        ("produccion", "Producción"),
        ("ajuste_manual", "Ajuste manual"),
        ("devolucion", "Devolución"),
        ("otro", "Otro"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="movimientos_stock")
    almacen = models.ForeignKey(Almacen, on_delete=models.PROTECT, related_name="movimientos")
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT, null=True, blank=True, related_name="movimientos")
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT, null=True, blank=True, related_name="movimientos")
    tipo = models.CharField(max_length=20, choices=TIPOS)
    motivo = models.CharField(max_length=20, choices=MOTIVOS, default="otro")
    cantidad = models.DecimalField(max_digits=12, decimal_places=2)
    referencia = models.CharField(max_length=100, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "movimiento_stock"
        verbose_name = "Movimiento de Stock"
        verbose_name_plural = "Movimientos de Stock"
        ordering = ["-creado_en"]

    def __str__(self):
        return f"{self.tipo} {self.cantidad} ({self.motivo})"


# ============================================================
# 11. PEDIDO
# ============================================================
class Pedido(models.Model):
    ESTADOS = [
        ("pendiente", "Pendiente"),
        ("confirmado", "Confirmado"),
        ("entregado", "Entregado"),
        ("anulado", "Anulado"),
    ]
    ESTADOS_ENTREGA = [
        ("pendiente", "Pendiente"),
        ("preparando", "Preparando"),
        ("en_ruta", "En Ruta"),
        ("entregado", "Entregado"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="pedidos")
    cliente = models.ForeignKey(Cliente, on_delete=models.PROTECT, related_name="pedidos")
    fecha_pedido = models.DateField()
    estado = models.CharField(max_length=20, choices=ESTADOS, default="pendiente")
    estado_entrega = models.CharField(max_length=20, choices=ESTADOS_ENTREGA, default="pendiente")
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "pedido"
        verbose_name = "Pedido"
        verbose_name_plural = "Pedidos"
        ordering = ["-fecha_pedido"]

    def recalcular_total(self):
        total = sum((d.subtotal for d in self.detalles.all()), Decimal("0"))
        self.total = total
        self.save(update_fields=["total"])
        return self.total

    def __str__(self):
        return f"Pedido #{self.pk} - {self.cliente} ({self.get_estado_display()})"


# ============================================================
# 12. DETALLE_PEDIDO
# ============================================================
class DetallePedido(models.Model):
    pedido = models.ForeignKey(Pedido, on_delete=models.CASCADE, related_name="detalles")
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT, related_name="detalles_pedido")
    cantidad = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    precio_unitario = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0)

    class Meta:
        db_table = "detalle_pedido"
        verbose_name = "Detalle de Pedido"
        verbose_name_plural = "Detalles de Pedido"
        unique_together = [("pedido", "producto")]

    def save(self, *args, **kwargs):
        self.subtotal = self.cantidad * self.precio_unitario
        super().save(*args, **kwargs)
        self.pedido.recalcular_total()

    def delete(self, *args, **kwargs):
        pedido = self.pedido
        super().delete(*args, **kwargs)
        pedido.recalcular_total()

    def __str__(self):
        return f"{self.producto} x {self.cantidad}"


# ============================================================
# 13. VENTA
# ============================================================
class Venta(models.Model):
    ESTADOS = [
        ("pendiente", "Pendiente"),
        ("parcial", "Parcial"),
        ("pagada", "Pagada"),
        ("anulada", "Anulada"),
    ]
    FORMAS_PAGO = [
        ("efectivo", "Efectivo"),
        ("transferencia", "Transferencia"),
        ("qr", "QR"),
        ("tarjeta", "Tarjeta"),
        ("credito", "Crédito"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="ventas")
    pedido = models.OneToOneField(Pedido, on_delete=models.PROTECT, related_name="venta")
    fecha = models.DateField()
    monto_total = models.DecimalField(max_digits=12, decimal_places=2)
    forma_pago = models.CharField(max_length=20, choices=FORMAS_PAGO, default="efectivo")
    estado = models.CharField(max_length=20, choices=ESTADOS, default="pendiente")
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "venta"
        verbose_name = "Venta"
        verbose_name_plural = "Ventas"
        ordering = ["-fecha"]

    def __str__(self):
        return f"Venta #{self.pk} - Pedido #{self.pedido_id} ({self.monto_total} Bs)"


class PagoVenta(models.Model):
    METODOS = Venta.FORMAS_PAGO

    venta = models.ForeignKey(Venta, on_delete=models.CASCADE, related_name="pagos")
    fecha = models.DateField()
    monto = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    metodo = models.CharField(max_length=20, choices=METODOS)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "pago_venta"
        ordering = ["fecha", "id"]

    def __str__(self):
        return f"Pago de venta #{self.venta_id}: {self.monto} Bs"


# ============================================================
# 14. AUDITORÍA
# ============================================================
class Auditoria(models.Model):
    ACCIONES = [
        ("crear", "Crear"),
        ("editar", "Editar"),
        ("eliminar", "Eliminar"),
        ("anular", "Anular"),
        ("login", "Login"),
        ("logout", "Logout"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.SET_NULL, null=True, blank=True, related_name="auditoria")
    usuario = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True, related_name="auditoria")
    usuario_texto = models.CharField(max_length=100, blank=True)
    accion = models.CharField(max_length=20, choices=ACCIONES)
    modelo = models.CharField(max_length=60)
    objeto_id = models.CharField(max_length=40, blank=True)
    detalle = models.JSONField(default=dict, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "auditoria"
        verbose_name = "Auditoría"
        verbose_name_plural = "Auditorías"
        ordering = ["-creado_en"]
        indexes = [models.Index(fields=["granja", "-creado_en"])]

    def __str__(self):
        return f"{self.creado_en:%Y-%m-%d %H:%M} - {self.usuario_texto} {self.accion} {self.modelo}"


# ============================================================
# 15. CONFIGURACIÓN DE LA TIENDA
# ============================================================
class ConfiguracionTienda(models.Model):
    granja = models.OneToOneField(Granja, on_delete=models.CASCADE, related_name="configuracion")

    # ---- Hero (banner principal) ----
    hero_titulo = models.CharField(max_length=200, default="Huevos frescos para tu hogar. Maplez para tu negocio.")
    hero_subtitulo = models.TextField(default="Elige la calidad y la cantidad que necesitas.")
    hero_cta_texto = models.CharField(max_length=80, default="Hacer un pedido")
    hero_imagen_url = models.URLField(blank=True, null=True)
    hero_imagen = models.FileField(
        upload_to="configuracion_tienda/hero/", blank=True, null=True
    )

    # ---- Info básica de la tienda ----
    nombre_tienda = models.CharField(max_length=150, blank=True, default="")
    descripcion = models.TextField(blank=True, default="")

    # ---- Contacto ----
    telefono_contacto = models.CharField(max_length=30, blank=True, default="")
    whatsapp_contacto = models.CharField(max_length=30, blank=True, default="")
    email_contacto = models.EmailField(blank=True, default="")
    direccion_contacto = models.CharField(max_length=255, blank=True, default="")

    # ---- Redes sociales ----
    facebook_url = models.URLField(blank=True, default="")
    instagram_url = models.URLField(blank=True, default="")
    tiktok_url = models.URLField(blank=True, default="")

    # ---- Configuración de la tienda ----
    mostrar_precios = models.BooleanField(default=True)
    permitir_pedidos = models.BooleanField(default=True)
    color_primario = models.CharField(max_length=20, blank=True, default="#F59E0B")
    color_secundario = models.CharField(max_length=20, blank=True, default="#1F2937")

    # ---- Estado ----
    activo = models.BooleanField(default=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "configuracion_tienda"
        verbose_name = "Configuración de la Tienda"
        verbose_name_plural = "Configuración de la Tienda"

    @classmethod
    def get_solo(cls, granja=None):
        if granja is None:
            granja = Granja.objects.order_by("id").first()
        if granja is None:
            raise ValueError("No hay granjas registradas.")
        config, _ = cls.objects.get_or_create(granja=granja)
        return config

    def __str__(self):
        return f"Configuración: {self.granja.nombre}"

# ============================================================
# 16. PROVEEDOR
# ============================================================
class Proveedor(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="proveedores")
    nombre = models.CharField(max_length=150)
    contacto = models.CharField(max_length=100, blank=True)
    telefono = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True, null=True)
    direccion = models.CharField(max_length=255, blank=True)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "proveedor"
        verbose_name = "Proveedor"
        verbose_name_plural = "Proveedores"
        ordering = ["nombre"]
        unique_together = [("granja", "nombre")]

    def __str__(self):
        return self.nombre


# ============================================================
# 17. COMPRA Y DETALLE_COMPRA
# ============================================================
class Compra(models.Model):
    ESTADOS = [
        ("pendiente", "Pendiente"),
        ("recibida", "Recibida"),
        ("anulada", "Anulada"),
    ]
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="compras")
    proveedor = models.ForeignKey(Proveedor, on_delete=models.PROTECT, related_name="compras")
    fecha = models.DateField()
    numero_factura = models.CharField(max_length=50, blank=True)
    estado = models.CharField(max_length=20, choices=ESTADOS, default="recibida")
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "compra"
        verbose_name = "Compra"
        verbose_name_plural = "Compras"
        ordering = ["-fecha"]

    def recalcular_total(self):
        total = sum((d.subtotal for d in self.detalles.all()), Decimal("0"))
        self.total = total
        self.save(update_fields=["total"])
        return self.total

    def __str__(self):
        return f"Compra #{self.pk} - {self.proveedor.nombre}"


class DetalleCompra(models.Model):
    compra = models.ForeignKey(Compra, on_delete=models.CASCADE, related_name="detalles")
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT, related_name="detalles_compra", null=True, blank=True)
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT, related_name="detalles_compra", null=True, blank=True)
    cantidad = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    precio_unitario = models.DecimalField(max_digits=12, decimal_places=2)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0)

    class Meta:
        db_table = "detalle_compra"
        verbose_name = "Detalle de Compra"
        verbose_name_plural = "Detalles de Compra"
        constraints = [
            models.CheckConstraint(
                condition=(models.Q(insumo__isnull=False, producto__isnull=True) | models.Q(insumo__isnull=True, producto__isnull=False)),
                name="detalle_compra_un_solo_articulo",
            ),
            models.UniqueConstraint(fields=["compra", "insumo"], condition=models.Q(insumo__isnull=False), name="uniq_compra_insumo"),
            models.UniqueConstraint(fields=["compra", "producto"], condition=models.Q(producto__isnull=False), name="uniq_compra_producto"),
        ]

    def save(self, *args, **kwargs):
        self.subtotal = self.cantidad * self.precio_unitario
        super().save(*args, **kwargs)
        self.compra.recalcular_total()

    def delete(self, *args, **kwargs):
        compra = self.compra
        super().delete(*args, **kwargs)
        compra.recalcular_total()

    def __str__(self):
        articulo = self.insumo or self.producto
        return f"{articulo} x {self.cantidad}"


# ============================================================
# 18. CONSUMO DE INSUMOS (Alimento por lote)
# ============================================================
class ConsumoInsumo(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="consumos_insumos")
    lote = models.ForeignKey(Lote, on_delete=models.CASCADE, related_name="consumos")
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT, related_name="consumos")
    fecha = models.DateField()
    cantidad = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "consumo_insumo"
        verbose_name = "Consumo de Insumo"
        verbose_name_plural = "Consumos de Insumos"
        ordering = ["-fecha"]
        unique_together = [("lote", "insumo", "fecha")]
        indexes = [models.Index(fields=["granja", "fecha"])]

    def __str__(self):
        return f"{self.lote.codigo} - {self.insumo.nombre} ({self.cantidad})"


# ============================================================
# 19. MEDICAMENTO EN ALIMENTO (Fórmula / Dosis)
# ============================================================
class MedicamentoEnAlimento(models.Model):
    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="medicamentos_alimento")
    alimento = models.ForeignKey(Insumo, on_delete=models.CASCADE, related_name="medicamentos_contiene")
    medicamento = models.ForeignKey(Insumo, on_delete=models.CASCADE, related_name="medicamentos_en")
    dosis_por_kg = models.DecimalField(max_digits=8, decimal_places=3, help_text="Gramos o ml por kg de alimento")
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True)
    periodo_retiro_dias = models.PositiveIntegerField(default=0, help_text="Días de retiro antes de vender huevos")
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "medicamento_en_alimento"
        verbose_name = "Medicamento en Alimento"
        verbose_name_plural = "Medicamentos en Alimento"
        ordering = ["-fecha_inicio"]

    def __str__(self):
        return f"{self.alimento.nombre} + {self.medicamento.nombre} ({self.dosis_por_kg}/kg)"


# ============================================================
# 20. TARIFAS DE PRODUCTO (Precios por temporada)
# ============================================================
class TarifaProducto(models.Model):
    TIPOS = [
        ("base", "Precio Base"),
        ("temporada", "Temporada"),
        ("promocion", "Promoción"),
    ]

    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="tarifas")
    producto = models.ForeignKey(Producto, on_delete=models.CASCADE, related_name="tarifas")
    tipo = models.CharField(max_length=20, choices=TIPOS, default="base")
    nombre_temporada = models.CharField(max_length=100, blank=True, help_text="Ej: Navidad 2026, Semana Santa")
    precio = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True, help_text="Vacío significa que no tiene fecha de fin")
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "tarifa_producto"
        verbose_name = "Tarifa de Producto"
        verbose_name_plural = "Tarifas de Productos"
        ordering = ["-fecha_inicio"]
        indexes = [models.Index(fields=["producto", "fecha_inicio"])]

    def __str__(self):
        return f"{self.producto.nombre} — {self.precio} Bs. ({self.nombre_temporada or 'Base'})"


# ============================================================
# 21. MÓDULO COMERCIAL DE GALLINAZA (ABONO)
# ============================================================
from .gallinaza_models import (  # noqa: E402,F401
    ProductoGallinaza,
    EntradaGallinaza,
    VentaGallinaza,
    DetalleVentaGallinaza,
    PagoGallinaza,
    MovimientoGallinaza,
)


# ============================================================
# CONFIGURACIÓN DE MÓDULOS POR GRANJA (Fase 0)
# ============================================================
from avicontrol.modulos import MODULOS_DEFAULT, normalizar_modulos


# avicontrol/models.py

class ConfiguracionGranja(models.Model):
    granja = models.OneToOneField(
        Granja, on_delete=models.CASCADE, related_name="configuracion_modulos"
    )
    modulos_activos = models.JSONField(default=list)

    # 🔌 Hardware / integraciones
    ambiente_api_key = models.CharField(
        max_length=64, blank=True, null=True,
        help_text="API key para que los sensores físicos envíen datos de ambiente."
    )
    ambiente_habilitado_en = models.DateTimeField(
        null=True, blank=True,
        help_text="Cuándo se activó el módulo Ambiente por última vez."
    )

    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "configuracion_granja"
        verbose_name = "Configuración de granja"
        verbose_name_plural = "Configuraciones de granja"

    def __str__(self):
        return f"Config {self.granja.codigo} ({len(self.modulos_activos)} módulos)"

    def tiene_modulo(self, codigo: str) -> bool:
        return codigo in (self.modulos_activos or [])

    def save(self, *args, **kwargs):
        from avicontrol.modulos import normalizar_modulos
        self.modulos_activos = normalizar_modulos(self.modulos_activos)
        # Si se acaba de activar 'ambiente' y no hay API key, generar una
        if self.tiene_modulo("ambiente") and not self.ambiente_api_key:
            import secrets
            self.ambiente_api_key = secrets.token_urlsafe(32)
            from django.utils import timezone
            self.ambiente_habilitado_en = timezone.now()
        super().save(*args, **kwargs)
# ============================================================
# MÓDULO SANIDAD + BIOSEGURIDAD
# ============================================================
class Vacuna(models.Model):
    TIPOS = [("viva", "Viva"), ("inactivada", "Inactivada")]

    nombre = models.CharField(max_length=150)
    enfermedad = models.CharField(max_length=150)
    tipo = models.CharField(max_length=20, choices=TIPOS, default="viva")
    laboratorio = models.CharField(max_length=100, blank=True)
    dosis_recomendada = models.CharField(max_length=50, blank=True)
    via_administracion = models.CharField(max_length=50, blank=True)
    periodo_retiro_dias = models.PositiveIntegerField(default=0)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vacuna"
        ordering = ["enfermedad", "nombre"]

    def __str__(self):
        return f"{self.nombre} ({self.enfermedad})"


class PlanSanitario(models.Model):
    lote = models.ForeignKey(
        Lote, on_delete=models.CASCADE, related_name="planes_sanitarios"
    )
    insumo = models.ForeignKey(
        Insumo, on_delete=models.PROTECT,
        limit_choices_to={"tipo": "vacuna"},
        related_name="planes_sanitarios",
        null=True, blank=True,  # temporal para migración
    )
    vacuna = models.ForeignKey(  # legacy, se puede eliminar después
        Vacuna, on_delete=models.PROTECT,
        null=True, blank=True,
        related_name="planes_legacy",
    )
    fecha_programada = models.DateField()
    dosis = models.CharField(max_length=50, blank=True)
    aplicada = models.BooleanField(default=False)
    fecha_aplicacion = models.DateField(null=True, blank=True)
    responsable = models.CharField(max_length=100, blank=True)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "plan_sanitario"
        ordering = ["fecha_programada"]
        indexes = [
            models.Index(fields=["lote", "aplicada"]),
            models.Index(fields=["fecha_programada"]),
        ]

    def __str__(self):
        nombre = self.insumo.nombre if self.insumo else (self.vacuna.nombre if self.vacuna else "Sin vacuna")
        return f"{self.lote.codigo} - {nombre} ({self.fecha_programada})"

class Tratamiento(models.Model):
    lote = models.ForeignKey(
        Lote, on_delete=models.CASCADE, related_name="tratamientos"
    )
    medicamento = models.ForeignKey(Insumo, on_delete=models.PROTECT)
    dosis = models.CharField(max_length=50)
    cantidad_usada = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Cantidad de medicamento usada (en la unidad del insumo)"
    )
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True)
    periodo_retiro_dias = models.PositiveIntegerField(default=0)
    motivo = models.CharField(max_length=200, blank=True)
    completado = models.BooleanField(default=False)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "tratamiento"
        ordering = ["-fecha_inicio"]

    def __str__(self):
        return f"{self.lote.codigo} - {self.medicamento.nombre}"


class LimpiezaGalpon(models.Model):
    TIPOS = [
        ("limpieza", "Limpieza"),
        ("desinfeccion", "Desinfección"),
        ("vacio_sanitario", "Vacío Sanitario"),
    ]

    galpon = models.ForeignKey(
        Galpon, on_delete=models.CASCADE, related_name="limpiezas"
    )
    fecha = models.DateField()
    tipo = models.CharField(max_length=50, choices=TIPOS, default="limpieza")
    productos_usados = models.TextField(blank=True)
    responsable = models.CharField(max_length=100, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "limpieza_galpon"
        ordering = ["-fecha"]

    def __str__(self):
        return f"{self.galpon.codigo} - {self.get_tipo_display()} ({self.fecha})"


class ControlRoedores(models.Model):
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="controles_roedores"
    )
    fecha = models.DateField()
    tipo = models.CharField(max_length=50, blank=True)
    ubicacion = models.CharField(max_length=200)
    productos_usados = models.TextField(blank=True)
    responsable = models.CharField(max_length=100, blank=True)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "control_roedores"
        ordering = ["-fecha"]

    def __str__(self):
        return f"{self.granja.codigo} - {self.ubicacion} ({self.fecha})"

# ============================================================
# MÓDULO AVES + TRAZABILIDAD
# ============================================================
class RegistroPeso(models.Model):
    lote = models.ForeignKey(
        Lote, on_delete=models.CASCADE, related_name="pesos"
    )
    fecha = models.DateField()
    # 🔧 Unificado a gramos para evitar inconsistencias con el schema.
    peso_promedio_g = models.DecimalField(max_digits=7, decimal_places=2)
    muestras = models.PositiveIntegerField(default=0)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "registro_peso"
        ordering = ["-fecha"]
        indexes = [models.Index(fields=["lote", "fecha"])]

    def __str__(self):
        return f"{self.lote.codigo} - {self.fecha} ({self.peso_promedio_g} g)"

    @property
    def peso_promedio_kg(self):
        return (self.peso_promedio_g / Decimal("1000")).quantize(Decimal("0.01"))


class Incubacion(models.Model):
    lote_madre = models.ForeignKey(
        Lote, on_delete=models.PROTECT, related_name="incubaciones"
    )
    fecha_puesta = models.DateField()
    fecha_eclosion = models.DateField(null=True, blank=True)
    huevos_incubados = models.PositiveIntegerField()
    pollitos_nacidos = models.PositiveIntegerField(null=True, blank=True)
    porcentaje_natalidad = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True
    )
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "incubacion"
        ordering = ["-fecha_puesta"]

    def __str__(self):
        return f"{self.lote_madre.codigo} - {self.fecha_puesta}"

    def save(self, *args, **kwargs):
        if self.pollitos_nacidos is not None and self.huevos_incubados:
            self.porcentaje_natalidad = round(
                (self.pollitos_nacidos / self.huevos_incubados) * 100, 2
            )
        super().save(*args, **kwargs)


class VentaAve(models.Model):
    TIPOS = [("viva", "Viva"), ("faenada", "Faenada")]

    lote = models.ForeignKey(
        Lote, on_delete=models.PROTECT, related_name="ventas_aves"
    )
    cliente = models.ForeignKey(Cliente, on_delete=models.PROTECT)
    fecha = models.DateField()
    tipo = models.CharField(max_length=20, choices=TIPOS, default="viva")
    cantidad = models.PositiveIntegerField()
    peso_total_kg = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    precio_unitario = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "venta_ave"
        ordering = ["-fecha"]

    def __str__(self):
        return f"{self.lote.codigo} - {self.cantidad} aves ({self.fecha})"

    def save(self, *args, **kwargs):
        self.total = self.cantidad * self.precio_unitario
        super().save(*args, **kwargs)


class CostoLote(models.Model):
    """
    Acumulador de totales por categoría. Se alimenta de forma flexible
    desde el módulo de costos.
    """
    lote = models.OneToOneField(
        Lote, on_delete=models.CASCADE, related_name="costo"
    )
    alimento_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    medicinas_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    vacunas_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    mano_obra_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    huevos_producidos = models.PositiveIntegerField(default=0)
    costo_por_huevo = models.DecimalField(max_digits=8, decimal_places=4, default=0)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "costo_lote"
        verbose_name = "Costo de lote"
        verbose_name_plural = "Costos de lote"

    def __str__(self):
        return f"Costo {self.lote.codigo}"

    @property
    def costo_total(self):
        return (
            self.alimento_total
            + self.medicinas_total
            + self.vacunas_total
            + self.mano_obra_total
        )

    # ------------------------------------------------------------
    # 1) Recalcular SOLO huevos + costo_por_huevo (con quantize)
    # ------------------------------------------------------------
    def recalcular(self):
        from django.db.models import Sum
        self.huevos_producidos = Produccion.objects.filter(
            lote=self.lote
        ).aggregate(t=Sum("total"))["t"] or 0

        if self.huevos_producidos > 0:
            self.costo_por_huevo = (
                self.costo_total / self.huevos_producidos
            ).quantize(Decimal("0.0001"))
        else:
            self.costo_por_huevo = Decimal("0.0000")

        self.save(update_fields=[
            "huevos_producidos", "costo_por_huevo", "actualizado_en",
        ])
        return self

    # ------------------------------------------------------------
    # 2) Recalcular TODO desde ConsumoInsumo (única fuente de verdad)
    # ------------------------------------------------------------
    @classmethod
    def recalcular_para_lote(cls, lote):
        """
        Recalcula (o crea) el CostoLote de un lote agregando TODOS los costos
        desde ConsumoInsumo (única fuente de verdad).

        - alimento_total: insumos tipo 'alimento' + 'vitamina'
        - medicinas_total: insumos tipo 'medicamento'
        - vacunas_total: insumos tipo 'vacuna'
        - mano_obra_total: SIEMPRE manual (no se auto-calcula)

        Llamar tras registrar consumo, producción o venta de aves.
        """
        from django.db.models import Sum, F, DecimalField
        from django.db.models.functions import Coalesce

        costo, _ = cls.objects.get_or_create(lote=lote)

        def _sumar(tipos_insumo):
            return (
                ConsumoInsumo.objects.filter(lote=lote, insumo__tipo__in=tipos_insumo)
                .aggregate(
                    t=Coalesce(
                        Sum(F("cantidad") * F("insumo__precio_unitario")),
                        Decimal("0"),
                        output_field=DecimalField(),
                    )
                )["t"]
                or Decimal("0")
            )

        costo.alimento_total = _sumar(["alimento", "vitamina"])
        costo.medicinas_total = _sumar(["medicamento"])
        costo.vacunas_total = _sumar(["vacuna"])
        # mano_obra_total no se toca: es manual

        costo.save(update_fields=[
            "alimento_total", "medicinas_total", "vacunas_total", "actualizado_en",
        ])
        return costo.recalcular()

# ============================================================
# MÓDULO FACTURACIÓN INTERNA (RECIBOS) — FASE 4
# ============================================================
class Recibo(models.Model):
    TIPOS = [("venta", "Venta"), ("compra", "Compra")]

    granja = models.ForeignKey(Granja, on_delete=models.CASCADE, related_name="recibos")
    tipo = models.CharField(max_length=10, choices=TIPOS)
    numero = models.CharField(max_length=30)
    fecha = models.DateField()
    cliente_o_proveedor = models.CharField(max_length=200)
    nit = models.CharField(max_length=30, blank=True)
    detalle = models.JSONField(default=list)  # [{producto, cantidad, precio, subtotal}]
    total = models.DecimalField(max_digits=12, decimal_places=2)
    forma_pago = models.CharField(max_length=20)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "recibo"
        verbose_name = "Recibo"
        verbose_name_plural = "Recibos"
        unique_together = [("granja", "numero")]
        ordering = ["-fecha", "-id"]

    def __str__(self):
        return f"{self.numero} ({self.get_tipo_display()}) - {self.total} Bs"


# ============================================================
# MÓDULO NOTIFICACIONES INTELIGENTES — FASE 5
# ============================================================
class ReglaNotificacion(models.Model):
    CANALES = [("email", "Email"), ("whatsapp", "WhatsApp")]

    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="reglas_notificacion"
    )
    tipo = models.CharField(max_length=50)  # mortalidad_alta, postura_baja, etc.
    umbral = models.DecimalField(max_digits=8, decimal_places=2)
    canal = models.CharField(max_length=20, choices=CANALES, default="email")
    destinatarios = models.JSONField(default=list)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "regla_notificacion"
        verbose_name = "Regla de notificación"
        verbose_name_plural = "Reglas de notificación"
        ordering = ["-creado_en"]

    def __str__(self):
        return f"{self.granja.codigo} - {self.tipo} ({self.canal})"


class Notificacion(models.Model):
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="notificaciones"
    )
    regla = models.ForeignKey(
        ReglaNotificacion, on_delete=models.SET_NULL,
        null=True, blank=True, related_name="notificaciones_generadas"
    )
    mensaje = models.TextField()
    leida = models.BooleanField(default=False)
    creada_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notificacion"
        verbose_name = "Notificación"
        verbose_name_plural = "Notificaciones"
        ordering = ["-creada_en"]

    def __str__(self):
        return f"{self.granja.codigo} - {self.mensaje[:40]}"


# ============================================================
# MÓDULO BIOSEGURIDAD Y AMBIENTE — FASE 8
# ============================================================
# avicontrol/models.py

class RegistroAmbiente(models.Model):
    galpon = models.ForeignKey(
        Galpon, on_delete=models.CASCADE, related_name="registros_ambiente"
    )
    fecha = models.DateField()
    # 🔧 Opcionales: al menos uno de los tres debe venir (validado en la mutation)
    temperatura_c = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True
    )
    humedad_pct = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True
    )
    consumo_agua_l = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "registro_ambiente"
        verbose_name = "Registro de ambiente"
        verbose_name_plural = "Registros de ambiente"
        ordering = ["-fecha"]

    def __str__(self):
        partes = []
        if self.temperatura_c is not None:
            partes.append(f"{self.temperatura_c}°C")
        if self.humedad_pct is not None:
            partes.append(f"{self.humedad_pct}%")
        if self.consumo_agua_l is not None:
            partes.append(f"{self.consumo_agua_l}L")
        resumen = " / ".join(partes) if partes else "sin datos"
        return f"{self.galpon.codigo} - {self.fecha} ({resumen})"
# ============================================================
# MÓDULO FAENADO (FASE 9.3)
# ============================================================
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q, F
from decimal import Decimal


class RegistroFaena(models.Model):
    TIPOS = [
        ("parcial", "Faena parcial"),
        ("total", "Faena total"),
    ]

    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="registros_faena"
    )
    lote = models.ForeignKey(
        Lote, on_delete=models.PROTECT, related_name="registros_faena"
    )
    fecha = models.DateField()
    tipo = models.CharField(max_length=20, choices=TIPOS, default="parcial")
    cantidad_aves = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )
    peso_vivo_kg = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    peso_canal_kg = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    rendimiento_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=0, editable=False
    )

   
    responsable = models.CharField(max_length=120, blank=False)
    observaciones = models.TextField(blank=True)

    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "registro_faena"
        verbose_name = "Registro de Faena"
        verbose_name_plural = "Registros de Faena"
        ordering = ["-fecha", "-id"]
        indexes = [
            models.Index(fields=["granja", "-fecha"], name="idx_faena_granja_fecha"),
            models.Index(fields=["lote", "-fecha"], name="idx_faena_lote_fecha"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(peso_canal_kg__lte=F("peso_vivo_kg")),
                name="faena_peso_canal_lte_vivo",
            ),
            models.CheckConstraint(
                condition=Q(cantidad_aves__gt=0),
                name="faena_cantidad_aves_positiva",
            ),
            models.CheckConstraint(
                condition=Q(peso_vivo_kg__gt=0),
                name="faena_peso_vivo_positivo",
            ),
            models.CheckConstraint(
                condition=Q(peso_canal_kg__gt=0),
                name="faena_peso_canal_positivo",
            ),
]

    def clean(self):
        """Validación a nivel modelo (se ejecuta en full_clean())."""
        super().clean()

        # Responsable obligatorio
        if not (self.responsable or "").strip():
            raise ValidationError({
                "responsable": "El responsable de la faena es obligatorio."
            })

        # Cantidad positiva
        if self.cantidad_aves is not None and self.cantidad_aves <= 0:
            raise ValidationError({
                "cantidad_aves": "La cantidad de aves debe ser mayor a 0."
            })

        # Pesos positivos
        if self.peso_vivo_kg is not None and self.peso_vivo_kg <= 0:
            raise ValidationError({
                "peso_vivo_kg": "El peso vivo debe ser mayor a 0."
            })
        if self.peso_canal_kg is not None and self.peso_canal_kg <= 0:
            raise ValidationError({
                "peso_canal_kg": "El peso canal debe ser mayor a 0."
            })

        # Rendimiento ≤ 100%
        if (
            self.peso_vivo_kg and self.peso_canal_kg
            and self.peso_canal_kg > self.peso_vivo_kg
        ):
            raise ValidationError({
                "peso_canal_kg": (
                    "El peso canal no puede ser mayor al peso vivo "
                    "(el rendimiento no puede superar el 100%)."
                )
            })

    def save(self, *args, **kwargs):
        # Calcular rendimiento automáticamente
        if self.peso_vivo_kg and self.peso_vivo_kg > 0:
            self.rendimiento_pct = round(
                (self.peso_canal_kg / self.peso_vivo_kg) * Decimal("100"),
                2
            )
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.lote.codigo} - {self.fecha} ({self.cantidad_aves} aves)"
# ============================================================
# MÓDULO FABRICACIÓN DE ALIMENTO (FASE 9.4)
# ============================================================

class MateriaPrima(models.Model):
    """Materias primas para fabricar alimento (maíz, soya, calcio, etc.)"""
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="materias_primas"
    )
    nombre = models.CharField(max_length=120)
    descripcion = models.CharField(max_length=255, blank=True)
    unidad_medida = models.CharField(
        max_length=20, default="kg",
        choices=[("kg", "Kilogramo"), ("g", "Gramo"), ("lb", "Libra")],
    )
    stock_kg = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal("0"))],
    )
    stock_minimo_kg = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal("0"))],
    )
    costo_por_kg = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal("0"))],
    )
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "materia_prima"
        verbose_name = "Materia Prima"
        verbose_name_plural = "Materias Primas"
        ordering = ["nombre"]
        unique_together = [("granja", "nombre")]
        indexes = [
            models.Index(fields=["granja", "activo"], name="idx_matprima_granja_activo"),
        ]

    @property
    def stock_bajo(self):
        return self.stock_kg <= self.stock_minimo_kg

    def __str__(self):
        return self.nombre


class FormulaAlimento(models.Model):
    """Fórmula/receta de alimento (ej: Iniciador, Engorde, Postura)"""
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="formulas_alimento"
    )
    nombre = models.CharField(max_length=120)
    descripcion = models.CharField(max_length=255, blank=True)
    etapa_lote = models.CharField(
        max_length=20,
        choices=[
            ("cria", "Cría"),
            ("recria", "Recría"),
            ("postura", "Postura"),
            ("descarte", "Descarte"),
            ("general", "General"),
        ],
        default="general",
    )
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "formula_alimento"
        verbose_name = "Fórmula de Alimento"
        verbose_name_plural = "Fórmulas de Alimento"
        ordering = ["nombre"]
        unique_together = [("granja", "nombre")]

    def __str__(self):
        return self.nombre

    @property
    def suma_porcentajes(self):
        return sum((i.porcentaje for i in self.ingredientes.all()), Decimal("0"))

    @property
    def costo_por_kg(self):
        total = Decimal("0")
        for i in self.ingredientes.select_related("materia_prima"):
            total += (i.porcentaje / Decimal("100")) * i.materia_prima.costo_por_kg
        return total.quantize(Decimal("0.01"))


class IngredienteFormula(models.Model):
    """Cada ingrediente de la fórmula con su porcentaje"""
    formula = models.ForeignKey(
        FormulaAlimento, on_delete=models.CASCADE, related_name="ingredientes"
    )
    materia_prima = models.ForeignKey(
        MateriaPrima, on_delete=models.PROTECT, related_name="usos_en_formulas"
    )
    porcentaje = models.DecimalField(
        max_digits=5, decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Porcentaje del ingrediente en la fórmula (0-100)",
    )

    class Meta:
        db_table = "ingrediente_formula"
        verbose_name = "Ingrediente de Fórmula"
        verbose_name_plural = "Ingredientes de Fórmula"
        unique_together = [("formula", "materia_prima")]

    def __str__(self):
        return f"{self.materia_prima.nombre} ({self.porcentaje}%)"


class ProduccionAlimento(models.Model):
    """Registro de cada lote de alimento producido"""
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="producciones_alimento"
    )
    formula = models.ForeignKey(
        FormulaAlimento, on_delete=models.PROTECT, related_name="producciones"
    )
    fecha = models.DateField()
    cantidad_kg = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    costo_total = models.DecimalField(
        max_digits=12, decimal_places=2, default=0, editable=False
    )
    costo_por_kg = models.DecimalField(
        max_digits=10, decimal_places=2, default=0, editable=False
    )
    insumo_generado = models.ForeignKey(
        Insumo, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="producciones_origen",
        help_text="Insumo de tipo 'alimento' que se actualizó con esta producción",
    )
    responsable = models.CharField(max_length=120, blank=True)
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "produccion_alimento"
        verbose_name = "Producción de Alimento"
        verbose_name_plural = "Producciones de Alimento"
        ordering = ["-fecha", "-id"]
        indexes = [
            models.Index(fields=["granja", "-fecha"], name="idx_prodalim_granja_fecha"),
        ]

    def __str__(self):
        return f"{self.formula.nombre} - {self.fecha} ({self.cantidad_kg} kg)"


    # ============================================================
# MÓDULO REPARTO A DOMICILIO (FASE 9.2)
# ============================================================

class RutaReparto(models.Model):
    ESTADOS = [
        ("planificada", "Planificada"),
        ("en_curso", "En curso"),
        ("completada", "Completada"),
        ("cancelada", "Cancelada"),
    ]
    granja = models.ForeignKey(
        Granja, on_delete=models.CASCADE, related_name="rutas_reparto"
    )
    fecha = models.DateField()
    nombre = models.CharField(max_length=100, help_text="Ej: Ruta Norte, Ruta Centro")
    repartidor = models.ForeignKey(
        Usuario, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="rutas_asignadas",
    )
    vehiculo = models.CharField(max_length=100, blank=True)
    estado = models.CharField(max_length=20, choices=ESTADOS, default="planificada")
    observaciones = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    # 📍 NUEVOS CAMPOS DE UBICACIÓN
    punto_partida = models.CharField(
        max_length=255, blank=True,
        help_text="Dirección o punto de partida de la ruta (ej: Granja Central)"
    )
    punto_llegada = models.CharField(
        max_length=255, blank=True,
        help_text="Dirección o punto final de la ruta (ej: Centro de distribución)"
    )

    class Meta:
        db_table = "ruta_reparto"
        verbose_name = "Ruta de Reparto"
        verbose_name_plural = "Rutas de Reparto"
        ordering = ["-fecha", "-id"]
        unique_together = [("granja", "fecha", "nombre")]

    def __str__(self):
        return f"{self.nombre} ({self.fecha})"


class ParadaRuta(models.Model):
    ESTADOS = [
        ("pendiente", "Pendiente"),
        ("en_ruta", "En ruta"),
        ("entregado", "Entregado"),
        ("fallido", "Fallido"),
    ]
    ruta = models.ForeignKey(
        RutaReparto, on_delete=models.CASCADE, related_name="paradas"
    )
    pedido = models.OneToOneField(
        Pedido, on_delete=models.CASCADE, related_name="parada_ruta"
    )
    orden = models.PositiveIntegerField(default=0)
    estado = models.CharField(max_length=20, choices=ESTADOS, default="pendiente")
    hora_estimada = models.TimeField(null=True, blank=True)
    hora_entrega_real = models.DateTimeField(null=True, blank=True)
    monto_cobrado = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    observaciones = models.TextField(blank=True)
    firma_url = models.URLField(blank=True)

    class Meta:
        db_table = "parada_ruta"
        verbose_name = "Parada de Ruta"
        verbose_name_plural = "Paradas de Ruta"
        ordering = ["ruta", "orden"]
        unique_together = [("ruta", "pedido")]

    def __str__(self):
        return f"{self.ruta.nombre} → Pedido #{self.pedido_id}"

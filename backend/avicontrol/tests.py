import json

from django.test import TestCase
from datetime import date
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import RequestFactory, override_settings

from .models import (
    Almacen, Auditoria, Cliente, Compra, ConfiguracionGranja, DetalleCompra,
    DetallePedido, Granja, Insumo, MovimientoStock, PagoVenta, ParadaRuta,
    Pedido, Producto, Proveedor, Rol, RutaReparto, TarifaProducto, Usuario, Venta,
)
from .graphql.schema import DetalleCompraInput, DetalleInput, Mutation, Query
from .upload_views import subir_imagen
from .gallinaza_models import MovimientoGallinaza, ProductoGallinaza
from .gallinaza_services import registrar_entrada, registrar_venta, registrar_pago

# Create your tests here.


class GallinazaRulesTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja Test Abono", codigo="TEST-AB", ubicacion="Test")
        self.usuario = Usuario.objects.create_user(username="abono_test", password="test")
        self.producto = ProductoGallinaza.objects.create(
            granja=self.granja, nombre="Gallinaza fresca", precio_bulto=Decimal("25"),
            precio_kg=Decimal("0.5"), precio_tonelada=Decimal("450"),
            stock_actual_kg=Decimal("100"),
        )

    def test_venta_bultos_convierte_y_descuenta_kilos(self):
        venta = registrar_venta(
            granja=self.granja, fecha=date(2026, 1, 1), metodo_pago="efectivo",
            monto_recibido=Decimal("60"), usuario=self.usuario,
            lineas=[{"producto_id": self.producto.pk, "unidad_vendida": "bulto", "cantidad": 2}],
        )
        detalle = venta.detalles.get()
        self.producto.refresh_from_db()
        self.assertEqual(detalle.cantidad_kg, Decimal("100"))
        self.assertEqual(venta.total, Decimal("50"))
        self.assertEqual(venta.cambio, Decimal("10"))
        self.assertEqual(self.producto.stock_actual_kg, Decimal("0"))

    def test_entrada_incrementa_stock(self):
        registrar_entrada(granja=self.granja, producto_id=self.producto.pk, fecha=date(2026, 1, 1),
                          cantidad_kg=Decimal("15"), origen="Galpón A", usuario=self.usuario)
        self.producto.refresh_from_db()
        self.assertEqual(self.producto.stock_actual_kg, Decimal("115"))

    def test_stock_insuficiente_rechaza_venta(self):
        with self.assertRaisesMessage(ValueError, "Stock insuficiente"):
            registrar_venta(
                granja=self.granja, fecha=date(2026, 1, 1), metodo_pago="credito",
                usuario=self.usuario,
                lineas=[{"producto_id": self.producto.pk, "unidad_vendida": "tonelada", "cantidad": 1}],
            )
        self.assertFalse(self.granja.ventas_gallinaza.exists())

    def test_gallinaza_lineas_duplicadas_acumulan_stock_y_total(self):
        venta = registrar_venta(
            granja=self.granja, fecha=date(2026, 1, 1), metodo_pago="credito",
            usuario=self.usuario,
            lineas=[
                {"producto_id": self.producto.pk, "unidad_vendida": "kg", "cantidad": 10},
                {"producto_id": self.producto.pk, "unidad_vendida": "kg", "cantidad": 15},
            ],
        )
        self.producto.refresh_from_db()
        self.assertEqual(venta.detalles.count(), 2)
        self.assertEqual(venta.total, Decimal("12.5"))
        self.assertEqual(self.producto.stock_actual_kg, Decimal("75"))
        self.assertEqual(MovimientoGallinaza.objects.filter(detalle_venta__venta=venta).count(), 2)

    def test_abonos_actualizan_estado_y_no_superan_saldo(self):
        venta = registrar_venta(
            granja=self.granja, fecha=date(2026, 1, 1), metodo_pago="credito", usuario=self.usuario,
            lineas=[{"producto_id": self.producto.pk, "unidad_vendida": "bulto", "cantidad": 2}],
        )
        registrar_pago(granja=self.granja, venta_id=venta.pk, monto=Decimal("20"), metodo="efectivo", usuario=self.usuario)
        venta.refresh_from_db()
        self.assertEqual(venta.estado, "parcial")
        with self.assertRaisesMessage(ValueError, "supera el saldo"):
            registrar_pago(granja=self.granja, venta_id=venta.pk, monto=Decimal("31"), metodo="transferencia")
        registrar_pago(granja=self.granja, venta_id=venta.pk, monto=Decimal("30"), metodo="transferencia")
        venta.refresh_from_db()
        self.assertEqual(venta.estado, "pagada")


class VentaRulesTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja Ventas", codigo="TEST-V", ubicacion="Test")
        self.rol_admin = Rol.objects.create(codigo=Rol.ADMIN_GRANJA, nombre="Admin Granja")
        self.usuario = Usuario.objects.create_user(username="ventas_test", password="test")
        self.usuario.granja = self.granja
        self.usuario.save(update_fields=["granja"])
        self.usuario.roles.add(self.rol_admin)
        self.info = type("Info", (), {"context": type("Context", (), {"request": type("Request", (), {"META": {}})()})()})()
        from .graphql.auth_jwt import generar_tokens
        self.info.context.request.META["HTTP_AUTHORIZATION"] = f"Bearer {generar_tokens(self.usuario)['access']}"
        self.cliente = Cliente.objects.create(
            granja=self.granja, nombres="Ana", apellidos="Prueba", dni="12345678",
            telefono="70000000", direccion="",
        )
        self.producto = Producto.objects.create(
            granja=self.granja, nombre="Maple", tipo="huevo", presentacion="maple_30",
            calidad="primera", unidad_medida="maple", precio_unitario=Decimal("30"),
            stock=Decimal("20"),
        )
        self.pedido = Pedido.objects.create(
            granja=self.granja, cliente=self.cliente, fecha_pedido=date(2026, 1, 1),
        )
        DetallePedido.objects.create(
            pedido=self.pedido, producto=self.producto, cantidad=Decimal("2"),
            precio_unitario=Decimal("30"),
        )
        self.venta = Venta.objects.create(
            granja=self.granja, pedido=self.pedido, fecha=date(2026, 1, 1),
            monto_total=Decimal("60"), forma_pago="credito", estado="pendiente",
        )

    def test_pago_parcial_y_exceso_rechazado(self):
        PagoVenta.objects.create(
            venta=self.venta, fecha=date(2026, 1, 2), monto=Decimal("20"), metodo="efectivo",
        )
        self.venta.estado = "parcial"
        self.venta.save(update_fields=["estado"])
        self.assertEqual(self.venta.pagos.first().monto, Decimal("20"))
        self.assertEqual(self.venta.estado, "parcial")
        with self.assertRaisesMessage(ValueError, "supera el saldo"):
            Mutation().registrar_pago_venta(self.info, str(self.venta.pk), Decimal("41"), "qr")

    def test_anulacion_reintegra_stock_una_vez_y_revierte_pagos(self):
        PagoVenta.objects.create(
            venta=self.venta, fecha=date(2026, 1, 2), monto=Decimal("15"), metodo="efectivo",
        )
        Producto.objects.filter(pk=self.producto.pk).update(stock=Decimal("18"))
        Almacen.objects.create(granja=self.granja, nombre="Principal")
        MovimientoStock.objects.create(
            granja=self.granja, almacen=Almacen.objects.get(granja=self.granja),
            producto=self.producto, tipo="salida", motivo="venta", cantidad=Decimal("2"),
            referencia=f"Pedido #{self.pedido.pk}",
        )
        result = Mutation()._anular_venta_impl(self.info, str(self.venta.pk), "devolución")
        self.producto.refresh_from_db()
        self.venta.refresh_from_db()
        self.assertEqual(self.producto.stock, Decimal("20"))
        self.assertEqual(self.venta.estado, "anulada")
        self.assertFalse(self.venta.pagos.exists())
        self.assertEqual(MovimientoStock.objects.filter(motivo="devolucion", producto=self.producto).count(), 1)
        self.assertEqual(result.id, self.venta.pk)
        self.assertTrue(
            Auditoria.objects.filter(
                accion="anular", modelo="Venta", objeto_id=str(self.venta.pk)
            ).exists()
        )

    def test_registrar_venta_descuenta_y_registra_movimiento(self):
        pedido = Pedido.objects.create(
            granja=self.granja, cliente=self.cliente, fecha_pedido=date(2026, 1, 1),
        )
        DetallePedido.objects.create(
            pedido=pedido, producto=self.producto, cantidad=Decimal("2"),
            precio_unitario=Decimal("30"),
        )
        result = Mutation().registrar_venta(self.info, str(pedido.pk), "credito", date(2026, 1, 2))
        self.producto.refresh_from_db()
        self.assertEqual(result.estado, "pendiente")
        self.assertEqual(self.producto.stock, Decimal("18"))
        movimiento = MovimientoStock.objects.get(motivo="venta", producto=self.producto)
        self.assertEqual(movimiento.tipo, "salida")
        self.assertEqual(movimiento.cantidad, Decimal("2"))
        self.assertTrue(
            Auditoria.objects.filter(
                accion="crear", modelo="Venta", objeto_id=str(result.pk)
            ).exists()
        )

    def test_cantidad_negativa_de_pedido_rechazada(self):
        pedidos_antes = Pedido.objects.filter(cliente=self.cliente).count()
        with self.assertRaisesMessage(ValueError, "mayor que cero"):
            Mutation().crear_pedido(
                self.info, str(self.cliente.pk), date(2026, 1, 1),
                [DetalleInput(producto_id=str(self.producto.pk), cantidad=-1)],
            )
        self.assertEqual(Pedido.objects.filter(cliente=self.cliente).count(), pedidos_antes)

    def test_marcar_entrega_descuenta_stock_y_registra_venta(self):
        from avicontrol.modulos import MODULOS_DEFAULT

        ConfiguracionGranja.objects.create(
            granja=self.granja, modulos_activos=[*MODULOS_DEFAULT, "reparto"],
        )
        pedido = Pedido.objects.create(
            granja=self.granja, cliente=self.cliente, fecha_pedido=date(2026, 1, 1),
        )
        DetallePedido.objects.create(
            pedido=pedido, producto=self.producto, cantidad=Decimal("3"),
            precio_unitario=Decimal("30"),
        )
        ruta = RutaReparto.objects.create(
            granja=self.granja, fecha=date(2026, 1, 1), nombre="Ruta aceptación", estado="en_curso",
        )
        parada = ParadaRuta.objects.create(ruta=ruta, pedido=pedido)
        Mutation().marcar_entrega(
            self.info, str(parada.pk), True, monto_cobrado=Decimal("90"),
        )
        self.producto.refresh_from_db()
        venta = Venta.objects.get(pedido=pedido)
        self.assertEqual(self.producto.stock, Decimal("17"))
        self.assertEqual(venta.estado, "pagada")
        self.assertEqual(venta.pagos.get().monto, Decimal("90"))
        self.assertEqual(
            MovimientoStock.objects.get(motivo="venta", producto=self.producto).cantidad,
            Decimal("3"),
        )

    def test_tarifa_vigente_se_prioriza_sobre_precio_base(self):
        TarifaProducto.objects.create(
            granja=self.granja, producto=self.producto, tipo="temporada", nombre_temporada="Oferta",
            precio=Decimal("25"), fecha_inicio=date(2026, 1, 1), fecha_fin=date(2026, 1, 31),
        )
        from .graphql.schema import _precio_producto_vigente
        self.assertEqual(_precio_producto_vigente(self.producto, date(2026, 1, 15)), Decimal("25"))

    def test_pedido_anonimo_con_dni_existente_se_rechaza(self):
        info = type("InfoAnon", (), {
            "context": type("Ctx", (), {"request": type("Req", (), {"META": {}})()})()
        })()
        with self.assertRaisesMessage(ValueError, "Ya existe una cuenta"):
            Mutation().crear_pedido_cliente(
                info, granja_id=str(self.granja.pk),
                huevos=[DetalleInput(producto_id=str(self.producto.pk), cantidad=1)],
                nombres="Otra", apellidos="Persona", dni="12345678", telefono="70000000",
            )

    def test_eliminar_cliente_con_pedidos_hace_soft_delete(self):
        self.assertTrue(Mutation().eliminar_cliente(self.info, str(self.cliente.pk)))
        self.cliente.refresh_from_db()
        self.assertFalse(self.cliente.activo)
        self.assertFalse(self.cliente.puede_loguearse)

    def test_ajuste_manual_de_stock_registra_movimiento(self):
        Mutation().actualizar_producto(self.info, str(self.producto.pk), stock=Decimal("25"))
        self.producto.refresh_from_db()
        self.assertEqual(self.producto.stock, Decimal("25"))
        movimiento = MovimientoStock.objects.get(motivo="ajuste_manual", producto=self.producto)
        self.assertEqual(movimiento.tipo, "ajuste")
        self.assertEqual(movimiento.cantidad, Decimal("5"))
        self.assertTrue(
            Auditoria.objects.filter(
                accion="editar", modelo="Producto", objeto_id=str(self.producto.pk)
            ).exists()
        )

    def test_stock_negativo_rechazado(self):
        with self.assertRaisesMessage(ValueError, "no puede ser negativo"):
            Mutation().actualizar_producto(self.info, str(self.producto.pk), stock=Decimal("-1"))
        self.producto.refresh_from_db()
        self.assertEqual(self.producto.stock, Decimal("20"))

    def test_query_movimientos_stock(self):
        from .graphql.schema import Query
        Mutation().actualizar_producto(self.info, str(self.producto.pk), stock=Decimal("25"))
        movimientos = Query().movimientos_stock(self.info, producto_id=str(self.producto.pk))
        self.assertEqual(len(movimientos), 1)
        self.assertEqual(movimientos[0].motivo, "ajuste_manual")

    def test_crear_producto_rechaza_imagen_falsa(self):
        # Desactivar productos existentes para evitar colisión con FIX 4
        Producto.objects.filter(
            granja=self.granja, tipo="huevo",
            presentacion="maple_30", calidad="primera",
        ).update(activo=False)

        antes = Producto.objects.count()
        with self.assertRaisesMessage(ValueError, "Formato no admitido"):
            Mutation().crear_producto(
                self.info, nombre="ImagenFalsa",
                presentacion="caja_360",
                calidad="segunda",
                precio_unitario=Decimal("10"),
                imagen=SimpleUploadedFile(
                    "fake.png", b"no es imagen", content_type="image/png",
                ),
            )
        self.assertEqual(Producto.objects.count(), antes)

    def test_crear_producto_acepta_imagen_valida(self):
        # Desactivar productos existentes para evitar colisión con FIX 4
        Producto.objects.filter(
            granja=self.granja, tipo="huevo",
            presentacion="maple_30", calidad="primera",
        ).update(activo=False)

        datos = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
        with TemporaryDirectory() as media_dir, override_settings(MEDIA_ROOT=Path(media_dir)):
            producto = Mutation().crear_producto(
                self.info, nombre="ConImagen",
                presentacion="caja_360",
                calidad="segunda",
                precio_unitario=Decimal("10"),
                imagen=SimpleUploadedFile(
                    "ok.png", datos, content_type="image/png",
                ),
            )
            self.assertIsNotNone(producto)
            self.assertTrue(producto.imagen)
            producto.refresh_from_db()
            self.assertTrue(producto.imagen.name.endswith(".png"))
class UploadSecurityTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja Upload", codigo="TEST-U", ubicacion="Test")
        self.admin_role = Rol.objects.create(codigo=Rol.ADMIN_GRANJA, nombre="Admin Granja")
        self.user = Usuario.objects.create_user(username="upload_admin", password="test")
        self.user.granja = self.granja
        self.user.save(update_fields=["granja"])
        self.user.roles.add(self.admin_role)
        from .graphql.auth_jwt import generar_tokens
        self.token = generar_tokens(self.user)["access"]
        self.factory = RequestFactory()

    def test_upload_requires_staff_token(self):
        request = self.factory.post("/api/upload/", {"tipo": "logo"})
        response = subir_imagen(request)
        self.assertEqual(response.status_code, 401)

    @override_settings(MEDIA_URL="/media/")
    def test_upload_accepts_valid_image_for_authenticated_farm(self):
        with TemporaryDirectory() as media_dir:
            data = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
            request = self.factory.post(
                "/api/upload/", {"tipo": "logo", "archivo": SimpleUploadedFile(
                    "marca.png", data, content_type="image/png",
                )},
            )
            request.META["HTTP_AUTHORIZATION"] = f"Bearer {self.token}"
            with override_settings(MEDIA_ROOT=Path(media_dir)):
                response = subir_imagen(request)
                self.assertEqual(response.status_code, 200)
                self.assertTrue((Path(media_dir) / "granjas" / str(self.granja.pk) / "logos").exists())
                self.assertEqual(Auditoria.objects.filter(modelo="ImagenSubida", usuario=self.user).count(), 1)

    def test_upload_denies_user_without_allowed_role(self):
        self.user.roles.remove(self.admin_role)
        request = self.factory.post("/api/upload/", {"tipo": "logo"})
        request.META["HTTP_AUTHORIZATION"] = f"Bearer {self.token}"
        response = subir_imagen(request)
        self.assertEqual(response.status_code, 403)

    def test_upload_no_exige_csrf_con_jwt(self):
        from django.test import Client
        client = Client(enforce_csrf_checks=True)
        response = client.post(
            "/api/upload/", {"tipo": "logo"},
            HTTP_AUTHORIZATION=f"Bearer {self.token}",
            secure=True,
        )
        self.assertEqual(response.status_code, 400)

    def test_upload_rejects_mismatched_magic_bytes(self):
        request = self.factory.post(
            "/api/upload/", {"tipo": "logo", "archivo": SimpleUploadedFile(
                "marca.png", b"not-a-png-content", content_type="image/png",
            )},
        )
        request.META["HTTP_AUTHORIZATION"] = f"Bearer {self.token}"
        response = subir_imagen(request)
        self.assertEqual(response.status_code, 400)


class AccessControlTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja A", codigo="TEST-A", ubicacion="Test")
        self.otra_granja = Granja.objects.create(nombre="Granja B", codigo="TEST-B", ubicacion="Test")
        self.rol_admin = Rol.objects.create(codigo=Rol.ADMIN_GRANJA, nombre="Admin Granja")
        self.rol_almacen = Rol.objects.create(codigo=Rol.ENCARGADO_ALMACEN, nombre="Encargado Almacén")
        self.admin = Usuario.objects.create_user(username="admin_a", password="test")
        self.admin.granja = self.granja
        self.admin.save(update_fields=["granja"])
        self.admin.roles.add(self.rol_admin)
        self.almacen = Usuario.objects.create_user(username="almacen_a", password="test")
        self.almacen.granja = self.granja
        self.almacen.save(update_fields=["granja"])
        self.almacen.roles.add(self.rol_almacen)
        self.producto = Producto.objects.create(
            granja=self.granja, nombre="Maple activo", tipo="huevo", presentacion="maple_30",
            calidad="primera", unidad_medida="maple", precio_unitario=Decimal("30"),
            stock=Decimal("10"),
        )
        self.inactivo = Producto.objects.create(
            granja=self.granja, nombre="Maple oculto", tipo="huevo", presentacion="maple_30",
            calidad="primera", unidad_medida="maple", precio_unitario=Decimal("30"),
            stock=Decimal("10"), activo=False,
        )

    def _info(self, usuario=None):
        from .graphql.auth_jwt import generar_tokens
        request = type("Request", (), {"META": {}})()
        if usuario:
            request.META["HTTP_AUTHORIZATION"] = f"Bearer {generar_tokens(usuario)['access']}"
        return type("Info", (), {"context": type("Context", (), {"request": request})()})()

    def test_catalogo_anonimo_solo_expone_activos(self):
        resultados = Query().productos(
            self._info(), granja_id=str(self.granja.pk)
        )
        ids = {p.pk for p in resultados}
        self.assertIn(self.producto.pk, ids)
        self.assertNotIn(self.inactivo.pk, ids)

    def test_producto_inactivo_oculto_para_anonimo(self):
        self.assertIsNone(Query().producto(self._info(), str(self.inactivo.pk)))
        self.assertEqual(
            Query().producto(self._info(), str(self.producto.pk)).pk, self.producto.pk
        )

    def test_staff_no_puede_acceder_a_producto_de_otra_granja(self):
        producto_ajeno = Producto.objects.create(
            granja=self.otra_granja, nombre="Maple ajeno", tipo="huevo",
            presentacion="maple_30", calidad="primera", unidad_medida="maple",
            precio_unitario=Decimal("30"), stock=Decimal("5"),
        )
        self.assertIsNone(Query().producto(self._info(self.admin), str(producto_ajeno.pk)))
        with self.assertRaisesMessage(ValueError, "No tienes permiso"):
            Query().productos(self._info(self.admin), granja_id=str(self.otra_granja.pk))

    def test_ventas_requiere_rol_autorizado(self):
        with self.assertRaisesMessage(ValueError, "No tienes permiso"):
            Query().ventas(self._info(self.almacen))

    def test_crear_galpon_otra_granja_rechazado(self):
        with self.assertRaisesMessage(ValueError, "No tienes permiso"):
            Mutation().crear_galpon(self._info(self.admin), str(self.otra_granja.pk), "G2", 100)
        galpon = Mutation().crear_galpon(self._info(self.admin), str(self.granja.pk), "G1", 100)
        self.assertEqual(galpon.granja_id, self.granja.pk)


class CompraRulesTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja Compras", codigo="TEST-C", ubicacion="Test")
        self.rol_almacen = Rol.objects.create(codigo=Rol.ENCARGADO_ALMACEN, nombre="Encargado Almacén")
        self.usuario = Usuario.objects.create_user(username="compras_test", password="test")
        self.usuario.granja = self.granja
        self.usuario.save(update_fields=["granja"])
        self.usuario.roles.add(self.rol_almacen)
        from .graphql.auth_jwt import generar_tokens
        request = type("Request", (), {"META": {}})()
        request.META["HTTP_AUTHORIZATION"] = f"Bearer {generar_tokens(self.usuario)['access']}"
        self.info = type("Info", (), {"context": type("Context", (), {"request": request})()})()
        self.proveedor = Proveedor.objects.create(granja=self.granja, nombre="Proveedor Test")
        self.insumo = Insumo.objects.create(
            granja=self.granja, nombre="Maíz", tipo="alimento",
            stock=Decimal("10"), precio_unitario=Decimal("2"),
        )

    def _detalle(self, cantidad, precio, insumo=None):
        return DetalleCompraInput(
            insumo_id=str((insumo or self.insumo).pk),
            cantidad=Decimal(cantidad), precio_unitario=Decimal(precio),
        )

    def _detalle_producto(self, producto, cantidad, precio):
        return DetalleCompraInput(
            producto_id=str(producto.pk), cantidad=Decimal(cantidad),
            precio_unitario=Decimal(precio),
        )

    def test_registrar_compra_suma_stock_y_registra_movimiento(self):
        compra = Mutation().registrar_compra(
            self.info, str(self.proveedor.pk), date(2026, 1, 1),
            [self._detalle("5", "3")], "F-001",
        )
        self.insumo.refresh_from_db()
        self.assertEqual(self.insumo.stock, Decimal("15"))
        self.assertEqual(compra.total, Decimal("15"))
        self.assertEqual(compra.proveedor.nombre, "Proveedor Test")
        movimiento = MovimientoStock.objects.get(motivo="compra", insumo=self.insumo)
        self.assertEqual(movimiento.tipo, "entrada")
        self.assertEqual(movimiento.cantidad, Decimal("5"))
        self.assertTrue(
            Auditoria.objects.filter(
                accion="crear", modelo="Compra", objeto_id=str(compra.pk)
            ).exists()
        )

    def test_compra_producto_suma_stock_y_anulacion_lo_revierte(self):
        producto = Producto.objects.create(
            granja=self.granja, nombre="Maple", tipo="huevo", presentacion="maple_30",
            calidad="primera", unidad_medida="maple", precio_unitario=Decimal("30"),
            stock=Decimal("4"),
        )
        compra = Mutation().registrar_compra(
            self.info, str(self.proveedor.pk), date(2026, 1, 1),
            [self._detalle_producto(producto, "3", "25")],
        )
        producto.refresh_from_db()
        self.assertEqual(producto.stock, Decimal("7"))
        self.assertEqual(compra.detalles.get().producto_id, producto.pk)
        movimiento_entrada = MovimientoStock.objects.get(motivo="compra", producto=producto)
        self.assertEqual(movimiento_entrada.tipo, "entrada")

        anulada = Mutation().anular_compra(self.info, str(compra.pk))
        producto.refresh_from_db()
        self.assertEqual(producto.stock, Decimal("4"))
        self.assertEqual(anulada.estado, "anulada")
        movimiento_salida = MovimientoStock.objects.get(motivo="anulacion_compra", producto=producto)
        self.assertEqual(movimiento_salida.tipo, "salida")
        with self.assertRaisesMessage(ValueError, "ya está anulada"):
            Mutation().anular_compra(self.info, str(compra.pk))

    def test_anular_compra_insumo_revierte_stock_y_rechaza_stock_consumido(self):
        compra = Mutation().registrar_compra(
            self.info, str(self.proveedor.pk), date(2026, 1, 1), [self._detalle("5", "3")],
        )
        self.insumo.stock = Decimal("2")
        self.insumo.save(update_fields=["stock"])
        with self.assertRaisesMessage(ValueError, "Stock insuficiente"):
            Mutation().anular_compra(self.info, str(compra.pk))
        self.assertEqual(Compra.objects.get(pk=compra.pk).estado, "recibida")
        self.insumo.refresh_from_db()
        self.assertEqual(self.insumo.stock, Decimal("2"))

    def test_compra_rechaza_linea_sin_o_con_dos_articulos(self):
        with self.assertRaisesMessage(ValueError, "exactamente un insumo o un producto"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [DetalleCompraInput(cantidad=Decimal("1"), precio_unitario=Decimal("2"))],
            )
        with self.assertRaisesMessage(ValueError, "exactamente un insumo o un producto"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [DetalleCompraInput(
                    insumo_id=str(self.insumo.pk), producto_id="1",
                    cantidad=Decimal("1"), precio_unitario=Decimal("2"),
                )],
            )
    def test_compra_agrupa_lineas_del_mismo_insumo(self):
        compra = Mutation().registrar_compra(
            self.info, str(self.proveedor.pk), date(2026, 1, 1),
            [self._detalle("2", "3"), self._detalle("3", "3")],
        )
        self.insumo.refresh_from_db()
        self.assertEqual(self.insumo.stock, Decimal("15"))
        self.assertEqual(DetalleCompra.objects.filter(compra=compra).count(), 1)
        self.assertEqual(compra.detalles.get().cantidad, Decimal("5"))

    def test_compra_rechaza_precio_negativo(self):
        with self.assertRaisesMessage(ValueError, "precios unitarios"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [self._detalle("1", "-1")],
            )
        self.insumo.refresh_from_db()
        self.assertEqual(self.insumo.stock, Decimal("10"))
        self.assertFalse(Compra.objects.exists())

    def test_compra_rechaza_cantidad_cero(self):
        with self.assertRaisesMessage(ValueError, "mayores a cero"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [self._detalle("0", "3")],
            )
        self.assertFalse(Compra.objects.exists())

    def test_compra_rechaza_duplicado_con_precios_distintos(self):
        with self.assertRaisesMessage(ValueError, "precios distintos"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [self._detalle("1", "3"), self._detalle("1", "4")],
            )

    def test_compra_rechaza_factura_demasiado_larga(self):
        with self.assertRaisesMessage(ValueError, "50 caracteres"):
            Mutation().registrar_compra(
                self.info, str(self.proveedor.pk), date(2026, 1, 1),
                [self._detalle("1", "3")], "X" * 51,
            )

    def test_crear_insumo_rechaza_stock_negativo(self):
        with self.assertRaisesMessage(ValueError, "stock no puede ser negativo"):
            Mutation().crear_insumo(self.info, nombre="Mal", tipo="alimento", stock=Decimal("-1"))

    def test_eliminar_insumo_con_compra_da_error_claro(self):
        Mutation().registrar_compra(
            self.info, str(self.proveedor.pk), date(2026, 1, 1), [self._detalle("1", "3")],
        )
        with self.assertRaisesMessage(ValueError, "No se puede eliminar el insumo"):
            Mutation().eliminar_insumo(self.info, str(self.insumo.pk))

    def test_crear_proveedor_valida_email_y_duplicados(self):
        with self.assertRaisesMessage(ValueError, "email"):
            Mutation().crear_proveedor(self.info, nombre="Nuevo", email="no-es-email")
        with self.assertRaisesMessage(ValueError, "Ya existe"):
            Mutation().crear_proveedor(self.info, nombre="proveedor test")


class AuditoriaRulesTests(TestCase):
    def setUp(self):
        self.granja = Granja.objects.create(nombre="Granja Auditoría", codigo="TEST-AU", ubicacion="Test")
        self.otra_granja = Granja.objects.create(nombre="Granja Auditoría 2", codigo="TEST-AU2", ubicacion="Test")
        self.rol_admin = Rol.objects.create(codigo=Rol.ADMIN_GRANJA, nombre="Admin Granja")
        self.rol_super = Rol.objects.create(codigo=Rol.SUPERADMIN, nombre="Superadmin")
        self.rol_ventas = Rol.objects.create(codigo=Rol.ENCARGADO_VENTAS, nombre="Encargado Ventas")
        self.admin = Usuario.objects.create_user(username="audit_admin", password="test")
        self.admin.granja = self.granja
        self.admin.save(update_fields=["granja"])
        self.admin.roles.add(self.rol_admin)
        self.superadmin = Usuario.objects.create_user(username="audit_super", password="test")
        self.superadmin.roles.add(self.rol_super)
        self.ventas = Usuario.objects.create_user(username="audit_ventas", password="test")
        self.ventas.granja = self.granja
        self.ventas.save(update_fields=["granja"])
        self.ventas.roles.add(self.rol_ventas)
        Auditoria.objects.create(
            granja=self.granja, usuario=self.admin, usuario_texto=self.admin.username,
            accion="crear", modelo="Venta", objeto_id="101", detalle={"total": "10"},
        )
        Auditoria.objects.create(
            granja=self.granja, usuario=self.admin, usuario_texto=self.admin.username,
            accion="login", modelo="Usuario", objeto_id=str(self.admin.pk),
            detalle={"username": self.admin.username},
        )
        Auditoria.objects.create(
            granja=self.otra_granja, usuario=self.superadmin,
            usuario_texto=self.superadmin.username, accion="crear",
            modelo="Compra", objeto_id="202", detalle={"total": "20"},
        )

    def _info(self, usuario=None):
        from .graphql.auth_jwt import generar_tokens
        request = type("Request", (), {"META": {}})()
        if usuario:
            request.META["HTTP_AUTHORIZATION"] = f"Bearer {generar_tokens(usuario)['access']}"
        return type("Info", (), {"context": type("Context", (), {"request": request})()})()

    def test_admin_solo_ve_su_granja(self):
        resultado = Query().auditoria(self._info(self.admin))
        self.assertEqual(resultado.total, 2)
        self.assertEqual({a.granja_id for a in resultado.items}, {self.granja.pk})

    def test_admin_no_puede_consultar_otra_granja(self):
        with self.assertRaisesMessage(ValueError, "No tienes permiso"):
            Query().auditoria(self._info(self.admin), granja_id=str(self.otra_granja.pk))

    def test_rol_no_autorizado_rechazado(self):
        with self.assertRaisesMessage(ValueError, "No tienes permiso"):
            Query().auditoria(self._info(self.ventas))

    def test_superadmin_ve_todo_y_filtra(self):
        resultado = Query().auditoria(self._info(self.superadmin), modelo="compra")
        self.assertEqual(resultado.total, 1)
        self.assertEqual(resultado.items[0].objeto_id, "202")
        resultado = Query().auditoria(self._info(self.superadmin), accion="login")
        self.assertEqual(resultado.total, 1)
        resultado = Query().auditoria(self._info(self.superadmin), limite=1, offset=1)
        self.assertEqual(resultado.total, 3)
        self.assertEqual(len(resultado.items), 1)

    def test_filtros_por_usuario_y_rango_de_fecha(self):
        resultado = Query().auditoria(
            self._info(self.superadmin), usuario_id=str(self.admin.pk),
            desde=date(2100, 1, 1),
        )
        self.assertEqual(resultado.total, 0)
        resultado = Query().auditoria(
            self._info(self.superadmin), usuario_id=str(self.admin.pk),
        )
        self.assertEqual(resultado.total, 2)
        self.assertTrue(all(item.usuario_id == self.admin.pk for item in resultado.items))

    def test_actualizar_modulos_registra_auditoria(self):
        Mutation().actualizar_modulos(self._info(self.admin), ["ventas"])
        self.assertTrue(
            Auditoria.objects.filter(
                accion="editar", modelo="ConfiguracionGranja", granja=self.granja,
            ).exists()
        )

    def test_login_y_logout_registran_auditoria(self):
        self.admin.set_password("clave-segura")
        self.admin.save(update_fields=["password"])
        antes = Auditoria.objects.filter(
            accion="login", modelo="Usuario", objeto_id=str(self.admin.pk)
        ).count()
        Mutation().login(self._info(), username="audit_admin", password="clave-segura")
        self.assertEqual(
            Auditoria.objects.filter(
                accion="login", modelo="Usuario", objeto_id=str(self.admin.pk)
            ).count(),
            antes + 1,
        )
        self.assertTrue(Mutation().logout(self._info(self.admin)))
        self.assertTrue(
            Auditoria.objects.filter(accion="logout", usuario=self.admin).exists()
        )

    def test_actualizar_usuario_registra_auditoria(self):
        Mutation().actualizar_usuario(
            self._info(self.superadmin), str(self.admin.pk), telefono="70000000"
        )
        self.assertTrue(
            Auditoria.objects.filter(
                accion="editar", modelo="Usuario", objeto_id=str(self.admin.pk)
            ).exists()
        )

    def test_query_auditoria_via_graphql(self):
        from django.test import Client
        from .graphql.auth_jwt import generar_tokens

        client = Client(enforce_csrf_checks=True)
        respuesta = client.post(
            "/graphql/",
            data=json.dumps({
                "query": """
                    query Auditoria($granjaId: ID) {
                      auditoria(granjaId: $granjaId, limite: 1) {
                        total
                        items {
                          id accion modelo objetoId usuarioTexto creadoEn detalle
                          granja { id nombre }
                          usuario { id username }
                        }
                      }
                    }
                """,
                "variables": {"granjaId": str(self.granja.pk)},
            }),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {generar_tokens(self.admin)['access']}",
            secure=True,
        )
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertNotIn("errors", datos)
        self.assertEqual(datos["data"]["auditoria"]["total"], 2)
        self.assertEqual(len(datos["data"]["auditoria"]["items"]), 1)

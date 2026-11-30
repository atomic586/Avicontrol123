import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  ShoppingCart, Search, X, Plus, Minus, DollarSign, CreditCard,
  Trash2, Check, UserPlus, User, UserX, Receipt, Download
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ============================================================
// QUERIES
// ============================================================
const GET_PRODUCTOS_POS = gql`
  query GetProductosPOS {
    productos(soloActivos: true) {
      id
      nombre
      tipo
      presentacion
      calidad
      precioUnitario
      stock
    }
  }
`;

const GET_CLIENTES_POS = gql`
  query GetClientesPOS {
    clientes {
      id
      nombres
      apellidos
      dni
      telefono
    }
  }
`;

const CREAR_CLIENTE_RAPIDO = gql`
  mutation CrearClienteRapido(
    $nombres: String!
    $apellidos: String!
    $dni: String!
    $telefono: String
  ) {
    crearClienteRapido(
      nombres: $nombres
      apellidos: $apellidos
      dni: $dni
      telefono: $telefono
    ) {
      id
      nombres
      apellidos
      dni
    }
  }
`;

const CREAR_VENTA_POS = gql`
  mutation CrearVentaPos(
    $formaPago: String
    $clienteId: ID
    $clienteNombre: String
    $clienteApellido: String
    $clienteDni: String
    $clienteTelefono: String
    $detalles: [DetalleInput!]
    $observaciones: String
  ) {
    crearVentaPos(
      formaPago: $formaPago
      clienteId: $clienteId
      clienteNombre: $clienteNombre
      clienteApellido: $clienteApellido
      clienteDni: $clienteDni
      clienteTelefono: $clienteTelefono
      detalles: $detalles
      observaciones: $observaciones
    ) {
      id
      montoTotal
      formaPago
      pedido {
        id
        cliente { id nombres apellidos dni }
        detalles {
          id
          cantidad
          precioUnitario
          subtotal
          producto { nombre }
        }
      }
    }
  }
`;

const GET_GRANJA_ACTUAL = gql`
  query GetGranjaActualPOS {
    granjaActual { id nombre codigo razonSocial nit logoFinal }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function POS() {
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState([]);
  const [modalCobroOpen, setModalCobroOpen] = useState(false);
  const [ventaCompletada, setVentaCompletada] = useState(null);

  const { data: dataProductos, loading: loadingProductos, refetch: refetchProductos } = useQuery(GET_PRODUCTOS_POS);
  const { data: dataClientes, refetch: refetchClientes } = useQuery(GET_CLIENTES_POS);
  const { data: dataGranja } = useQuery(GET_GRANJA_ACTUAL);

  const productos = dataProductos?.productos || [];
  const clientes = dataClientes?.clientes || [];
  const granja = dataGranja?.granjaActual;

  const productosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return productos;
    const q = busqueda.toLowerCase();
    return productos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.tipo.toLowerCase().includes(q) ||
        p.presentacion.toLowerCase().includes(q)
    );
  }, [productos, busqueda]);

  const agregarAlCarrito = (producto) => {
    setCarrito((prev) => {
      const existe = prev.find((item) => item.producto.id === producto.id);
      if (existe) {
        if (existe.cantidad >= producto.stock) return prev;
        return prev.map((item) =>
          item.producto.id === producto.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        );
      }
      return [...prev, { producto, cantidad: 1 }];
    });
  };

  const quitarDelCarrito = (productoId) => {
    setCarrito((prev) => prev.filter((item) => item.producto.id !== productoId));
  };

  const cambiarCantidad = (productoId, nueva) => {
    setCarrito((prev) =>
      prev.map((item) =>
        item.producto.id === productoId
          ? { ...item, cantidad: Math.max(1, Math.min(nueva, item.producto.stock)) }
          : item
      )
    );
  };

  const total = carrito.reduce(
    (acc, item) => acc + parseFloat(item.producto.precioUnitario) * item.cantidad,
    0
  );

  const [crearVenta, { loading: cobrando }] = useMutation(CREAR_VENTA_POS, {
    onCompleted: (data) => {
      setVentaCompletada({
        venta: data.crearVentaPos,
        granja,
        lineas: carrito.map((item) => ({
          producto: item.producto.nombre,
          cantidad: item.cantidad,
          precio: parseFloat(item.producto.precioUnitario),
          subtotal: parseFloat(item.producto.precioUnitario) * item.cantidad,
        })),
      });
      setCarrito([]);
      setModalCobroOpen(false);
      refetchProductos();
    },
    onError: (err) => {
      alert("Error al cobrar: " + err.message);
    },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-160px)]">
      {/* Panel izquierdo: productos */}
      <div className="lg:col-span-2 flex flex-col gap-4">
        <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto..."
              className="w-full pl-11 pr-4 py-3 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>
        </div>

        {loadingProductos ? (
          <div className="p-8 text-center text-[var(--text-secondary)]">Cargando productos...</div>
        ) : productosFiltrados.length === 0 ? (
          <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
            <ShoppingCart className="w-12 h-12 mx-auto text-gray-400 mb-3" />
            <p className="font-bold text-[var(--text-primary)]">No hay productos disponibles</p>
          </div>
        ) : (
          <div className="overflow-y-auto flex-1">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {productosFiltrados.map((p) => {
                const stockBajo = parseFloat(p.stock) < 1;
                return (
                  <button
                    key={p.id}
                    onClick={() => agregarAlCarrito(p)}
                    disabled={stockBajo}
                    className={`bg-[var(--bg-card)] p-4 rounded-2xl border transition-all text-left hover:shadow-md ${
                      stockBajo
                        ? "border-red-200 opacity-50 cursor-not-allowed"
                        : "border-[var(--border-color)] hover:border-[var(--accent)]"
                    }`}
                  >
                    <p className="font-bold text-sm text-[var(--text-primary)] truncate">{p.nombre}</p>
                    <p className="text-xs text-[var(--text-secondary)] capitalize truncate">
                      {p.tipo} · {p.presentacion}
                    </p>
                    <div className="flex justify-between items-center mt-3">
                      <span className="font-black text-[var(--accent)]">
                        Bs. {parseFloat(p.precioUnitario).toFixed(2)}
                      </span>
                      <span className={`text-xs font-bold ${stockBajo ? "text-red-500" : "text-[var(--text-secondary)]"}`}>
                        {parseFloat(p.stock).toFixed(0)} ud.
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Panel derecho: carrito */}
      <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] flex flex-col h-full">
        <div className="p-4 border-b border-[var(--border-color)]">
          <h2 className="text-lg font-black text-[var(--text-primary)] flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Carrito ({carrito.length})
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {carrito.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              <p className="text-sm text-[var(--text-secondary)]">Agrega productos para comenzar</p>
            </div>
          ) : (
            carrito.map((item) => (
              <div key={item.producto.id} className="p-3 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[var(--text-primary)] truncate">{item.producto.nombre}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Bs. {parseFloat(item.producto.precioUnitario).toFixed(2)} c/u
                    </p>
                  </div>
                  <button
                    onClick={() => quitarDelCarrito(item.producto.id)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => cambiarCantidad(item.producto.id, item.cantidad - 1)}
                      className="w-7 h-7 bg-[var(--bg-card)] rounded-lg border border-[var(--border-color)] flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-bold text-sm w-8 text-center">{item.cantidad}</span>
                    <button
                      onClick={() => cambiarCantidad(item.producto.id, item.cantidad + 1)}
                      className="w-7 h-7 bg-[var(--bg-card)] rounded-lg border border-[var(--border-color)] flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="font-black text-[var(--accent)]">
                    Bs. {(parseFloat(item.producto.precioUnitario) * item.cantidad).toFixed(2)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-[var(--border-color)] space-y-3">
          <div className="flex justify-between items-center text-lg">
            <span className="font-bold text-[var(--text-secondary)]">TOTAL</span>
            <span className="font-black text-2xl text-[var(--accent)]">Bs. {total.toFixed(2)}</span>
          </div>
          <button
            onClick={() => setModalCobroOpen(true)}
            disabled={carrito.length === 0}
            className="w-full py-3 bg-[var(--accent)] text-[var(--accent-text)] font-black rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <DollarSign className="w-5 h-5" />
            Cobrar
          </button>
        </div>
      </div>

      {modalCobroOpen && (
        <ModalCobro
          total={total}
          clientes={clientes}
          onClose={() => setModalCobroOpen(false)}
          onCobrar={(data) => {
            crearVenta({
              variables: {
                formaPago: data.formaPago,
                clienteId: data.clienteId || null,
                clienteNombre: data.clienteNuevo?.nombres || null,
                clienteApellido: data.clienteNuevo?.apellidos || null,
                clienteDni: data.clienteNuevo?.dni || null,
                clienteTelefono: data.clienteNuevo?.telefono || null,
                detalles: carrito.map((item) => ({
                  productoId: item.producto.id,
                  cantidad: item.cantidad,
                })),
                observaciones: "",
              },
            });
          }}
          onClienteCreado={() => refetchClientes()}
          cobrando={cobrando}
        />
      )}

      {ventaCompletada && (
        <ModalExito
          data={ventaCompletada}
          onClose={() => setVentaCompletada(null)}
        />
      )}
    </div>
  );
}

// ============================================================
// MODAL DE COBRO
// ============================================================
function ModalCobro({ total, clientes, onClose, onCobrar, onClienteCreado, cobrando }) {
  const [formaPago, setFormaPago] = useState("efectivo");
  const [modoCliente, setModoCliente] = useState("anonimo"); // "anonimo" | "existente" | "nuevo"
  const [clienteId, setClienteId] = useState("");
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [nuevoCliente, setNuevoCliente] = useState({ nombres: "", apellidos: "", dni: "", telefono: "" });
  const [errorMsg, setErrorMsg] = useState("");

  const [crearClienteRapido, { loading: creandoCliente }] = useMutation(CREAR_CLIENTE_RAPIDO);

  const clientesFiltrados = useMemo(() => {
    if (!busquedaCliente.trim()) return clientes;
    const q = busquedaCliente.toLowerCase();
    return clientes.filter(
      (c) =>
        c.nombres.toLowerCase().includes(q) ||
        c.apellidos.toLowerCase().includes(q) ||
        c.dni.includes(q)
    );
  }, [clientes, busquedaCliente]);

  const handleSubmit = async () => {
    setErrorMsg("");

    if (modoCliente === "existente" && !clienteId) {
      return setErrorMsg("Selecciona un cliente.");
    }
    if (modoCliente === "nuevo") {
      if (!nuevoCliente.nombres.trim() || !nuevoCliente.dni.trim()) {
        return setErrorMsg("Nombres y DNI son obligatorios.");
      }
    }

    onCobrar({
      formaPago,
      clienteId: modoCliente === "existente" ? clienteId : null,
      clienteNuevo: modoCliente === "nuevo" ? nuevoCliente : null,
    });
  };

  const formas = [
    { valor: "efectivo", label: "Efectivo", icon: DollarSign },
    { valor: "transferencia", label: "Transferencia", icon: CreditCard },
    { valor: "qr", label: "QR", icon: CreditCard },
    { valor: "tarjeta", label: "Tarjeta", icon: CreditCard },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-lg max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Cobrar</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
              {errorMsg}
            </div>
          )}

          <div className="text-center py-4 bg-[var(--bg-main)] rounded-xl">
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Total a cobrar</p>
            <p className="text-3xl font-black text-[var(--accent)]">Bs. {total.toFixed(2)}</p>
          </div>

          {/* Selector de modo cliente */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-2">Cliente</label>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <button
                type="button"
                onClick={() => setModoCliente("anonimo")}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${
                  modoCliente === "anonimo"
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)]"
                }`}
              >
                <UserX className={`w-5 h-5 ${modoCliente === "anonimo" ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`} />
                <span className="text-xs font-bold">Sin registrar</span>
              </button>
              <button
                type="button"
                onClick={() => setModoCliente("existente")}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${
                  modoCliente === "existente"
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)]"
                }`}
              >
                <User className={`w-5 h-5 ${modoCliente === "existente" ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`} />
                <span className="text-xs font-bold">Existente</span>
              </button>
              <button
                type="button"
                onClick={() => setModoCliente("nuevo")}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${
                  modoCliente === "nuevo"
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)]"
                }`}
              >
                <UserPlus className={`w-5 h-5 ${modoCliente === "nuevo" ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`} />
                <span className="text-xs font-bold">Nuevo</span>
              </button>
            </div>

            {/* Existente: buscador */}
            {modoCliente === "existente" && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={busquedaCliente}
                  onChange={(e) => setBusquedaCliente(e.target.value)}
                  placeholder="Buscar por nombre o DNI..."
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                />
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {clientesFiltrados.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] text-center py-2">Sin resultados</p>
                  ) : (
                    clientesFiltrados.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setClienteId(c.id)}
                        className={`w-full text-left p-2 rounded-lg text-sm transition-colors ${
                          clienteId === c.id
                            ? "bg-[var(--accent)] text-[var(--accent-text)] font-bold"
                            : "hover:bg-[var(--bg-secondary)]"
                        }`}
                      >
                        {c.nombres} {c.apellidos} ({c.dni})
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Nuevo: formulario */}
            {modoCliente === "nuevo" && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nombres *"
                  value={nuevoCliente.nombres}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombres: e.target.value })}
                  className="px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Apellidos"
                  value={nuevoCliente.apellidos}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, apellidos: e.target.value })}
                  className="px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="DNI *"
                  value={nuevoCliente.dni}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, dni: e.target.value })}
                  className="px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                />
                <input
                  type="text"
                  placeholder="Teléfono"
                  value={nuevoCliente.telefono}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                  className="px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                />
              </div>
            )}
          </div>

          {/* Forma de pago */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Forma de pago</label>
            <div className="grid grid-cols-2 gap-2">
              {formas.map((f) => {
                const Icon = f.icon;
                return (
                  <button
                    key={f.valor}
                    type="button"
                    onClick={() => setFormaPago(f.valor)}
                    className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                      formaPago === f.valor
                        ? "border-[var(--accent)] bg-[var(--accent)]/10"
                        : "border-[var(--border-color)]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${formaPago === f.valor ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`} />
                    <span className={`text-sm font-bold ${formaPago === f.valor ? "text-[var(--accent)]" : "text-[var(--text-primary)]"}`}>
                      {f.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-[var(--border-color)] flex gap-3">
          <button
            onClick={onClose}
            disabled={cobrando}
            className="flex-1 py-2.5 bg-[var(--bg-secondary)] font-bold rounded-xl"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={cobrando}
            className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl disabled:opacity-50"
          >
            {cobrando ? "Procesando..." : `Cobrar Bs. ${total.toFixed(2)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// MODAL DE ÉXITO CON PDF
// ============================================================
function ModalExito({ data, onClose }) {
  const { venta, granja, lineas } = data;

  const generarPDF = () => {
    const doc = new jsPDF();
    if (granja?.logoFinal) {
      try {
        doc.addImage(granja.logoFinal, "PNG", 14, 10, 25, 25);
      } catch (e) {}
    }
    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text(granja?.nombre || "AVICONTROL", granja?.logoFinal ? 45 : 14, 20);
    doc.setFontSize(9);
    doc.setFont(undefined, "normal");
    if (granja?.razonSocial) doc.text(`Razón Social: ${granja.razonSocial}`, 45, 26);
    if (granja?.nit) doc.text(`NIT: ${granja.nit}`, 45, 31);

    doc.setFontSize(14);
    doc.setFont(undefined, "bold");
    doc.text(`RECIBO DE VENTA POS`, 14, 55);

    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    doc.text(`Venta #: ${venta.id}`, 14, 65);
    doc.text(`Fecha: ${new Date().toLocaleDateString("es-ES")}`, 14, 71);
    const clienteNombre = venta.pedido?.cliente?.nombres + " " + (venta.pedido?.cliente?.apellidos || "");
    doc.text(`Cliente: ${clienteNombre.trim()}`, 14, 77);
    doc.text(`Forma de Pago: ${venta.formaPago}`, 14, 83);

    autoTable(doc, {
      startY: 90,
      head: [["Producto", "Cant.", "Precio", "Subtotal"]],
      body: lineas.map((l) => [
        l.producto,
        l.cantidad.toString(),
        `Bs. ${l.precio.toFixed(2)}`,
        `Bs. ${l.subtotal.toFixed(2)}`,
      ]),
      theme: "grid",
      headStyles: { fillColor: [59, 130, 246] },
    });

    const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 120;
    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text(`TOTAL: Bs. ${parseFloat(venta.montoTotal).toFixed(2)}`, 14, finalY);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text("Comprobante interno. No constituye factura fiscal.", 14, 285);

    doc.save(`recibo-pos-${venta.id}.pdf`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-sm rounded-2xl shadow-2xl p-6 border border-[var(--border-color)] text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
          <Check className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-black text-[var(--text-primary)]">¡Venta exitosa!</h3>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Venta #{venta.id} registrada
        </p>

        <div className="mt-4 p-4 bg-[var(--bg-main)] rounded-xl">
          <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Total cobrado</p>
          <p className="text-2xl font-black text-[var(--accent)]">
            Bs. {parseFloat(venta.montoTotal).toFixed(2)}
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 capitalize">
            {venta.formaPago}
          </p>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={generarPDF}
            className="flex-1 py-2.5 bg-[var(--bg-secondary)] font-bold rounded-xl flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl"
          >
            Nueva venta
          </button>
        </div>
      </div>
    </div>
  );
}